// Annotated feature screenshots for What's new and the roadmap (Zack, 2026-12-03: "whenever we're launching like new UI features like that,
// we should be building those screenshots and then creating the annotations and the text on the screen to explain what the feature is and
// where to look"). Every new UI feature that ships live gets a computer shot and a phone shot; bug fixes don't.
//
//   node play/tools/feature-shot.mjs                 every entry in play/tools/feature-shots.json
//   node play/tools/feature-shot.mjs 188/deck-versions [more keys]
//
// Needs the local server (Browser pane config "learn-retro-play", port 8801). Runs muted. Chrome is always closed at the end.
// Each entry: { key: "<version>/<name>", title, text, web: SHOT, phone: SHOT }, SHOT = { q: "extra url query", ls: { localStorage key: value set before the load }, setup: "js run in the page
// (window.__lr is there; may await)", wait: ms, point: [{ sel, nth, label, side: "above|below|left|right" }] }. Either side may be left out.
// Output: play/shots/<version>/<name>-web.webp (1280 wide) and -phone.webp (780 wide). In js/notes.js a line points at it with
// { t: '...', shot: '<version>/<name>' }. A shot made another way (an older annotated image) can be dropped in under the same names.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// FS_LIST=<file> uses another list (mock-ups); FS_OUT=<folder> writes there instead of shots/
const LIST = JSON.parse(fs.readFileSync(process.env.FS_LIST ? path.resolve(process.env.FS_LIST) : path.join(PLAY, 'tools/feature-shots.json'), 'utf8'));
const want = process.argv.slice(2), todo = want.length ? LIST.filter(e => want.includes(e.key)) : LIST;
if (!todo.length) { console.error('No matching entries in tools/feature-shots.json'); process.exit(1); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
try { const r = await fetch('http://localhost:8801/play/'); if (!r.ok) throw 0; } catch { console.error('Start the local server first (Browser pane config "learn-retro-play", port 8801).'); process.exit(1); }

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fshot-'));
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--mute-audio', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const kill = () => { try { proc.kill('SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', kill); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
process.on('uncaughtException', e => { console.error(e); process.exit(1); }); process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
const wsUrl = await new Promise((res, rej) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 20000); });
const ws = new WebSocket(wsUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const [res, rej] = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } });

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function page(phone, ph = 844) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 500)); return r.result.value; };
  const size = h => send('Emulation.setDeviceMetricsOverride', phone ? { width: 390, height: h, deviceScaleFactor: 2, mobile: true } : { width: 1920, height: h, deviceScaleFactor: 1, mobile: false }, sid);
  await size(phone ? ph : 1080); if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, sid);
  return { sid, ev, size, close: () => send('Target.closeTarget', { targetId }) };
}

