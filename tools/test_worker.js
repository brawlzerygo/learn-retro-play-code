// Runs the game's duel host (js/worker.js) in node, both seats played by the computer, to catch errors before the UI.
// node play/tools/test_worker.js [games] [format]
const vm = require('vm'), fs = require('fs'), path = require('path');
const PLAY = path.join(__dirname, '..'); const N = +process.argv[2] || 5, FMT = process.argv[3] || 'edison';
// QUICK=1 (tools/check.sh): your seat plays at the computer's quick level, no post-match review, one summary line. The full run is for big releases.
const QUICK = !!process.env.QUICK, T0 = Date.now();
// ENGINE=ygo: the same test on the YGOPro stand-in engine (engine-ygo/), loaded here since node's vm can't import() it
const YGO = process.env.ENGINE === 'ygo'; let YLIB = null, YMOD = null;
function host() {
  const out = []; const ctx = { console, Math, Date, setTimeout, location: { search: YGO ? '' : '?engine=old' }, postMessage: m => out.push(m), performance };
  if (YGO) ctx.ygoBoot = async E => E.boot(YLIB, YMOD);
  ctx.self = ctx; ctx.importScripts = (...fs_) => { for (const f of fs_) vm.runInContext(fs.readFileSync(path.join(PLAY, 'js', f.replace(/\?.*$/, '')), 'utf8'), ctx, { filename: f }); };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(PLAY, 'js/worker.js'), 'utf8'), ctx, { filename: 'worker.js' });
  return { send: m => ctx.onmessage({ data: m }), out, ctx };
}
(async () => {
if (YGO) { YMOD = await import(path.join(PLAY, 'engine-ygo/ocgcore/dist/index.js')); YLIB = await YMOD.default({ sync: true }); }
const h = host(); h.ctx.setTimeout = setTimeout; h.send({ type: 'init' }); for (let w = 0; w < 100 && !h.out.length; w++) await new Promise(r => setTimeout(r, 20)); const ready = h.out.shift();
const decks = ready.formats[FMT].decks; const ok = decks.filter(d => d.ready);
if (!QUICK) console.log(FMT, 'decks ready', ok.length, 'of', decks.length);
let stats = { done: 0, stuck: 0, err: 0, events: 0, updates: 0 }; let lastSummary = null;
{
for (let i = 0; i < N; i++) {
  if (!ok.length) { console.log('no ready decks'); break; } const you = ok[i % ok.length].name, cpu = ok[(i * 7 + 3) % ok.length].name;
  h.out.length = 0; h.send({ type: 'start', format: FMT, you, cpu, level: 'easy', seed: 1000 + i, first: i % 2, noReview: QUICK });
  let guard = 0, over = null;
  for (;;) {
    const ms = h.out.splice(0).filter(m => m.type === 'update' || m.type === 'error' || m.type === 'summary'); for (const m of ms) { if (m.type === 'summary') { lastSummary = m.summary; continue; } if (m.type === 'error') { console.log('ERROR', m.message, m.stack.split('\n').slice(0, 4).join(' | ')); stats.err++; over = 1; break; } stats.updates++; stats.events += m.events.length; if (m.over) over = m.over; }
    if (over) break;
    const last = ms[ms.length - 1]; if (!last || !last.prompt) { stats.stuck++; console.log('no prompt', you, cpu); break; }
    if (guard++ > 3000) { stats.stuck++; break; }
    // play seat 0 with the computer too
    h.send({ type: 'hint', level: QUICK ? 'easy' : undefined }); const hint = h.out.filter(m => m.type === 'hint' || m.type === 'error').pop(); for (let j = h.out.length - 1; j >= 0; j--) if (h.out[j].type === 'hint') h.out.splice(j, 1); if (!hint || hint.type !== 'hint') { console.log('hint failed', JSON.stringify(hint).slice(0, 300)); stats.err++; break; } h.send({ type: 'act', keys: hint.keys });
  }
  if (over && over !== 1) stats.done++;
  // the summary arrives after the review finishes (timers in the worker)
  if (QUICK) { h.out.length = 0; continue; }
  await new Promise(r => setTimeout(r, 50)); for (let w = 0; w < 400 && !h.out.some(m => m.type === 'summary'); w++) await new Promise(r => setTimeout(r, 50));
  const sm = h.out.find(m => m.type === 'summary'); if (sm) lastSummary = sm.summary; h.out.length = 0;
}
if (QUICK) { console.log(`${FMT}: ${stats.done}/${N} duels finished, ${stats.stuck} stuck, ${stats.err} errors (${Math.round((Date.now() - T0) / 1000)} s)`); process.exit(stats.stuck || stats.err || stats.done < N ? 1 : 0); }
console.log(JSON.stringify(stats));
if (lastSummary) console.log(JSON.stringify({ mistakes: lastSummary.mistakes, good: lastSummary.good, turning: lastSummary.turning, reviewed: lastSummary.reviewedCount, totals: lastSummary.totals }, null, 1).slice(0, 2500));
}
})();
