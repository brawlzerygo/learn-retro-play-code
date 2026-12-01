// The computer levels against each other on the YGOPro engine.
//   node play/engine-ygo/tests/levels.mjs <hi> <lo> [games] [edison|goat]
// Top-tier decks, each pair of decks played with the seats swapped so neither level keeps the better deck or going first.
// Prints one JSON line: wins for <hi>, finished games, ms per decision for each level.
import { load } from '../test.mjs';
const [HI, LO] = [process.argv[2] || 'intermediate', process.argv[3] || 'beginner'];
const N = +process.argv[4] || 20, FMT = process.argv[5] || 'edison';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI, F = ctx.FORMATS[FMT];
E.init(F.cards, { format: FMT });
const top = F.decks.filter(d => FMT === 'goat' ? d.tier === 'A' : d.tier === 'Best');
const deck = d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) });
let w = 0, done = 0, errs = 0; const ms = { [HI]: [0, 0], [LO]: [0, 0] };
for (let i = 0; i < N; i++) {
  const seat = i % 2, lv = seat === 0 ? [HI, LO] : [LO, HI], pair = i >> 1;
  const a = top[pair % top.length], b = top[(pair + 1 + Math.floor(pair / top.length)) % top.length];
  try {
    const g = E.newDuel({ decks: [deck(a), deck(b)], seed: 5000 + pair, first: pair % 2, names: ['A', 'B'] });
    let n = 0;
    while (g.prompt && g.winner == null && n++ < 3000) { const p = g.prompt.p, t = Date.now(); E.act(g, AI.decide(g, p, lv[p])); ms[lv[p]][0] += Date.now() - t; ms[lv[p]][1]++; }
    if (g.winner != null && g.winner >= 0) { done++; if (lv[g.winner] === HI) w++; }
  } catch (e) { errs++; if (process.env.DEBUG) console.error(e); }
}
const avg = x => Math.round(x[0] / Math.max(1, x[1]));
console.log(JSON.stringify({ fmt: FMT, hi: HI, lo: LO, won: w, done, errs, pct: done ? Math.round(100 * w / done) : null, msHi: avg(ms[HI]), msLo: avg(ms[LO]) }));
