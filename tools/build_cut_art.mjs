// Art-only crops for the big summon cut-in (game-design, duel look update, 2026-12-03; play/mockups/duel-2b/BUILD_SPEC.md 3).
// Every monster that can get a cut-in (Extra Deck monsters and Level 5 and up, both formats) gets a 624 px art-only crop in assets/art/,
// from YGOPRODeck's cropped art, downloaded once and served from our own files. Cards that already have a tile crop are skipped.
// Writes data/cut-art.js (self.CUT_ART), kept apart from data/tile-art.js so the home screen's daily art pool doesn't change.
// Usage: node tools/build_cut_art.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { self: {} }; vm.createContext(ctx); for (const f of ['data/goat.js', 'data/edison.js', 'data/tile-art.js']) vm.runInContext(fs.readFileSync(path.join(PLAY, f), 'utf8'), ctx);
const F = ctx.self.FORMATS, tile = new Set(ctx.self.TILE_ART || []);
const want = new Set();
for (const f of Object.keys(F)) for (const c of F[f].cards) { if (['spell', 'trap'].includes(c.k)) continue; if (/fusion|synchro/i.test(c.k) || (c.lv || 0) >= 5) want.add(c.id); }
// deck posters (Zack, 2026-12-03: one art-only poster per deck) also get crops, whatever their Level
for (const f of ['build/raw/topdeck/edison-curated.json', 'build/raw/starters.json']) { try { const j = JSON.parse(fs.readFileSync(path.join(PLAY, '..', f), 'utf8'));
  for (const d of j.decks || []) if (d.poster) want.add(+d.poster); for (const v of Object.values(j.poster || {})) want.add(+v); } catch (e) {} }
// every monster in a prebuilt deck (duel-simulator, 2026-12-03): any of them can be a deck's face on the deck screen, which shows it large
for (const f of Object.keys(F)) { const byId = new Map(F[f].cards.map(c => [String(c.id), c]));
  for (const d of F[f].decks) for (const v of (d.versions || [d])) for (const id of [...(v.main || []), ...(v.extra || [])]) { const c = byId.get(String(id)); if (c && !['spell', 'trap'].includes(c.k)) want.add(+id); } }
const dir = path.join(PLAY, 'assets/art'), tmp = path.join(PLAY, 'tools/cache/crop'); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(tmp, { recursive: true });
const ok = []; let got = 0, miss = 0;
for (const n of want) {
  if (tile.has(n)) continue;
  const dst = path.join(dir, `${n}.webp`);
  if (!fs.existsSync(dst)) {
    const jpg = path.join(tmp, `${n}.jpg`);
    if (!fs.existsSync(jpg)) { const r = await fetch(`https://images.ygoprodeck.com/images/cards_cropped/${n}.jpg`); if (!r.ok) { miss++; continue; } fs.writeFileSync(jpg, Buffer.from(await r.arrayBuffer())); got++; await new Promise(r => setTimeout(r, 120)); }
    execFileSync('cwebp', ['-quiet', '-q', '82', jpg, '-o', dst]);
  }
  ok.push(n);
}
ok.sort((a, b) => a - b);
fs.writeFileSync(path.join(PLAY, 'data/cut-art.js'), `// written by tools/build_cut_art.mjs: card ids with an art-only crop in assets/art/ for the big summon cut-in (on top of TILE_ART)\nself.CUT_ART = ${JSON.stringify(ok)};\n`);
console.log(`cut-in art: ${ok.length} crops (${got} downloaded, ${miss} not found)`);
