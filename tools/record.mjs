// Records short clips of the game for Zack to watch (Zack, 2026-11-25: "id like to see the animation in here too either as a clip").
// Runs the game at http://localhost:8801/play/ in headless Chrome, plays a scene, captures frames with the DevTools screencast,
// and joins them into an MP4 with ffmpeg at their real timing. node tools/record.mjs <scene> <out.mp4> [phone]
//   scenes: undo (a play, then Undo), jank (a jank theme's deck reveal: node tools/record.mjs jank out.mp4 web a|b|c), roll (Fully random: dice and wheel), packs (a booster box opening, the foil shimmer, a Super and an Ultra Rare reveal)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, execFileSync } from 'node:child_process';
const [scene, out, phone0, fx] = process.argv.slice(2); const phone = phone0 === 'phone';   // node tools/record.mjs duel clips/x.mp4 web|phone [fx style]
const BIN = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(b => fs.existsSync(b));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
const proc = spawn(BIN, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 20000); });
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const wait = new Map(), frames = [];
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data);
  if (m.id && wait.has(m.id)) { const [res, rej] = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.error('console:', m.params.args.map(a => a.value || a.description).join(' ').slice(0, 400));
  if (m.method === 'Runtime.exceptionThrown') console.error('exception:', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400));
  if (m.method === 'Page.screencastFrame') { if (!globalThis.recPaused) frames.push({ t: m.params.metadata.timestamp, data: m.params.data }); send('Page.screencastFrameAck', { sessionId: m.params.sessionId }, sid); } });
