// Card data and art for the classic (Duelist Kingdom and Battle City) cards the Goat site doesn't list (Zack, 2026-11-25).
// Reads the two pool lists (tools/cache/ygopd_cubes.json), looks each card up on YGOPRODeck (cached in tools/cache/classic_api.json),
// and writes play/data/classic-cards.js (self.CLASSIC_CARDS, the same record shape as goat/data/cards.js) and the art as
// 421x614 WebP in play/assets/classic-img/ (downloaded once). Tokens are left out: the cards that make them carry their stats.
// node play/tools/build_classic.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ROOT = path.resolve(PLAY, '..');
const load = (f, v) => { const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx); return ctx.window[v]; };
const G = load('goat/data/cards.js', 'GOAT_CARDS'), gIds = new Set(G.map(c => String(c.id))), gNames = new Set(G.map(c => c.n));
const cubes = JSON.parse(fs.readFileSync(path.join(PLAY, 'tools/cache/ygopd_cubes.json'), 'utf8'));
// plus cards a pool card needs that neither list has (Black Magic Ritual, for Magician of Black Chaos)
const EXTRA = ['76792184'];
const want = [...new Set([...cubes.dk, ...cubes.bc, ...EXTRA])].map(String);
const cacheF = path.join(PLAY, 'tools/cache/classic_api.json'), api = fs.existsSync(cacheF) ? JSON.parse(fs.readFileSync(cacheF, 'utf8')) : {};
const need = want.filter(id => !gIds.has(id) && !api[id]);
for (let i = 0; i < need.length; i += 40) {
  const j = await (await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?id=' + need.slice(i, i + 40).join(','))).json();
  for (const c of j.data || []) api[String(c.id)] = c; await new Promise(r => setTimeout(r, 300));
}
fs.writeFileSync(cacheF, JSON.stringify(api));
const out = [], imgDir = path.join(PLAY, 'assets/classic-img'); fs.mkdirSync(imgDir, { recursive: true });
const tmp = path.join(PLAY, 'tools/cache/img'); fs.mkdirSync(tmp, { recursive: true });
for (const id of want) {
  if (gIds.has(id)) continue; const c = api[id]; if (!c) { console.warn('no data', id); continue; }
  if (gNames.has(c.name) || /Token/.test(c.type)) continue;      // the Goat site has it under another print, or a token
  const mon = !/Spell|Trap/.test(c.type), ft = c.frameType;
  const r = { id: c.id, n: c.name, k: mon ? (ft === 'normal' ? 'normal' : ft === 'fusion' ? 'fusion' : ft === 'ritual' ? 'ritual' : 'effect') : (/Spell/.test(c.type) ? 'spell' : 'trap'), tx: c.desc };
  if (mon) Object.assign(r, { a: c.attribute, r: c.race, lv: c.level, atk: String(c.atk ?? 0), def: String(c.def ?? 0),
    ab: (/Toon/.test(c.type) ? 'Toon ' : /Flip/.test(c.type) ? 'Flip ' : '') + (ft === 'normal' ? 'Normal' : ft === 'fusion' ? (/Effect/.test(c.type) || c.desc.split('\n').length > 1 ? 'Fusion Effect' : 'Fusion') : ft === 'ritual' ? (/Effect/.test(c.type) ? 'Ritual Effect' : 'Ritual') : 'Effect') });
  else r.sub = c.race;
  out.push(r);
  const dst = path.join(imgDir, `${c.id}.webp`);
  if (!fs.existsSync(dst)) {
    const jpg = path.join(tmp, `${c.id}.jpg`);
    if (!fs.existsSync(jpg)) { const b = Buffer.from(await (await fetch(`https://images.ygoprodeck.com/images/cards/${c.id}.jpg`)).arrayBuffer()); fs.writeFileSync(jpg, b); await new Promise(r => setTimeout(r, 150)); }
    execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', '421', '614', jpg, '-o', dst]);
  }
}
fs.writeFileSync(path.join(PLAY, 'data/classic-cards.js'), `// written by play/tools/build_classic.mjs: classic cards the Goat site doesn't list (YGOPRODeck text)\nself.CLASSIC_CARDS = ${JSON.stringify(out)};\n`);
console.log(`classic cards: ${out.length}, art in ${imgDir}`);
