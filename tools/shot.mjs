// A screenshot of any page at a set size in headless Chrome (phones get real device metrics, unlike --window-size).
// node tools/shot.mjs <url> <out.png> [web|phone] [wait ms]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const [url, out, kind = 'web', waitMs = '4000'] = process.argv.slice(2), phone = kind === 'phone';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-'));
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('no chrome')), 20000); });
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0, sid; const wait = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && wait.has(m.id)) { const [res, rej] = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
await send('Emulation.setDeviceMetricsOverride', phone ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sid);
if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sid);
await send('Page.navigate', { url }, sid); await new Promise(r => setTimeout(r, +waitMs));
const { data } = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(out, Buffer.from(data, 'base64')); console.log('wrote', out);
ws.close(); proc.kill(); await new Promise(r => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} process.exit(0);
