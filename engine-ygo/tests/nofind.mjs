// Empty search (2026-12-02, Zack OK'd; game-design's design in play/mockups/coming-up/): a search that finds no valid card tells the game
// ('nofind' event) and, for the seat in cfg.ftfSeat, pauses on one "Fail to find" choice. Only with cfg.nofind (saved duels replay unchanged).
//   node play/engine-ygo/tests/nofind.mjs
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine;
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const fmt of ['edison', 'goat']) {
  const F = ctx.FORMATS[fmt]; E.init(F.cards, { format: fmt });
  const id = n => F.cards.find(c => c.n === n).id, deck = n => ({ name: 't', main: Array(40).fill(id(n)), extra: [] });
  // the opponent (seat 1) attacks Sangan; Sangan's controller (seat 0) searches a Deck of 2000 ATK monsters (none valid) or 1400 ATK ones
  const run = (mine, cfgx) => {
    const evs = []; const g = E.newDuel({ decks: [deck(mine), deck('Vorse Raider')], seed: 1, first: 1, noShuffle: true, names: ['You', 'CPU'], board: [{ m: [{ n: 'Sangan', pos: 'atk' }] }, { m: ['Vorse Raider'] }], ...cfgx });
    g.hooks = { ev: (g, e) => evs.push(e) };
    let paused = null;
    for (let i = 0; i < 80 && g.prompt && g.turnNo < 2; i++) { const p = g.prompt;
      if (p.nofind) { paused = p; E.act(g, ['ftf']); continue; }
      if (p.p === 1 && p.type === 'idle') { const a = p.opts.find(o => /^atk:/.test(o.key)) || p.opts.find(o => o.key === 'bp') || p.opts.find(o => o.key === 'endbp') || p.opts.find(o => o.key === 'end') || p.opts[0]; E.act(g, [a.key]); continue; }
      if (p.p === 0 && (p.type === 'yesno' || p.type === 'respond')) { const s = p.opts.find(o => /^a:/.test(o.key)); E.act(g, p.type === 'yesno' ? ['y'] : s ? [s.key] : ['pass']); continue; }
      E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
    return { g, nf: evs.find(e => e.type === 'nofind'), paused };
  };
  const filler = fmt === 'goat' ? 'Mystic Tomato' : 'Mystic Tomato';
  let r = run('Vorse Raider', { nofind: true, ftfSeat: 0 });
  ok(r.nf && r.nf.name === 'Sangan' && r.nf.from === 'deck' && r.paused && r.paused.p === 0, `${fmt}: Sangan with no valid monster in the Deck: event and a Fail to find pause (${r.nf ? r.nf.what.slice(0, 60) : 'no event'})`);
  r = run(filler, { nofind: true, ftfSeat: 0 });
  ok(!r.nf && !r.paused && r.g.p[0].hand.some(c => E.name(c) === filler), `${fmt}: Sangan with a valid monster: it is added, no event`);
  r = run('Vorse Raider', { nofind: true, ftfSeat: 1 });
  ok(r.nf && !r.paused, `${fmt}: the other seat's empty search: event only, no pause`);
  r = run('Vorse Raider', {});
  ok(!r.nf && !r.paused, `${fmt}: without cfg.nofind nothing changes (saved duels replay as before)`);
}
console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
