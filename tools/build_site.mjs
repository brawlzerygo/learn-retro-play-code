// Builds the publishable game for GitHub Pages (2026-11-24, Zack: "get a workable preview on a preview site and set up play.learnretro.com for launch").
//   node play/tools/build_site.mjs --preview   -> learn-edison/play-preview/  (repo learn-retro-play-preview at https://preview-play.learnretro.com: noindex, robots blocked, a Preview badge, password)
//   node play/tools/build_site.mjs --live      -> learn-edison/play-site/     (repo learn-retro-play, play.learnretro.com)
// Only what the game loads is copied: no mock-ups, tools, notes or the parked music. The target keeps its .git folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv.includes('--live') ? 'live' : process.argv.includes('--preview') ? 'preview' : null;
if (!mode) { console.error('Use --preview or --live'); process.exit(1); }
const OUT = path.join(PLAY, '..', mode === 'live' ? 'play-site' : 'play-preview');

// what the game needs (index.html loads css/js; the worker loads engine/ and data/; the table loads the scene; sfx.js the sounds)
const COPY = ['index.html', 'css', 'js', 'engine', 'data', 'img', 'vendor', 'assets/logo-t4.png', 'assets/icon-d4-32.png', 'assets/icon-d4-180.png', 'assets/icon-d4-192.png', 'assets/icon-d4-512.png', 'assets/icon-d4-maskable-512.png', 'manifest.webmanifest', 'assets/scenes/shop.jpg', 'assets/scenes/shop-camera.json', 'assets/scenes/shop-m3.jpg', 'assets/scenes/shop-m-camera.json', 'assets/scenes/prev-rewind.jpg', 'assets/scenes/prev-rewind-m.jpg', 'assets/scenes/prev-rune.jpg', 'assets/scenes/prev-rune-m.jpg', 'assets/scenes/prev-dragon.jpg', 'assets/scenes/prev-dragon-m.jpg', 'assets/scenes/prev-caster.jpg', 'assets/scenes/prev-caster-m.jpg', 'assets/scenes/prev-fiend.jpg', 'assets/scenes/prev-fiend-m.jpg', 'assets/scenes/prev-light.jpg', 'assets/scenes/prev-light-m.jpg', 'assets/scenes/prev-dark.jpg', 'assets/scenes/prev-dark-m.jpg', 'assets/scenes/prev-rewind-s.jpg', 'assets/scenes/prev-rewind-m-s.jpg', 'assets/scenes/prev-rune-s.jpg', 'assets/scenes/prev-rune-m-s.jpg', 'assets/scenes/prev-dragon-s.jpg', 'assets/scenes/prev-dragon-m-s.jpg', 'assets/scenes/prev-caster-s.jpg', 'assets/scenes/prev-caster-m-s.jpg', 'assets/scenes/prev-fiend-s.jpg', 'assets/scenes/prev-fiend-m-s.jpg', 'assets/scenes/prev-light-s.jpg', 'assets/scenes/prev-light-m-s.jpg', 'assets/scenes/prev-dark-s.jpg', 'assets/scenes/prev-dark-m-s.jpg', 'assets/sfx', 'assets/art', 'assets/menu', 'shots',
  // the YGOPro engine (game-engine, 2026-11-30; used with ?engine=ygo): its runtime only, never vendor/ (138 MB of sources) or tests/
  // Firebase's Google sign-in page, served from our own address so iPhones keep the sign-in (game-design, 2026-12-03)
  '__',
  'engine-ygo/engine-ygo.js', 'engine-ygo/data.js', 'engine-ygo/scripts-edison.js', 'engine-ygo/scripts-goat.js', 'engine-ygo/ocgcore/dist', 'engine-ygo/ocgcore/lib', 'engine-ygo/ocgcore/LICENSE.md', 'engine-ygo/LICENSES.md', 'engine-ygo/VERSIONS.json'];

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f !== '.git') fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
for (const rel of COPY) {
  const src = path.join(PLAY, rel), dst = path.join(OUT, rel);
  if (!fs.existsSync(src)) { console.error('Missing', rel); process.exit(1); }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true, filter: s => !/\.DS_Store$|Icon\r?$/.test(s) });
}

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
if (mode === 'preview') {
  html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex,nofollow">')
    .replace('<title>Learn Retro Play</title>', '<title>Preview · Learn Retro Play</title>')
    .replace('</body>', '<div style="position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:9999;padding:2px 10px;opacity:.85;background:#ff6a1f;color:#140a04;font:800 13px/1.4 Verdana,sans-serif;letter-spacing:.12em;border-radius:3px;pointer-events:none">PREVIEW</div>\n</body>');
  fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  fs.writeFileSync(path.join(OUT, 'CNAME'), 'preview-play.learnretro.com\n');
  // no cookie banner on the preview: GA never loads there, and only Zack uses it (Zack, 2026-11-30: "we should just hide it on any preview builds")
  html = html.replace(/<!-- Google Analytics behind learnretro.com's cookie banner[^\n]*-->\n<script src="https:\/\/learnretro\.com\/consent\.js" defer><\/script>\n?/, '');   // its own address (Zack, 2026-11-30: "lets move the preview to preview-play.learnretro.com")
  // the preview password screen (Zack, 2026-11-29: "require a password on the preview site"): the same script and hash as
  // preview.learnretro.com (../build/preview-gate/gate.js), loaded first in <head>, preview only, never live. The game's preview
  // sits in a folder of brawlzerygo.github.io, so the script loads by a relative path and the logo is the game's own mark.
  const gate = fs.readFileSync(path.join(PLAY, '..', 'build', 'preview-gate', 'gate.js'), 'utf8').replace(/\/img\/icon-t\d-512\.png/, 'assets/logo-t4.png');
  fs.writeFileSync(path.join(OUT, 'preview-gate.js'), gate);
  html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<script src="preview-gate.js?v=1"></script>');
} else {
  html = html.replace('<meta name="description"', '<link rel="canonical" href="https://play.learnretro.com/">\n<meta name="description"');
  fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  fs.writeFileSync(path.join(OUT, 'CNAME'), 'play.learnretro.com\n');
}
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'README.md'), `# Learn Retro Play${mode === 'preview' ? ' (preview)' : ''}

Duel the computer in classic Yu-Gi-Oh! formats, Edison and Goat. A free game from [Learn Retro](https://learnretro.com).
${mode === 'preview' ? '\nThis is the preview: every change lands here before https://play.learnretro.com.\n' : ''}
The rules engine and card scripts are shared with the Learn Retro sites. three.js is MIT (vendor/three-LICENSE).

Yu-Gi-Oh! is a trademark of Shueisha and Konami. Card names, text and art are the property of Konami Digital Entertainment, used here for a free, non-commercial fan learning project. Learn Retro is not affiliated with Konami or 4K Media.
`);
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.name === '.git' ? 0 : e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`${mode}: ${OUT} (${(size(OUT) / 1e6).toFixed(1)} MB)`);
