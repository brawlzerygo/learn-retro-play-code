import { load } from '../test.mjs';
const FMT = process.argv[2] || 'edison', LV = process.argv[3] || 'tournament';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI, F = ctx.FORMATS[FMT];
E.init(F.cards, { format: FMT });
const top = F.decks.filter(d => FMT === 'goat' ? d.tier === 'A' : d.tier === 'Best');
const deck = d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) });
const g = E.newDuel({ decks: [deck(top[0]), deck(top[1])], seed: 77, first: 0, names: ['A', 'B'] });
let n = 0, peakAB = 0, peakRss = 0; const mb = x => Math.round(x / 1048576);
const orig = Uint8Array.prototype.slice; let snaps = 0, snapBytes = 0;
Uint8Array.prototype.slice = function (...a) { const r = orig.apply(this, a); if (r.length > 1e6) { snaps++; snapBytes = r.length; } return r; };
while (g.prompt && g.winner == null && n++ < 3000) { const p = g.prompt.p; snaps = 0; E.act(g, AI.decide(g, p, LV));
  const m = process.memoryUsage(); peakAB = Math.max(peakAB, m.arrayBuffers); peakRss = Math.max(peakRss, m.rss);
  if (n % 50 === 0) console.log(`decision ${n} turn ${g.turnNo}: snapshot ${mb(snapBytes)} MB, ${snaps} snapshots this decision, arrayBuffers ${mb(m.arrayBuffers)} MB, rss ${mb(m.rss)} MB`); }
console.log(`done: ${n} decisions, winner ${g.winner}, peak arrayBuffers ${mb(peakAB)} MB, peak rss ${mb(peakRss)} MB`);
