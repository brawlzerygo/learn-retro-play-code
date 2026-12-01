// Fair play: the computer decides the same way whatever your hidden cards really are (your face-down monster, Set card and hand),
// because its copies turn them into stand-ins (E.hideCore). Run: node play/engine-ygo/tests/fair.mjs
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
for (const fmt of ['edison', 'goat']) {
  const F = ctx.FORMATS[fmt]; E.init(F.cards, { format: fmt });
  const FILL = fmt === 'goat' ? 'Gemini Elf' : 'Gene-Warped Warwolf', id = n => F.cards.find(c => c.n === n).id, mk = () => ({ name: 't', main: Array(40).fill(id(FILL)), extra: [] });
  const pos = (setMon, setST, hand) => { const g = E.newDuel({ decks: [mk(), mk()], seed: 3, first: 0, noShuffle: true, names: ['A', 'B'],
    board: [{ m: [{ n: 'Gene-Warped Warwolf' in Object.fromEntries(F.cards.map(c => [c.n, 1])) ? 'Gene-Warped Warwolf' : FILL }], hand: [FILL] }, { m: [{ n: setMon, pos: 'set' }], st: [{ n: setST, pos: 'set' }], hand }] }); return g; };
  const random = Math.random; Math.random = () => 0.5;
  try {
    for (const lv of ['intermediate', 'tournament']) {
      const picks = new Set();
      for (const [mon, st, hand] of [['Labyrinth Wall', 'Mirror Force', ['Gorz the Emissary of Darkness']], ['Sangan', 'Mystical Space Typhoon', [FILL]], ['Mystic Tomato', 'Dust Tornado', ['Sangan']]]) {
        if (![mon, st, ...hand].every(n => F.cards.some(c => c.n === n))) continue;
        const g = pos(mon, st, hand); E.act(g, ['bp']); while (g.prompt && g.prompt.type === 'respond') E.act(g, ['pass']);
        picks.add(AI.decide(g, 0, lv).join());
      }
      ok(picks.size === 1, `${fmt} ${lv}: the same choice whatever the face-down cards and hand are (${[...picks].join(' / ')})`);
    }
  } finally { Math.random = random; }
}
console.log(fails ? `${fails} failed` : 'Fair play checks passed.'); process.exit(fails ? 1 : 0);
