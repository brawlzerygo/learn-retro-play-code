// Short proof clips of a fix, played from a preset board (?board=) in headless Chrome, like tools/record.mjs.
// node tools/record_fix.mjs <scene> <out.mp4>     scenes: synchro (Extra Deck), gy (a Graveyard effect)
// The game must be served at http://localhost:8801/play/ (Browser pane config "learn-retro-play").
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, execFileSync } from 'node:child_process';
const [scene, out] = process.argv.slice(2);
const SET = n => ({ n, pos: 'set' });
const SCENES = {
  // Gale (Tuner, Level 3) + Bora (Level 4) on the field, the other zones filled with Set monsters, so Black Rose Dragon is the one Synchro
  synchro: { board: [{ hand: ['Mystical Space Typhoon'], m: ['Blackwing - Gale the Whirlwind', 'Blackwing - Bora the Spear', SET('Spirit Reaper'), SET('Spirit Reaper'), SET('Spirit Reaper')], extra: ['Black Rose Dragon', 'Stardust Dragon', 'Blackwing Armor Master'], turn: 2 },
      { m: ['Gene-Warped Warwolf', 'Cyber Dragon'], st: [{ n: 'Mirror Force', pos: 'set' }] }],
    card: 'Black Rose Dragon', prefs: ['Attack Position', 'Yes'], secs: 14 },
  // Vayu in the Graveyard: banish it and Sirocco to Synchro Summon Blackwing Armed Wing
  gy: { board: [{ hand: ['Mystical Space Typhoon'], m: [SET('Spirit Reaper'), SET('Spirit Reaper'), SET('Spirit Reaper'), SET('Spirit Reaper')], gy: ['Blackwing - Sirocco the Dawn', 'Plaguespreader Zombie', 'Blackwing - Vayu the Emblem of Honor'], extra: ['Blackwing Armed Wing'], turn: 2 },
      { m: ['Gene-Warped Warwolf'] }],
    card: 'Blackwing - Vayu the Emblem of Honor', prefs: ['Blackwing Armed Wing', 'Attack Position'], secs: 12 },
};
const S = SCENES[scene]; if (!S) { console.log('scenes: ' + Object.keys(SCENES).join(', ')); process.exit(1); }
const BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
const proc = spawn(BIN, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 20000); });
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0, sid; const wait = new Map(), frames = [];
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data);
  if (m.id && wait.has(m.id)) { const [res, rej] = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  if (m.method === 'Page.screencastFrame') { frames.push({ t: m.params.metadata.timestamp, data: m.params.data }); send('Page.screencastFrameAck', { sessionId: m.params.sessionId }, sid); } });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }, sid);
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (x, ms = 20000) => { for (let t = 0; t < ms; t += 200) { try { if (await ev(x)) return true; } catch {} await sleep(200); } throw new Error('timed out: ' + x); };
const mouse = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, sid); };
const URL = 'http://localhost:8801/play/?board=' + encodeURIComponent(JSON.stringify(S.board));
await send('Page.navigate', { url: URL }, sid); await until(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`);
await ev(`localStorage.setItem('lrplay:set', JSON.stringify({ muted: true, paceV: 2 })); localStorage.setItem('lrplay:wip','1'); localStorage.setItem('lrplay:sel', JSON.stringify({ fmt: 'edison', tier: 'all', level: 'intermediate' })); 1`);
await send('Page.reload', {}, sid); await until(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`); await sleep(1500);
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('no '+${JSON.stringify(sel)}); e.click(); return 1})()`);
await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=standard]'); await sleep(600); await click('.fmt[data-fmt=edison]'); await sleep(900);
await click('.dk[data-deck="Blackwing"]'); await sleep(300); await click('.dk[data-deck="Hero Frog"]'); await sleep(300); await click('#duelGo');
await until(`!!document.querySelector('.pilehint')`, 40000); await sleep(600);
await send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 }, sid); await sleep(1800);
// click the lit pile: its counter sits on the pile's corner, the pile itself is down and to the left of it (stage units)
const p = await ev(`(()=>{const r=document.querySelector('.ct.act').getBoundingClientRect(), s=document.querySelector('#stage').getBoundingClientRect().width/1920; return {x:r.x+r.width/2-43*s, y:r.y+r.height/2+77*s}})()`);
await mouse(p.x, p.y); await sleep(1500);
const b = await ev(`(()=>{const t=[...document.querySelectorAll('#dlist .dl.can')].find(x=>x.textContent.includes(${JSON.stringify(S.card)})); const r=t.querySelector('[data-pk]').getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2}})()`);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b.x, y: b.y }, sid); await sleep(700); await mouse(b.x, b.y);
// answer what follows: the listed choices first, else Continue/Pass
const end = Date.now() + S.secs * 1000;
while (Date.now() < end) {
  await sleep(900);
  await ev(`(()=>{const prefs=${JSON.stringify(S.prefs)}; const ks=[...document.querySelectorAll('.dlg [data-k], .dlg .pk')]; if(ks.length){const k=prefs.map(p=>ks.find(x=>x.textContent.includes(p))).find(Boolean)||ks[0]; k.click(); const ok=document.querySelector('.dlg [data-ok]'); ok&&!ok.disabled&&ok.click(); return 1}
    const r=document.querySelector('.respond [data-k=pass]'); if(r){r.click(); return 2} return 0})()`).catch(() => 0);
}
const endT = Date.now() / 1000; await send('Page.stopScreencast', {}, sid); await sleep(200);
const fdir = fs.mkdtempSync(path.join(os.tmpdir(), 'frames-')); let list = '';
frames.forEach((f, i) => { const fp = path.join(fdir, `f${String(i).padStart(5, '0')}.jpg`); fs.writeFileSync(fp, Buffer.from(f.data, 'base64')); const d = i + 1 < frames.length ? frames[i + 1].t - f.t : Math.max(0.04, endT - f.t); list += `file '${fp}'\nduration ${Math.max(0.01, d).toFixed(4)}\n`; });
list += `file '${path.join(fdir, `f${String(frames.length - 1).padStart(5, '0')}.jpg`)}'\n`; fs.writeFileSync(path.join(fdir, 'list.txt'), list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(fdir, 'list.txt'), '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-crf', '22', '-movflags', '+faststart', out]);
console.log(`${scene}: ${frames.length} frames -> ${out}`);
ws.close(); proc.kill(); await sleep(400); for (const d of [dir, fdir]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} } process.exit(0);
