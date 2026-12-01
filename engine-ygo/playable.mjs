// Which cards the YGOPro engine can play, per format, for the Deck Builder's pool (tools/sync.mjs reads playable.json).
// A card is playable when YGOPro has it (its data) and a script for it (ours in scripts/<fmt>/, or YGOPro's own, by id, alias or
// Goat-era version), or it is a Normal monster. Checked over each format's full site card list, not the game's current pool.
//   node play/engine-ygo/playable.mjs        writes play/engine-ygo/playable.json and prints the counts
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { load } from './test.mjs';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), ROOT = path.join(HERE, '../..');
const ctx = await load(), E = ctx.EdisonEngine;
const site = (files, key) => { const c = { window: {} }; c.self = c.window; vm.createContext(c); for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), c); return c.window[key] || c[key]; };
// Goat also covers the classic cards the game adds for its Duelist Kingdom and Battle City pools (play/data/classic-cards.js; 2026-12-01:
// the first list missed these 107)
const SRC = { edison: site(['data/cards.js'], 'EDISON_CARDS'), goat: [...site(['goat/data/cards.js'], 'GOAT_CARDS'), ...site(['play/data/classic-cards.js'], 'CLASSIC_CARDS')] };
const out = {}, miss = {};
for (const [fmt, cards] of Object.entries(SRC)) {
  E.init(cards, { format: fmt }); out[fmt] = []; miss[fmt] = [];
  for (const c of cards) (E.scripted(c.n) ? out[fmt] : miss[fmt]).push(fmt === 'goat' || fmt === 'edison' ? c.id : c.id);
  console.log(`${fmt}: ${out[fmt].length} playable of ${cards.length} (${miss[fmt].length} without a YGOPro script)`);
}
fs.writeFileSync(path.join(HERE, 'playable.json'), JSON.stringify({ made: new Date().toISOString().slice(0, 10), ...out }));
if (process.env.SHOW_MISSING) for (const f in miss) console.log(f, miss[f].slice(0, 40).map(id => (SRC[f].find(c => c.id === id) || {}).n).join(', '));