async function shoot(entry, kind) {
  const S = entry[kind]; if (!S) return;
  const phone = kind.startsWith('phone'), W = phone ? 390 : 1920, H = phone ? (S.h || 844) : 1080, P = await page(phone, H);
  try {
    const url = 'http://localhost:8801/play/?mute' + (phone ? '&mobile' : '') + (S.q ? '&' + S.q : '');
    await send('Page.navigate', { url }, P.sid); await sleep(1500);
    await P.ev(`localStorage.setItem('lrplay:wip','1');localStorage.setItem('lrplay:seenv','9.99');localStorage.setItem('lrplay:discord','1');localStorage.setItem('lrplay:tour','1');localStorage.setItem('lrplay:howto','1');import('./js/notes.js').then(m => { const N = m.NOTES[0]; localStorage.setItem('lrplay:seenv', N.v + (N.popRev ? 'r' + N.popRev : '')); return 1; })`);
    if (S.ls) await P.ev(Object.entries(S.ls).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('') + '1');   // S.ls: extra saved settings before the real load
    await send('Page.navigate', { url }, P.sid);
    for (let t = 0; t < 60; t++) { if (await P.ev(`!!(window.__lr && document.querySelector('#mainMenu'))`).catch(() => 0)) break; await sleep(300); }
    await sleep(1200);
    if (S.setup) await P.ev(`(async () => { ${S.setup} })()`);
    await sleep(S.wait || 1500);
    const rects = await P.ev(`(${JSON.stringify(S.point || [])}).map(p => { const e = document.querySelectorAll(p.sel)[p.nth || 0]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })`);
    rects.forEach((r, i) => { if (!r) throw new Error(`${entry.key} ${kind}: nothing matches ${S.point[i].sel}`); });
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, P.sid);
    // the notes: a title band on top, then the screen with an orange ring and a label on each pointed-at element
    const pad = phone ? 5 : 8;   // the title band sizes itself to its text; the screen sits under it
    const marks = rects.map((r, i) => { const p = S.point[i], x0 = r[0] - pad, y0 = r[1] - pad, w = r[2] - r[0] + pad * 2, h = r[3] - r[1] + pad * 2, side = p.side || 'below';
      const lab = p.label ? `<b class="lab ${side}" style="${side === 'left' ? `right:${W - x0 + 12}px;top:${y0 + h / 2}px` : side === 'right' ? `left:${x0 + w + 12}px;top:${y0 + h / 2}px` : side === 'above' ? `left:${Math.max(8, x0)}px;top:${y0 - 10}px` : `left:${Math.max(8, x0)}px;top:${y0 + h + 10}px`}">${esc(p.label)}</b>` : '';
      return `<i class="ring" style="left:${x0}px;top:${y0}px;width:${w}px;height:${h}px"></i>${lab}`; }).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Space+Mono:wght@700&display=block" rel="stylesheet"><style>
      *{box-sizing:border-box;margin:0}body{width:${W}px;background:#16110e;font-family:'Space Grotesk',sans-serif}
      .top{padding:${phone ? '20px 18px 18px' : '30px 48px 28px'};border-top:${phone ? 5 : 8}px solid #ff5b1f}
      .k{font:700 ${phone ? 10 : 14}px 'Space Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:#ff8a52}
      h1{margin-top:${phone ? 6 : 8}px;font-size:${phone ? 22 : 40}px;line-height:1.1;color:#fbfaf7}
      p{margin-top:${phone ? 6 : 10}px;font-size:${phone ? 13 : 21}px;line-height:1.3;color:#d9cdbd;max-width:${phone ? 360 : 1500}px}
      .scr{position:relative;width:${W}px;height:${H}px;overflow:hidden}img{display:block;width:${W}px;height:${H}px}
      .ring{position:absolute;border:${phone ? 3 : 5}px solid #ff5b1f;border-radius:${phone ? 8 : 12}px;box-shadow:0 0 0 ${phone ? 2 : 3}px rgba(22,17,14,.85),0 0 24px rgba(255,91,31,.55)}
      .lab{position:absolute;white-space:nowrap;padding:${phone ? '4px 9px' : '7px 14px'};border-radius:${phone ? 6 : 8}px;background:#ff5b1f;color:#16110e;font:700 ${phone ? 13 : 20}px 'Space Grotesk',sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.6)}
      .lab.above{transform:translateY(-100%)}.lab.left,.lab.right{transform:translateY(-50%)}
    </style></head><body><div class="top"><div class="k">${esc(entry.kicker || 'New in Learn Retro Play')}</div><h1>${esc(entry.title)}</h1><p>${esc(entry.text)}</p></div><div class="scr"><img src="data:image/png;base64,${data}">${marks}</div></body></html>`;
    await send('Page.navigate', { url: 'about:blank' }, P.sid);
    await P.ev(`document.open(); document.write(${JSON.stringify(html)}); document.close(); document.fonts.ready.then(() => new Promise(r => setTimeout(r, 400)))`);
    const TH = await P.ev(`document.body.scrollHeight`); await P.size(TH);
    await sleep(300);
    const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 82, ...(phone ? {} : { clip: { x: 0, y: 0, width: W, height: TH, scale: 1280 / 1920 } }) }, P.sid);
    const out = path.join(process.env.FS_OUT ? path.resolve(process.env.FS_OUT) : path.join(PLAY, 'shots'), `${entry.key}-${kind}.webp`); fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log('ok', path.relative(PLAY, out), Math.round(fs.statSync(out).size / 1024) + ' KB');
  } finally { await P.close().catch(() => {}); }
}
for (const e of todo) for (const k of Object.keys(e).filter(k => k === 'web' || k.startsWith('phone'))) await shoot(e, k);
ws.close(); process.exit(0);
