// the engine: YGOPro, the game's engine since 1.84 (Zack, 2026-12-01: "we need everything on the new engine"); OLD=1 runs the old one
const OLDE = !!process.env.OLD; let YLIB = null, YMOD = null;
// Undo check (Settings > Undo, 2026-11-29): plays duels in the game's duel host (js/worker.js), and at random choices takes the
// last play back. After each undo the board and the prompt must be exactly what they were where that play started, and the duel
// must play on to the end. node play/tools/test_undo.js [games] [format]
const vm = require('vm'), fs = require('fs'), path = require('path');
const PLAY = path.join(__dirname, '..'); const N = +process.argv[2] || 6, FMT = process.argv[3] || 'goat';
function host() {
  const out = []; const ctx = { console, Math, Date, setTimeout: () => 0, location: { search: OLDE ? '?engine=old' : '' }, postMessage: m => out.push(m), performance };
  if (!OLDE) ctx.ygoBoot = async E => E.boot(YLIB, YMOD);
  ctx.self = ctx; ctx.importScripts = (...fs_) => { for (const f of fs_) vm.runInContext(fs.readFileSync(path.join(PLAY, 'js', f.replace(/\?.*$/, '')), 'utf8'), ctx, { filename: f }); };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(PLAY, 'js/worker.js'), 'utf8'), ctx, { filename: 'worker.js' });
  return { send: m => ctx.onmessage({ data: m }), out, ctx };
}
(async () => {
if (!OLDE) { YMOD = await import(path.join(PLAY, 'engine-ygo/ocgcore/dist/index.js')); YLIB = await YMOD.default({ sync: true }); }
const h = host(); h.send({ type: 'init' }); for (let w = 0; w < 300 && !h.out.length; w++) await new Promise(r => setTimeout(r, 20)); const ready = h.out.shift(); const ok = ready.formats[FMT].decks.filter(d => d.ready);
let seedR = 7; const rnd = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;
const key = m => JSON.stringify({ v: m.view, p: m.prompt && { type: m.prompt.type, text: m.prompt.text, opts: m.prompt.opts.map(o => o.key) } });
const res = { duels: 0, finished: 0, undos: 0, matched: 0, bad: 0, stuck: 0 };
for (let i = 0; i < N; i++) {
  const you = ok[i % ok.length].name, cpu = ok[(i * 5 + 2) % ok.length].name; res.duels++;
  h.out.length = 0; h.send({ type: 'start', format: FMT, you, cpu, level: 'intermediate', seed: 500 + i, first: i % 2 });
  const seen = []; // the board at each choice that offered undo, newest last
  let guard = 0, done = false;
  while (!done && guard++ < 1500) {
    const ms = h.out.splice(0).filter(m => m.type === 'update' || m.type === 'error');
    if (ms.some(m => m.type === 'error')) { res.bad++; console.log('error', ms.find(m => m.type === 'error').message); break; }
    const last = ms[ms.length - 1]; if (!last) { res.stuck++; break; }
    if (last.over) { res.finished++; done = true; break; }
    if (!last.prompt) { res.stuck++; break; }
    if (last.reset) { const want = seen.pop(); res.undos++; if (want === key(last)) res.matched++; else { res.bad++; console.log(`duel ${i}: board after undo differs from the earlier choice`); } }
    const pr = last.prompt;
    if (last.undo && seen.length && rnd() < 0.15) { h.send({ type: 'undo' }); continue; }   // back to the start of your last play
    // a simple player: a random choice, ending turns sometimes
    let k; if (pr.type === 'idle' || pr.type === 'respond') { const o = pr.opts; k = [o[Math.floor(rnd() * o.length)].key]; }
    else { const n = Math.max(pr.min || 1, 1); k = pr.opts.slice().sort(() => rnd() - 0.5).slice(0, n).map(o => o.key); }
    if (pr.type === 'idle' || (pr.type === 'respond' && k[0] !== 'pass')) seen.push(key(last));   // a play starts here
    h.send({ type: 'act', keys: k });
  }
  if (!done && guard >= 1500) res.stuck++;
}
console.log(FMT, JSON.stringify(res));
process.exit(res.bad || res.stuck ? 1 : 0);
})();