let sid; const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); ({ sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true }));
const W = +(process.env.REC_W || (phone ? 390 : 1280)), H = +(process.env.REC_H || (phone ? 844 : 720));   // REC_W/REC_H: another size (1920x1080 for board mock-ups)
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: phone ? 2 : 1, mobile: !!phone }, sid);
if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sid);
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Runtime.enable', {}, sid);
await send('Page.navigate', { url: `http://localhost:8801/play/?rec=1&roll=3&test=1${scene === 'duel' ? '&demo&autoplay' : ''}${fx ? (scene === 'jank' ? '&jk=' : '&fx=') + fx : ''}${process.env.REC_Q || ''}` }, sid);   // REC_Q: more query, e.g. &mat=arena
for (let i = 0; i < 60; i++) { await sleep(250); try { if (await ev(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`)) break; } catch {} }
await ev(`localStorage.setItem('lrplay:set', JSON.stringify({ muted: true })); localStorage.removeItem('lrplay:sealed'); 1`);
await send('Page.reload', {}, sid);
for (let i = 0; i < 60; i++) { await sleep(250); try { if (await ev(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`)) break; } catch {} }
await sleep(2200);
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('no '+${JSON.stringify(sel)}); e.click(); return 1})()`);
let secs = 9;
if (scene === 'roll') {
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=random]'); await sleep(700); await click('#rndBody [data-go2=goat]'); await sleep(900);
  await send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 }, sid); await sleep(300);
  await click('#rndBody [data-go2=random]'); await sleep(1300);
  await click('#die'); await sleep(3300);          // the throw, the bounces, the landing, the wheel coming in
  await click('#rGo'); await sleep(6400);          // the spin and the landing
  await sleep(2000); await click('#rpGo'); secs = 2.4;   // the deck popup, then See deck                 // See your deck: the deck fades in
} else if (scene === 'jank') {
  // a jank theme picked in Build it: the reveal option given as the 4th argument (a, b or c), then the deck fading in
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=random]'); await sleep(700); await click('#rndBody [data-go2=goat]'); await sleep(900);
  await send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 }, sid); await sleep(700);
  await click('#rndBody [data-go2="t:Dragon"]'); secs = 7.5;
} else if (scene === 'duel') {
  // the duel from the ?demo board, your side played by autoplay, the computer at Intermediate
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=standard]'); await sleep(600); await click('.fmt[data-fmt=goat]'); await sleep(900);
  await click('#s-deck .dk'); await sleep(400); await ev(`(()=>{document.querySelector('#oppRand')&&document.querySelector('#oppRand').click();const b=[...document.querySelectorAll('#s-deck button')].find(b=>b.textContent.trim()==='Intermediate');b&&b.click();return 1})()`); await sleep(400);
  await click('#duelGo'); await sleep(2900);
  await send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 }, sid); secs = +(process.env.REC_SECS || 26);
} else if (scene === 'rewind') {
  // 1.86 hotfix check (2026-12-01): the results screen's Duel log and Rewind buttons, then a rewind whose new line is the only one counted.
  // The duel plays itself (autoplay, Fast) while recording is paused; pauses are cut from the clip (recGapCap)
  globalThis.recGapCap = 1.2;
  await ev(`(()=>{const s=JSON.parse(localStorage.getItem('lrplay:set')||'{}');s.speed='fast';s.muted=true;localStorage.setItem('lrplay:set',JSON.stringify(s));localStorage.setItem('lrplay:seenv','999');localStorage.removeItem('lrplay:resume');return 1})()`);
  await send('Page.navigate', { url: 'http://localhost:8801/play/?rec=1&test=1&autoplay' }, sid);
  for (let i = 0; i < 60; i++) { await sleep(250); try { if (await ev(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`)) break; } catch {} } await sleep(1200);
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=standard]'); await sleep(600); await click('.fmt[data-fmt=goat]'); await sleep(900);
  await ev(`(()=>{document.querySelectorAll('#s-deck .dk')[0].click();return 1})()`); await sleep(2600); await ev(`(()=>{document.querySelectorAll('#s-deck .dk')[1].click();const b=[...document.querySelectorAll('#s-deck button')].find(b=>b.textContent.trim()==='Beginner');b&&b.click();return 1})()`); await sleep(600);
  await click('#duelGo');
  const over = async () => { for (let i = 0; i < 600; i++) { await sleep(500); if (await ev(`!!document.getElementById('postBar')`)) return; } throw new Error('duel did not end'); };
  globalThis.recPaused = true; await send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 }, sid);
  await over(); globalThis.recPaused = false; await sleep(1500);
  await click('#postBar [data-p="res"]'); await sleep(3500);
  await click('#resLog'); await sleep(2500); await click('.logdlg [data-x]'); await sleep(900);
  await click('#resRew'); await sleep(2200);
  await ev(`(()=>{const r=[...document.querySelectorAll('.rewdlg [data-r]')];const e=r[Math.max(0,r.length-3)];e.scrollIntoView({block:'center'});return 1})()`); await sleep(1200);
  await ev(`(()=>{const r=[...document.querySelectorAll('.rewdlg [data-r]')];r[Math.max(0,r.length-3)].click();return 1})()`); await sleep(2600);   // the "are you sure?" question
  await ev(`(()=>{const d=[...document.querySelectorAll('.dlg')].pop();d.querySelector('[data-y]').click();return 1})()`); await sleep(4000);
  globalThis.recPaused = true; await over(); globalThis.recPaused = false; await sleep(1200);
  await click('#postBar [data-p="res"]'); await sleep(1500);
  await ev(`(()=>{const e=[...document.querySelectorAll('#s-results *')].find(x=>/damage in total/.test(x.textContent)&&x.children.length<2);e&&e.scrollIntoView({block:'center'});return 1})()`); secs = 3.5;
} else if (scene === 'trapmon') {
  // a Trap monster on the field shows its ATK/DEF (1.86 hotfix): Embodiment of Apophis Set, activated, lands in a Monster Zone with stats
  const board = encodeURIComponent(JSON.stringify([{ st: [{ n: 'Embodiment of Apophis', pos: 'set' }], hand: ['Sangan'] }, { m: ['Mystic Tomato'] }]));
  await ev(`(()=>{const s=JSON.parse(localStorage.getItem('lrplay:set')||'{}');s.speed='normal';s.muted=true;localStorage.setItem('lrplay:set',JSON.stringify(s));localStorage.setItem('lrplay:seenv','999');localStorage.removeItem('lrplay:resume');return 1})()`);
  await send('Page.navigate', { url: 'http://localhost:8801/play/?rec=1&test=1&board=' + board }, sid);
  for (let i = 0; i < 60; i++) { await sleep(250); try { if (await ev(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`)) break; } catch {} } await sleep(1200);
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=standard]'); await sleep(600); await click('.fmt[data-fmt=goat]'); await sleep(900);
  await ev(`(()=>{document.querySelectorAll('#s-deck .dk')[0].click();return 1})()`); await sleep(2600); await ev(`(()=>{document.querySelectorAll('#s-deck .dk')[1].click();return 1})()`); await sleep(600);
  await click('#duelGo');
  for (let i = 0; i < 80; i++) { await sleep(250); if (await ev(`(()=>{const D=self.__lr&&self.__lr.D;return !!(D&&D.prompt&&!D.busy&&D.prompt.type==='idle')})()`)) break; } await sleep(800);
  await send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 }, sid); await sleep(1200);
  await ev(`(()=>{const D=self.__lr.D;const o=D.prompt.opts.find(o=>o.kind==='act');if(!o) throw new Error('no act: '+D.prompt.opts.map(o=>o.label).join('|'));self.__lr.send([o.key]);return 1})()`);
  for (let i = 0; i < 40; i++) { await sleep(300); const t = await ev(`(()=>{const D=self.__lr.D;if(!D.prompt||D.busy) return 'wait';if(D.prompt.type==='idle') return 'idle';if(D.prompt.type==='respond'){self.__lr.send(['pass']);return 'p'}self.__lr.send([D.prompt.opts[0].key]);return 'x'})()`); if (t === 'idle') break; }
  secs = 3;
} else if (scene === 'undo') {
  // Undo (Zack, 2026-11-29: "make me a quick video on undo in action"): the ?demo Goat board with Undo on; you activate Mystical
  // Space Typhoon on their Set card, it resolves, then Undo puts everything back
  await ev(`(()=>{const s=JSON.parse(localStorage.getItem('lrplay:set')||'{}');s.undo=${process.env.REC_ASK ? "'ask'" : 'true'};s.speed='normal';s.muted=true;localStorage.setItem('lrplay:set',JSON.stringify(s));return 1})()`);
  await send('Page.navigate', { url: 'http://localhost:8801/play/?rec=1&test=1&demo' }, sid);
  for (let i = 0; i < 60; i++) { await sleep(250); try { if (await ev(`!!document.querySelector('#mainMenu .mi[data-go=mode]')`)) break; } catch {} } await sleep(1500);
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=standard]'); await sleep(600); await click('.fmt[data-fmt=goat]'); await sleep(900);
  await click('#s-deck .dk'); await sleep(400); await ev(`(()=>{document.querySelector('#oppRand')&&document.querySelector('#oppRand').click();const b=[...document.querySelectorAll('#s-deck button')].find(b=>b.textContent.trim()==='Intermediate');b&&b.click();return 1})()`); await sleep(400);
  await click('#duelGo');
  const idle = async () => { for (let i = 0; i < 80; i++) { await sleep(200); if (await ev(`(()=>{const D=self.__lr&&self.__lr.D;if(D&&D.prompt&&!D.busy&&D.prompt.type==='respond'&&D.prompt.opts.some(o=>o.key==='pass')){self.__lr.send(['pass']);return false}return !!(D&&D.prompt&&!D.busy&&D.prompt.type==='idle')})()`)) return; } throw new Error('no idle prompt: '+await ev(`(()=>{const D=self.__lr&&self.__lr.D;return JSON.stringify({lr:!!self.__lr,D:!!D,busy:D&&D.busy,p:D&&D.prompt&&{type:D.prompt.type,p:D.prompt.p,n:D.prompt.opts&&D.prompt.opts.length},scr:document.querySelector('.scr.on, section.on')?.id})})()`)); };
  await idle(); await sleep(600);
  await send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 }, sid); await sleep(1500);
  await ev(`(()=>{const D=self.__lr.D;const o=D.prompt.opts.find(o=>o.label==='Activate');if(!o) throw new Error('no MST: '+D.prompt.opts.map(o=>o.label).join('|'));self.__lr.send([o.key]);return 1})()`);
  for (let i = 0; i < 40; i++) { await sleep(300); const t = await ev(`(()=>{const D=self.__lr.D;if(!D.prompt||D.busy) return 'wait';if(D.prompt.type==='idle') return 'idle';if(D.prompt.type==='respond'){self.__lr.send(['pass']);return 'passed'}const o=D.prompt.opts[0];self.__lr.send([o.key]);return 'picked'})()`); if (t === 'idle') break; }
  await sleep(2200);
  await click('#tUndo'); if (process.env.REC_ASK) { await sleep(2000); await click('.dlg [data-y]'); } secs = 4;   // REC_ASK=1: Undo set to "on, ask first"
} else if (scene === 'settings') {
  // Settings with the Table row on Rewind, then the board preview opened (REC_SECS short; frames make the stills)
  await ev(`(()=>{const s=JSON.parse(localStorage.getItem('lrplay:set')||'{}');s.table='rewind';localStorage.setItem('lrplay:set',JSON.stringify(s));return 1})()`); await send('Page.reload', {}, sid);
  for (let i = 0; i < 60; i++) { await sleep(250); try { if (await ev(`!!document.querySelector('[data-go=settings]')`)) break; } catch {} } await sleep(1500);
  await send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 }, sid);
  await click('[data-go=settings]'); await sleep(1600); await click('#setList [data-prev]'); secs = 2;
} else if (scene === 'siding') {
  // best of three (1.87): pick Best of three, lose game 1, side two cards in, pick who goes first, game 2 starts with the score on the board
  await ev(`localStorage.setItem('lrplay:seenv','999');localStorage.removeItem('lrplay:resume');1`);
  const idle = async () => { for (let i = 0; i < 80; i++) { await sleep(250); if (await ev(`(()=>{const D=self.__lr&&self.__lr.D;return !!(D&&D.prompt&&!D.busy)})()`)) return; } };
  await click('#mainMenu .mi[data-go=mode]'); await sleep(600);
  await send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 }, sid); await sleep(500);
  // 1.87 order: Standard, format, match; then pick and lock in both decks (the lock-in bar)
  await click('[data-mode=standard]'); await sleep(1400); await click('.fmt[data-fmt=edison]'); await sleep(1200); await click('[data-bo=bo3]'); await sleep(1400);
  const pickLock = async i => { await ev(`(()=>{const d=[...document.querySelectorAll('#s-deck #deckList .dk:not(.mysrow)')][${i}];d&&d.click();return 1})()`); await sleep(1000); await ev(`(()=>{const b=document.querySelector('#lockBar [data-lock]');b&&b.click();return 1})()`); await sleep(1600); };
  await pickLock(0); await pickLock(1); await sleep(1800);   // the ready screen grows in
  globalThis.recPaused = true;
  await click('#duelGo'); await sleep(9000); await idle(); globalThis.recPaused = false;
  await sleep(2200); await click('#tMenu'); await sleep(900); await click('[data-a=giveup]'); await sleep(900);
  await ev(`(()=>{const d=[...document.querySelectorAll('.dlg')].pop();(d.querySelector('[data-y]')||d.querySelector('.pri')).click();return 1})()`); await sleep(5200);
  await click('#postBar [data-p=side]'); await sleep(2400);
  for (const [z, i] of [['m', 38], ['s', 9], ['m', 39], ['s', 10]]) { await click(`#sideScr [data-z=${z}][data-i="${i}"]`); await sleep(900); }
  await click('#sideScr [data-fp="1"]'); await sleep(1100); await click('#sideScr [data-go]'); await sleep(800);
  globalThis.recPaused = true; await sleep(9000); await idle(); globalThis.recPaused = false; secs = 3.5;
} else if (scene === 'packs') {
  await click('#mainMenu .mi[data-go=mode]'); await sleep(500); await click('[data-mode=sealed]'); await sleep(700); await click('[data-spool=goat]'); await sleep(900);
  await send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 }, sid); await sleep(400);
  await click('[data-box=box]'); await sleep(1600); await click('#czoom [data-z=go]'); await sleep(1800);
  await click('[data-go2=box]'); await sleep(900);   // the lid lifts
  // make the first pack hold a Super Rare and an Ultra Rare so the clip shows both reveals, then redraw it
  await ev(`(()=>{const L=self.__lr,T=L.draftTiers('goat'),x=JSON.parse(localStorage.getItem('lrplay:sealed'));x.packs[0]=[...T.main.C.slice(10,16),T.main.R[3],T.main.SR[2],T.main.UR[1]].map(String);localStorage.setItem('lrplay:sealed',JSON.stringify(x));L.renderSealed(false);return 1})()`);
  await sleep(2600);   // the first pack shimmers
  await click('#sOpen'); secs = 7.5;
}
await sleep(secs * 1000);
const endT = Date.now() / 1000; await send('Page.stopScreencast', {}, sid); await sleep(200);
const fdir = fs.mkdtempSync(path.join(os.tmpdir(), 'frames-')); let list = '';
frames.forEach((f, i) => { const p = path.join(fdir, `f${String(i).padStart(5, '0')}.jpg`); fs.writeFileSync(p, Buffer.from(f.data, 'base64')); const d = Math.min(globalThis.recGapCap || 1e9, i + 1 < frames.length ? frames[i + 1].t - f.t : Math.max(0.04, endT - f.t)); /* the last frame holds to the end */ list += `file '${p}'\nduration ${Math.max(0.01, d).toFixed(4)}\n`; });
list += `file '${path.join(fdir, `f${String(frames.length - 1).padStart(5, '0')}.jpg`)}'\n`;
fs.writeFileSync(path.join(fdir, 'list.txt'), list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(fdir, 'list.txt'), '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-crf', '22', '-movflags', '+faststart', out]);
console.log(`${scene}: ${frames.length} frames -> ${out}`);
ws.close(); proc.kill(); await sleep(400); for (const d of [dir, fdir]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} } process.exit(0);
