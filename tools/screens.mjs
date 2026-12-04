// Screenshots of every menu screen (title, settings, mode, format, deck, build, stats, draft, sealed, random) in headless Chrome.
// node tools/screens.mjs <out_dir> [web|phone] [base url]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const [outDir, kind = 'web', base = 'http://localhost:8801/play/'] = process.argv.slice(2), phone = kind === 'phone';
fs.mkdirSync(outDir, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scr-'));
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
// close Chrome on every exit, errors included: failed runs left headless browsers running and heated the Mac (2026-12-02)
const done = () => { try { proc.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', done); for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(1));
process.on('uncaughtException', e => { console.error(e); process.exit(1); }); process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
const wsUrl = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('no chrome')), 20000); });
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0, sid; const wait = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && wait.has(m.id)) { const [res, rej] = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
await send('Emulation.setDeviceMetricsOverride', phone ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sid);
if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sid);
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async name => { await sleep(1400); const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }, sid); fs.writeFileSync(path.join(outDir, `${kind}-${name}.jpg`), Buffer.from(data, 'base64')); console.log(name); };
const go = async () => { await send('Page.navigate', { url: base + (phone ? '?mobile' : '') }, sid); for (let t = 0; t < 60; t++) { if (await ev(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`).catch(() => 0)) break; await sleep(250); } await ev(`localStorage.setItem('lrplay:wip','1');localStorage.setItem('lrplay:set',JSON.stringify({muted:true}));1`); };
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('no '+${JSON.stringify(sel)}); e.click(); return 1})()`);
await go(); await send('Page.reload', {}, sid); await sleep(2500); await shot('title');
for (const [name, steps] of [['settings', ['#mainMenu .mi[data-go=settings]']], ['stats', ['#mainMenu .mi[data-go=stats]']], ['build', ['#mainMenu .mi[data-go=build]']],
  ['mode', ['#mainMenu .mi[data-go=mode]']], ['format', ['#mainMenu .mi[data-go=mode]', '[data-mode=standard]']], ['deck', ['#mainMenu .mi[data-go=mode]', '[data-mode=standard]', '.fmt[data-fmt=edison]']],
  ['draft', ['#mainMenu .mi[data-go=mode]', '[data-mode=draft]']], ['sealed', ['#mainMenu .mi[data-go=mode]', '[data-mode=sealed]']], ['random', ['#mainMenu .mi[data-go=mode]', '[data-mode=random]']]]) {
  await go(); await sleep(1200);
  try { for (const s of steps) { await click(s); await sleep(800); } await shot(name); } catch (e) { console.log('skip', name, e.message); }
}
ws.close(); proc.kill(); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} process.exit(0);
