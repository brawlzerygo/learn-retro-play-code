// Coming up (2026-12-02, Zack OK'd; game-design's design in play/mockups/coming-up/): E.upcoming(g) lists what is expected in this
// turn's Standby and End Phase and the next turn's Standby Phase. node play/engine-ygo/tests/upcoming.mjs
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine;
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const show = u => u.map(S => `${S.name} T${S.turn}: ` + S.items.map(i => `[${i.kind}] ${i.name}: ${i.text}`).join(' | ')).join(' // ');
for (const fmt of ['edison', 'goat']) {
  const F = ctx.FORMATS[fmt]; E.init(F.cards, { format: fmt });
  const id = n => F.cards.find(c => c.n === n).id, deck = () => ({ name: 't', main: Array(40).fill(id('Mystic Tomato')), extra: [] });
  const duel = (a, b) => E.newDuel({ decks: [deck(), deck()], seed: 1, first: 0, noShuffle: true, names: ['You', 'CPU'], board: [a, b] });
  // a face-up card that acts in its controller's Standby Phase
  let g = duel({ st: [{ n: 'Messenger of Peace', pos: 'up' }] }, {});
  let u = E.upcoming(g); const nx = u.find(S => S.phase === 'standby' && S.turn === g.turnNo + 1);
  ok(!nx, `${fmt}: Messenger of Peace isn't due in the opponent's Standby Phase (${show(u) || 'empty'})`);
  g = duel({}, { st: [{ n: 'Messenger of Peace', pos: 'up' }] }); u = E.upcoming(g);
  const s2 = u.find(S => S.phase === 'standby' && S.turn === g.turnNo + 1);
  ok(s2 && s2.items.some(i => i.name === 'Messenger of Peace' && i.p === 1), `${fmt}: the opponent's Messenger of Peace is due in their next Standby Phase (${show(u)})`);
  // the hand-size discard
  g = duel({ hand: Array(8).fill('Mystic Tomato') }, {}); u = E.upcoming(g);
  const e = u.find(S => S.phase === 'end'); ok(e && e.items.some(i => i.kind === 'discard' && /Discard 2 down to 6/.test(i.text)), `${fmt}: 8 cards in hand means discard 2 in the End Phase (${show(u)})`);
  // a delayed effect: Super Rejuvenation resolved this turn draws in the End Phase
  g = duel({ hand: ['Super Rejuvenation'] }, {});
  const o = g.prompt.opts.find(o => /^a:/.test(o.key)); E.act(g, [o.key]);
  for (let i = 0; i < 10 && g.prompt && g.prompt.type !== 'idle'; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : g.prompt.type === 'yesno' ? ['n'] : g.prompt.opts.slice(0, Math.max(g.prompt.min, 1)).map(o => o.key));
  u = E.upcoming(g); const e2 = u.find(S => S.phase === 'end');
  ok(e2 && e2.items.some(i => i.name === 'Super Rejuvenation' && i.kind === 'draw'), `${fmt}: Super Rejuvenation's draw is due this End Phase (${show(u)})`);
  // it's gone once the turn ends
  E.act(g, ['end']); for (let i = 0; i < 20 && g.prompt && g.tp === 0; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : g.prompt.type === 'yesno' ? ['n'] : g.prompt.opts.slice(0, Math.max(g.prompt.min, 1)).map(o => o.key));
  u = E.upcoming(g); ok(!u.some(S => S.items.some(i => i.name === 'Super Rejuvenation')), `${fmt}: after that End Phase it's no longer listed (${show(u) || 'empty'})`);
}
console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
