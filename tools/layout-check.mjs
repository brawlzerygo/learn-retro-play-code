// Layout check for the duel screen (game-design, 2026-12-03). Zack's rule: everything fits snug and clean, nothing overlaps, and text
// never spills out of its box. This plays a demo duel with autoplay in headless Chrome and, every few seconds, lists:
//  - HUD pieces (plates, keys, tags, panels) that overlap each other or sit closer than the minimum gap
//  - text that spills out of its box (clipped or overflowing)
// Usage: node tools/layout-check.mjs [web|phone|both] [samples] [base url]   (default: both, 12, http://localhost:8801/play/)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const [mode = 'both', samplesArg = '12', base = 'http://localhost:8801/play/'] = process.argv.slice(2);
const SIZES = { web: [[1920, 1080], [1440, 900]], phone: [[390, 844], [375, 553]] };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const procs = []; const kill = () => { for (const p of procs) { try { p.kill('SIGKILL'); } catch {} } };
process.on('exit', kill); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
process.on('uncaughtException', e => { console.error(e); process.exit(1); }); process.on('unhandledRejection', e => { console.error(e); process.exit(1); });

// runs in the page: find HUD pieces, check overlaps and text overflow
const PROBE = `(() => {
  const st = document.querySelector('#stage'), sr = st.getBoundingClientRect(), sc = sr.width / (st.classList.contains('m') ? st.offsetWidth : 1920) || 1;
  const vis = e => { const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .05) return false; const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6; };
  const name = e => (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '') || e.tagName.toLowerCase();
  // HUD pieces: positioned elements in the duel screen and overlay layers that draw a plate (background or border) or carry text
  const roots = [...document.querySelectorAll('#s-duel, #ov, #layer')];
  const stA = sr.width * sr.height, DECOR = /\b(card|bk|fx|vign|lampglow|amb|glow|ring|spark|flash|letterbox)\b/;
  const all = [...new Set(roots.flatMap(r => [...r.querySelectorAll('*')]))].filter(e => { if (!vis(e) || e.closest('canvas, #hand, .hc, .dlist, .dlg, .veil, #hpop, #ohand, .ohand')) return false; const c = getComputedStyle(e); if (!/absolute|fixed/.test(c.position)) return false;
    const r0 = e.getBoundingClientRect(); if (r0.width * r0.height > stA * 0.3) return false;                 // backdrops and containers
    if (typeof e.className === 'string' && DECOR.test(e.className)) return false;                            // flying cards and effects
    if (c.pointerEvents === 'none' && !(e.innerText || '').trim()) return false;                               // decoration with no text
    const plate = c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none' || parseFloat(c.borderTopWidth) > 0; const text = (e.innerText || '').trim().length > 0; return plate || text; });
  // keep the outermost piece of each nested group
  const pieces = all.filter(e => !all.some(o => o !== e && o.contains(e)));
  const R = e => e.getBoundingClientRect(), out = { overlaps: [], tight: [], spill: [] }, GAP = 6 * sc;
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
    const a = R(pieces[i]), b = R(pieces[j]); const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 3 && oy > 3) out.overlaps.push(name(pieces[i]) + ' x ' + name(pieces[j]) + ' (' + Math.round(ox) + 'x' + Math.round(oy) + 'px)');
    else if (ox > -GAP && oy > -GAP && (ox > 0 || oy > 0)) out.tight.push(name(pieces[i]) + ' / ' + name(pieces[j]));
  }
  // text that spills: an element with its own text whose content is wider or taller than its box
  for (const e of new Set(roots.flatMap(r => [...r.querySelectorAll('*')]))) { if (!vis(e) || e.closest('canvas, .dlist .card')) continue; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
    if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 || e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 0 && getComputedStyle(e).overflowY !== 'visible') out.spill.push(name(e) + ' "' + e.innerText.trim().slice(0, 40) + '"');
    const r = R(e); if (r.right > sr.right + 1 || r.left < sr.left - 1) out.spill.push(name(e) + ' off screen "' + e.innerText.trim().slice(0, 40) + '"'); }
  return out;
})()`;

async function run(kind, w, h) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lc-'));
  const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--mute-audio', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }); procs.push(proc);
  try {
    const wsUrl = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('no chrome')), 20000); });
    const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
    let id = 0, sid; const wait = new Map();
    const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
    ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && wait.has(m.id)) { const [res, rej] = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
    const phone = kind === 'phone';
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 2 : 1, mobile: phone }, sid);
    if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sid);
    const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
    await send('Page.navigate', { url: base + '?mute' + (phone ? '&mobile' : '') }, sid); await sleep(2500);
    await ev(`localStorage.setItem('lrplay:wip','1');localStorage.setItem('lrplay:seenv','9.99');localStorage.setItem('lrplay:tour','1');localStorage.setItem('lrplay:set',JSON.stringify({muted:true}));1`);
    await send('Page.navigate', { url: base + '?mute&demo&autoplay' + (phone ? '&mobile' : '') }, sid);
    for (let t = 0; t < 40; t++) { if (await ev(`!!(window.__lr && document.querySelector('#mainMenu'))`).catch(() => 0)) break; await sleep(300); }
    await sleep(1200); await ev(`window.__lr.start(),1`);
    const found = new Map(), add = (k, s) => { const key = k + ': ' + s; found.set(key, (found.get(key) || 0) + 1); };
    for (let k = 0; k < +samplesArg; k++) { await sleep(2500); const o = await ev(PROBE).catch(() => null); if (!o) continue; o.overlaps.forEach(s => add('OVERLAP', s)); o.tight.forEach(s => add('TOO CLOSE', s)); o.spill.forEach(s => add('TEXT', s)); }
    ws.close();
    console.log(`\n== ${kind} ${w}x${h}: ${found.size ? found.size + ' problems' : 'clean'}`);
    for (const [k, n] of [...found].sort()) console.log(`  ${k}  (${n}/${samplesArg} samples)`);
    return found.size;
  } finally { try { proc.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
}

let total = 0;
for (const kind of mode === 'both' ? ['web', 'phone'] : [mode]) for (const [w, h] of SIZES[kind]) total += await run(kind, w, h);
console.log(total ? `\n${total} problems in all` : '\nAll clean'); process.exit(0);
