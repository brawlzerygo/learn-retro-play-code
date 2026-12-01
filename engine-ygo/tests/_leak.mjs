let __s = 99; Math.random = () => { __s = (__s * 1664525 + 1013904223) >>> 0; return __s / 4294967296; };
const { load } = await import('../test.mjs'); const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI, F = ctx.FORMATS.edison; E.init(F.cards, { format: 'edison' });
const decks = F.decks.filter(d => d.tier === 'Best').map(d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) }));
const mb = x => (x / 1048576).toFixed(1); gc(); let m = process.memoryUsage(); console.log('start', mb(m.heapUsed), mb(m.arrayBuffers));
for (let k = 0; k < 8; k++) { let g = E.newDuel({ decks: [decks[k % 5], decks[(k + 1) % 5]], seed: 400 + k, first: 0, names: ['A', 'B'] }); let n = 0;
  while (g.prompt && g.winner == null && n++ < 3000) E.act(g, AI.decide(g, g.prompt.p, 'intermediate')); g = null; gc(); m = process.memoryUsage(); console.log('after duel', k, 'heap', mb(m.heapUsed), 'buffers', mb(m.arrayBuffers)); }
