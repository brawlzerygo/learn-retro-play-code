// Memory guard (2026-12-01, from phone crash reports on 1.84): one duel, both seats at a level, measuring the memory the engine holds.
// The live 1.84 engine copied the whole 16 MB core on every play and try, peaking near 924 MB in 60 Tournament steps (phones close the page).
// node play/tools/test_memory.js [format] [level] [seed] [steps]   fails if memory peaks above 300 MB.
const vm = require('vm'), fs = require('fs'), path = require('path');
const PLAY = path.join(__dirname, '..'); const FMT = process.argv[2] || 'goat', LEVEL = process.argv[3] || 'tournament', SEED = +process.argv[4] || 1001, MAXS = +process.argv[5] || 400;
let copied = 0; const os = Uint8Array.prototype.slice; Uint8Array.prototype.slice = function (...a) { const r = os.apply(this, a); if (r.length > 1e6) copied += r.length; return r; };
function host() {
  const out = []; const ctx = { console, Math, Date, setTimeout, location: { search: '' }, postMessage: m => out.push(m), performance };
  ctx.ygoBoot = async E => E.boot(YLIB, YMOD);
  ctx.self = ctx; ctx.importScripts = (...fs_) => { for (const f0 of fs_) { let f = path.join(PLAY, 'js', f0.replace(/\?.*$/, '')); if (/engine-ygo\.js$/.test(f) && process.env.ENGINE_FILE) f = process.env.ENGINE_FILE; vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f }); } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(PLAY, 'js/worker.js'), 'utf8'), ctx, { filename: 'worker.js' });
  return { send: m => ctx.onmessage({ data: m }), out, ctx };
}
let YLIB, YMOD;
(async () => {
  YMOD = await import(path.join(PLAY, 'engine-ygo/ocgcore/dist/index.js')); YLIB = await YMOD.default({ sync: true });
  const h = host(); h.send({ type: 'init' }); for (let w = 0; w < 200 && !h.out.length; w++) await new Promise(r => setTimeout(r, 20)); const ready = h.out.shift();
  const ok = ready.formats[FMT].decks.filter(d => d.ready); const you = ok[0].name, cpu = ok[3 % ok.length].name;
  h.out.length = 0; h.send({ type: 'start', format: FMT, you, cpu, level: LEVEL, seed: SEED, first: 0, noReview: true });
  let peak = 0, steps = 0, worstStep = 0, t0 = Date.now(), over = null, turn = 0;
  for (; steps < MAXS; steps++) {
    await new Promise(r => setTimeout(r, 0));
    const ms = h.out.splice(0).filter(m => m.type === 'update' || m.type === 'error'); for (const m of ms) { if (m.type === 'error') { console.log('ERROR', m.message); over = 1; } if (m.over) over = m.over; }
    const mu = process.memoryUsage(); peak = Math.max(peak, mu.arrayBuffers);
    if (over) break; const last = ms[ms.length - 1]; if (!last || !last.prompt) { console.log('no prompt'); break; }
    const c0 = copied, ts = Date.now();
    h.send({ type: 'hint', level: LEVEL }); const hint = h.out.filter(m => m.type === 'hint').pop(); for (let j = h.out.length - 1; j >= 0; j--) if (h.out[j].type === 'hint') h.out.splice(j, 1);
    if (!hint || !hint.keys) { console.log('no hint'); break; }
    h.send({ type: 'act', keys: hint.keys });
    worstStep = Math.max(worstStep, copied - c0);
  }
  console.log(JSON.stringify({ engine: process.env.ENGINE_FILE ? 'HEAD(live)' : 'working', FMT, LEVEL, steps, over: !!over, secs: Math.round((Date.now() - t0) / 1000), copiedMB: Math.round(copied / 1e6), worstStepMB: Math.round(worstStep / 1e6), peakArrayBuffersMB: Math.round(peak / 1e6) }));
  process.exit(peak > 300e6 ? 1 : 0);
})();
