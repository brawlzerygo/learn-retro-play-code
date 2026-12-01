// peak memory for one full Tournament duel: old engine (build/load.js) or YGOPro; prints MB
let __s = 99; Math.random = () => { __s = (__s * 1664525 + 1013904223) >>> 0; return __s / 4294967296; };
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const which = process.argv[2], N = +process.argv[3] || 3; const mb = x => Math.round(x / 1048576);
let E, AI, decks;
if (which === 'old') { const L = require('../../../build/load.js')({ ai: true }); E = L.E; AI = L.AI; decks = L.DECKS.filter(d => d.tier === 'Best').map(d => ({ name: d.name, main: d.main, extra: d.extra })); }
else { const { load } = await import('../test.mjs'); const ctx = await load(); E = ctx.EdisonEngine; AI = ctx.EdisonAI; const F = ctx.FORMATS.edison; E.init(F.cards, { format: 'edison' });
  decks = F.decks.filter(d => d.tier === 'Best').map(d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) })); }
let churn = 0; { const sl = Uint8Array.prototype.slice; Uint8Array.prototype.slice = function (...a) { const r = sl.apply(this, a); churn += r.length; if (r.length > 1e6) { big++; bigB += r.length; } return r; }; }
let retained = 0, nd = 0, big = 0, bigB = 0;
global.gc && gc(); const base = process.memoryUsage(); let peak = 0, peakAB = 0, peakHeap = 0;
for (let k = 0; k < N; k++) { const g = E.newDuel({ decks: [decks[k % decks.length], decks[(k + 1) % decks.length]], seed: 400 + k, first: 0, names: ['A', 'B'] }); let n = 0;
  while (g.prompt && g.winner == null && n++ < 3000) { E.act(g, AI.decide(g, g.prompt.p, process.env.LV || 'tournament')); const m = process.memoryUsage();
    peakHeap = Math.max(peakHeap, m.heapUsed); peakAB = Math.max(peakAB, m.arrayBuffers); peak = Math.max(peak, m.heapUsed + m.arrayBuffers); if (++nd % 15 === 0) { gc(); const r = process.memoryUsage(); retained = Math.max(retained, r.heapUsed + r.arrayBuffers); } } }
console.log(`${which}: peak JS heap ${mb(peakHeap)} MB, peak buffers ${mb(peakAB)} MB, peak total ${mb(peak)} MB (start ${mb(base.heapUsed + base.arrayBuffers)} MB), most kept after cleanup ${mb(retained)} MB, copies made ${mb(churn)} MB over ${nd} moves; big copies ${big} avg ${mb(bigB / Math.max(1, big))} MB`);
