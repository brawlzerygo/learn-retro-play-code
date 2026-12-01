let __s = 99; Math.random = () => { __s = (__s * 1664525 + 1013904223) >>> 0; return __s / 4294967296; };
const { load } = await import('../test.mjs'); const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI, F = ctx.FORMATS.edison; E.init(F.cards, { format: 'edison' });
const decks = F.decks.filter(d => d.tier === 'Best').map(d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) }));
const reg = new FinalizationRegistry(() => { alive--; }); let alive = 0;
const sl = Uint8Array.prototype.slice; Uint8Array.prototype.slice = function (...a) { const r = sl.apply(this, a); if (r.length > 1e6) { alive++; reg.register(r, 1); } return r; };
let g = E.newDuel({ decks: [decks[0], decks[1]], seed: 401, first: 0, names: ['A', 'B'] }); let n = 0;
const tick = () => new Promise(r => setTimeout(r, 0));
while (g.prompt && g.winner == null && n++ < 3000) { E.act(g, AI.decide(g, g.prompt.p, 'intermediate')); if (n % 20 === 0) { gc(); await tick(); gc(); await tick(); console.log('move', n, 'copies alive', alive, 'buffers MB', (process.memoryUsage().arrayBuffers / 1048576).toFixed(1)); } }
