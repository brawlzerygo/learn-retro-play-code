import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI, F = ctx.FORMATS.edison;
E.init(F.cards, { format: 'edison' });
const top = F.decks.filter(d => d.tier === 'Best');
const deck = d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) });
const orig = Uint8Array.prototype.slice; let maxUsed = 0, t = 0, cnt = 0;
Uint8Array.prototype.slice = function (...a) { const r = orig.apply(this, a); if (r.length > 1e6) { const t0 = performance.now(); const v = new Int32Array(r.buffer); let i = v.length - 1; while (i > 0 && v[i] === 0) i--; t += performance.now() - t0; cnt++; maxUsed = Math.max(maxUsed, i * 4); } return r; };
for (let k = 0; k < 3; k++) { const g = E.newDuel({ decks: [deck(top[k]), deck(top[k+1])], seed: 90 + k, first: 0, names: ['A', 'B'] }); let n = 0;
  while (g.prompt && g.winner == null && n++ < 3000) E.act(g, AI.decide(g, g.prompt.p, 'tournament')); console.log('duel', k, 'turns', g.turnNo, 'max used MB', (maxUsed / 1048576).toFixed(2), 'scan ms avg', (t / cnt).toFixed(2)); }
