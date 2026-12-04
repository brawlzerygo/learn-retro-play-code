// Why the computer made each play in a saved duel, in plain English (Zack, 2026-12-02: "write down... why they're making a certain
// decision or why they're making a play"). The duel's data holds `why`: one short note per computer decision, in order (AI.lastWhy,
// js/ai.js, saved by js/worker.js). This replays the duel on the engine that played it, so each note's moves get their card names.
//   node play/tools/why.mjs <duel.json> [--all]      duel.json = a saved duel's data column (tools/duels.mjs writes them)
// Without --all only the computer's own turns' choices and its responses are listed (the one-option answers are skipped).
import fs from 'node:fs';
const r = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), ALL = process.argv.includes('--all');
const d = r.data ? (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) : r;
// the notes are saved as `aiWhy` (each with `at`, its move number); `why` in a saved duel is how the duel ended
const W = Array.isArray(d.aiWhy) ? d.aiWhy : Array.isArray(d.why) ? d.why : null, byAt = W && W.every(x => x && x.at != null) ? new Map(W.map(x => [x.at, x])) : null;
if (!W) { console.log('This duel has no decision notes (saved before they were added, 2026-12-02).'); process.exit(0); }
const ctx = await (await import('../engine-ygo/test.mjs')).load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS[d.format].cards, { format: d.format });
const g = E.newDuel({ decks: d.decks, seed: d.seed, first: d.first, names: ['You', 'Computer'], askPos: true, standbyWin: !!d.standbyWin, drawWin: !!d.drawWin, board: d.board || undefined, yv: d.yv || 1, nofind: !!d.nofind, ftfSeat: d.nofind ? 0 : undefined });
const cardOf = u => { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'deck', 'extra']) for (const c of P[z]) if (c && c.u === u) return c; return g.p.map(P => P.fz).find(c => c && c.u === u) || null; };
// a move's words: its option label, with the card's name when the label doesn't already say it
const say = key => key.split(' ').map(k => { const o = (g.prompt.opts || []).find(x => x.key === k); if (!o) return k === 'pass' ? 'pass' : k;
  const c = o.u != null ? cardOf(o.u) : null, n = c && c.ctrl === 1 || (c && c.pos !== 'set') ? E.name(c) : c ? 'a face-down card' : '';
  return n && !(o.label || '').includes(n) ? `${o.label} (${n})` : o.label || k; }).join(', ');
const MUST = { alive: 'a must-do play: passing here loses the duel, so it used a response that keeps it alive',
  chain: 'a must-do play: its Set card was about to be lost unused, so it chained it', win: 'a must-do play: lethal on board, so it attacked' };
const sec = ms => ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
function explain(w) {
  if (w.w === 'one') return 'its only move';
  if (w.w === 'deck') return 'a pick from your Deck (made the plain way)';
  if (w.w === 'must') return MUST[w.m] || 'a must-do play';
  if (w.w === 'slip') return `a planned mistake for its level${w.h ? ', shaped like real players at that level' : ' (a random move)'}`;
  if (w.w === 'miss') return "a missed response: its level sometimes doesn't notice it can respond";
  const top = (w.top || []).map(([k, v], i) => `${i ? '' : 'best: '}${say(k)} ${v}`).join(' · ');
  const bits = [];
  if (w.d) bits.push('looked a move ahead');
  if (w.b) bits.push(`re-checked its best ${w.b} a move deeper`);
  if (w.t) bits.push(`checked its best ${w.t} against your Set cards (${(w.tg || []).join(', ')})`);
  if (w.gone && w.gone.length) bits.push(`ruled out ${w.gone.join(', ')}: you've used them up`);
  if (w.f) bits.push(`struck ${w.f} pointless move${w.f > 1 ? 's' : ''} off its list`);
  // the wobble only picked another move when the one played scored below the best (ties between copies of a card are not a pick)
  const mine = (w.top || []).find(t => t[0] === w.k), pick = w.w === 'think' && w.top && w.top[0] && (!mine || mine[1] < w.top[0][1]) ? ` Its wobble (±${w.wob}) picked a close second.` : '';
  const last = w.w === 'last' ? ' The last check overrode the scores: lethal on board, so it attacked.' : '';
  return `thought it through: ${top}.${pick}${last} It ${bits.join(', ') || 'scored each move once'}; ${w.n || 0} lines in ${sec(w.ms || 0)}${w.cut ? ', cut short by its time limit' : ''}.`;
}
let n = 0;
for (let i = 0; i < d.history.length; i++) {
  if (g.prompt && g.prompt.p === 1) { const w = byAt ? byAt.get(i) : W[n]; n++;
    if (w && (ALL || w.w !== 'one')) console.log(`Turn ${g.turnNo}, ${g.phase}: ${say(w.k || d.history[i].join(' '))} (${explain(w)})`); }
  try { E.act(g, d.history[i], d.pzs && d.pzs[i]); } catch (e) { console.log(`stopped at move ${i}: ${e.message}`); break; }
}
if (!byAt && n !== W.length) console.log(`(${W.length} notes for ${n} computer decisions: the duel may have been saved on another version)`);
