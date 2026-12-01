// Tile art (Zack, 2026-11-25: "just the card art image high quality where you cant see the card frame"): the art-only crop of every card
// a menu tile shows (modes, formats, draft and sealed pools, draft themes, Random and Jank themes), downloaded once from YGOPRODeck's
// cropped art and saved as WebP in assets/art/; data/tile-art.js lists them and the theme art the game picks.
// Run after tools/sync.mjs and tools/build_pools.js:  node tools/build_tile_art.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { self: {} }; vm.createContext(ctx); for (const f of ['data/goat.js', 'data/edison.js']) vm.runInContext(fs.readFileSync(path.join(PLAY, f), 'utf8'), ctx);
const F = ctx.self.FORMATS, id = (f, n) => { const c = F[f].cards.find(x => x.n === n); if (!c) throw new Error('no card ' + n); return c.id; };
// fixed tiles: modes, formats, pools (game.js MODES and DPOOLS name these ids), Fully random
const fixed = [72989439, 46986414, 89631139, 70781052, 77585513, 73580471, 73915051, 44508094, 71413901, 63519819, 7391448, id('goat', 'Graceful Dice'), 27288416, 38723936];
// draft themes (game.js DTHEMES art)
const themes = { toon: id('goat', 'Toon Summoned Skull'), harpie: id('goat', 'Harpie Lady Sisters'), exodia: id('goat', 'Exodia the Forbidden One'), mage: 46986414,
  dragon: 89631139, warrior: id('goat', 'Gearfried the Iron Knight'), zombie: id('goat', 'Dragon Zombie'), insect: id('goat', 'Insect Queen'), machine: id('goat', 'Machine King'),
  fiend: 70781052, beast: id('goat', 'Mother Grizzly'), water: id('goat', 'The Legendary Fisherman'), god: id('goat', 'Slifer the Sky Dragon') };
// Random and Jank themes: the strongest monster of each Type and Attribute (the game shows the strongest one that has tile art)
const jank = new Set();
for (const f of ['goat', 'edison']) { const mons = F[f].cards.filter(c => !c.cl && !['spell', 'trap', 'fusion', 'synchro'].includes(c.k) && c.b !== 'F');
  const top3 = list => list.slice().sort((a, b) => (+b.atk || 0) - (+a.atk || 0)).slice(0, 3);
  // the top three of each, so every theme tile can show a different card
  for (const k of [...new Set(mons.map(c => c.r))]) for (const t of top3(mons.filter(c => c.r === k))) jank.add(t.id);
  for (const k of [...new Set(mons.map(c => c.a))]) for (const t of top3(mons.filter(c => c.a === k))) jank.add(t.id);
  for (const t of [...top3(mons.filter(c => c.k === 'normal')), ...top3(mons.filter(c => (+c.atk || 0) <= 1000))]) jank.add(t.id); }
const all = [...new Set([...fixed, ...Object.values(themes), ...jank])];
const dir = path.join(PLAY, 'assets/art'), tmp = path.join(PLAY, 'tools/cache/crop'); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
const ok = [];
for (const n of all) {
  const dst = path.join(dir, `${n}.webp`);
  if (!fs.existsSync(dst)) { const jpg = path.join(tmp, `${n}.jpg`);
    if (!fs.existsSync(jpg)) { const r = await fetch(`https://images.ygoprodeck.com/images/cards_cropped/${n}.jpg`); if (!r.ok) { console.warn('no crop for', n); continue; } fs.writeFileSync(jpg, Buffer.from(await r.arrayBuffer())); await new Promise(r => setTimeout(r, 120)); }
    execFileSync('cwebp', ['-quiet', '-q', '86', jpg, '-o', dst]); }
  // a 300 px copy for the pack page's small packs and boxes (lighter to decode on phones)
  const sm = path.join(dir, 's', `${n}.webp`); if (!fs.existsSync(sm)) { fs.mkdirSync(path.dirname(sm), { recursive: true }); execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', '300', '0', dst, '-o', sm]); }
  ok.push(n);
}
fs.writeFileSync(path.join(PLAY, 'data/tile-art.js'), `// written by tools/build_tile_art.mjs: card ids with an art-only crop in assets/art/, and each draft theme's art\nself.TILE_ART = ${JSON.stringify(ok)};\nself.THEME_ART = ${JSON.stringify(themes)};\n`);
console.log(`tile art: ${ok.length} crops in assets/art/`);
