// A still of a duel from a preset board, in headless Chrome (like tools/record_fix.mjs).
// node tools/still.mjs <out.png> <web|phone> [extra query, e.g. "fan&mat=rewind"]   needs the game at http://localhost:8801/play/
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const [out, kind = 'web', q = ''] = process.argv.slice(2);
const board = [{ hand: ['Blackwing - Gale the Whirlwind', 'Blackwing - Bora the Spear', 'Blackwing - Kalut the Moon Shadow', 'Mystical Space Typhoon', 'Mirror Force', 'Dark Hole'], m: ['Blackwing - Shura the Blue Flame'], turn: 2 },
  { hand: ['Mystical Space Typhoon', 'Mirror Force', 'Dark Hole', 'Torrential Tribute', 'Card Destruction'], m: ['Gene-Warped Warwolf'] }];
const phone = kind === 'phone';
const BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'still-'));
const proc = spawn(BIN, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
await send('Emulation.setDeviceMetricsOverride', phone ? { width: 390, height: 844, deviceScaleFactor: 3, mobile: true } : { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }, sid);
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (x, ms = 30000) => { for (let t = 0; t < ms; t += 200) { try { if (await ev(x)) return; } catch {} await sleep(200); } throw new Error('timed out: ' + x); };
const URL = `http://localhost:8801/play/?${phone ? 'mobile&' : ''}${q}&board=` + encodeURIComponent(JSON.stringify(board));
await send('Page.navigate', { url: URL }, sid); await until(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`);
await ev(`localStorage.setItem('lrplay:set', JSON.stringify({ muted: true, paceV: 2, table: '${process.env.TABLE || 'rewind'}' })); localStorage.setItem('lrplay:wip','1'); localStorage.setItem('lrplay:sel', JSON.stringify({ fmt: 'edison', tier: 'all', level: 'intermediate' })); 1`);
await send('Page.reload', {}, sid); await until(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`); await sleep(1200);
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('no '+${JSON.stringify(sel)}); e.click(); return 1})()`);
await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=standard]'); await sleep(600); await click('.fmt[data-fmt=edison]'); await sleep(900);
await click('.dk[data-deck="Blackwing"]'); await sleep(400);
if (phone) { await ev(`(document.querySelector('[data-mt=op], #mdTabs [data-t=op], #mdTabs button:last-child')||{click(){}}).click(),1`); await sleep(400); }
await click('.dk[data-deck="Hero Frog"]'); await sleep(400); await click('#duelGo');
await until(`document.querySelectorAll('#hand .hc').length >= 7`, 45000); await sleep(3500);
const { data } = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(out, Buffer.from(data, 'base64')); console.log('wrote', out);
ws.close(); proc.kill(); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} process.exit(0);
