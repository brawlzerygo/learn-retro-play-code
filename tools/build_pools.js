// Builds data/draft-pools.js: the card ids of the Duelist Kingdom, Battle City and Synchro Era draft pools. Run after tools/sync.mjs.
// Duelist Kingdom and Battle City are our own curated lists (Zack, 2026-11-25: "wittle down to a selected pool that can all be fun in their
// own way", about the size of YGOPRODeck's 232 and 266):
//   - the cards of that arc (YGOPRODeck's arc lists, tools/cache/ygopd_cubes.json), minus weak vanilla monsters: a Normal monster stays
//     with 1200 ATK or more, or when it is a pool Fusion's or Ritual's material, or an Exodia piece
//   - plus that era's staples: cards first released by the end of 2002 (Duelist Kingdom) or 2003 (Battle City) that 2 or more Goat decks run
//   - minus the one-off cards whose odd interactions the engine only gets close to (OUT, Zack: "weird one offs... like ancient lamp we can just keep out")
//   - then every card that needs a partner gets it (GROUPS), every Fusion brings its named materials (or is dropped when one isn't playable), and Polymerization joins any pool with Fusions
// Synchro Era: Edison cards first released in 2008 or later. Era = a card's first TCG release (YGOPRODeck set dates, cached in tools/cache/).
// node tools/build_pools.js
const fs = require('fs'), path = require('path'); const PLAY = path.join(__dirname, '..');
global.self = global; require(PLAY + '/data/goat.js'); require(PLAY + '/data/edison.js');
const J = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', f), 'utf8'));
const cubes = J('ygopd_cubes.json'), capi = J('classic_api.json'), info = J('cardinfo.json'), sets = J('cardsets.json');
const dt = {}; for (const s of sets) if (s.tcg_date && (!dt[s.set_name] || s.tcg_date < dt[s.set_name])) dt[s.set_name] = s.tcg_date;
const first = id => (info[id] || []).map(n => dt[n]).filter(Boolean).sort()[0] || null;
const G = FORMATS.goat.cards, byId = new Map(G.map(c => [c.id, c])), byName = new Map(G.map(c => [c.n, c]));
const OUT = new Set(['Ancient Lamp', 'Legion the Fiend Jester', 'Makyura the Destructor', 'Parasite Paracide', 'Amplifier', 'Infinite Cards', 'Curse of Fiend',
  'Mesmeric Control', 'Insect Barrier', 'Jam Breeding Machine', 'Ring of Magnetism', 'Eye of Illusion', 'Exchange', 'Dark Sanctuary', 'Time Machine', 'Rope of Life',
  'Shadow of Eyes', 'Dark Spirit of the Silent', 'Jam Defender', 'Magical Arm Shield', 'Shift', 'Roulette Spider', 'Graverobber', 'Collected Power',
  'Mystical Refpanel', 'Temple of the Kings', 'The Eye of Truth', 'Embodiment of Apophis']);
const GROUPS = [
  ['Exodia the Forbidden One', 'Left Arm of the Forbidden One', 'Right Arm of the Forbidden One', 'Left Leg of the Forbidden One', 'Right Leg of the Forbidden One'],
  ['Destiny Board', 'Spirit Message "I"', 'Spirit Message "N"', 'Spirit Message "A"', 'Spirit Message "L"'],
  ['Gate Guardian', 'Kazejin', 'Sanga of the Thunder', 'Suijin'],
  ['Valkyrion the Magna Warrior', 'Alpha The Magnet Warrior', 'Beta The Magnet Warrior', 'Gamma The Magnet Warrior'],
  ['Black Luster Soldier', 'Black Luster Ritual'], ['The Masked Beast', 'Curse of the Masked Beast'], ['Fortress Whale', "Fortress Whale's Oath"],
  ['Zera the Mant', 'Zera Ritual'], ['Magician of Black Chaos', 'Black Magic Ritual'], ['Cocoon of Evolution', 'Larvae Moth', 'Petit Moth'],
];
const seen = new Map(); for (const d of FORMATS.goat.decks) for (const id of new Set([...d.main, ...d.extra].map(Number))) seen.set(id, (seen.get(id) || 0) + 1);
const cube = list => list.map(id => byId.get(id) || byName.get((capi[id] || {}).name)).filter(Boolean);
function curate(list, end) {
  const base = cube(list).filter(c => !OUT.has(c.n));
  const big = base.filter(c => c.k === 'fusion' || c.k === 'ritual'), mat = c => big.some(f => (f.tx || '').includes('"' + c.n + '"'));
  const m = new Map();
  for (const c of base) if (c.k !== 'normal' || (+c.atk || 0) >= 1200 || mat(c) || /Forbidden One/.test(c.n)) m.set(c.n, c);
  for (const c of G) if ((seen.get(c.id) || 0) >= 2 && first(c.id) && first(c.id) <= end && !OUT.has(c.n)) m.set(c.n, c);
  for (const grp of GROUPS) if (grp.some(n => m.has(n))) for (const n of grp) { const c = byName.get(n); if (c) m.set(n, c); }
  if ([...m.values()].some(c => /Toon/.test(c.n) && c.n !== 'Toon World')) { const tw = byName.get('Toon World'); if (tw) m.set(tw.n, tw); }
  // a Fusion needs its named materials (or a generic recipe) in the pool
  for (const c of [...m.values()]) if (c.k === 'fusion') { const names = [...(c.tx || '').split('\n')[0].matchAll(/"([^"]+)"/g)].map(x => x[1]); if (names.some(n => !byName.has(n))) m.delete(c.n); else for (const n of names) m.set(n, byName.get(n)); }
  if ([...m.values()].some(c => c.k === 'fusion')) { const p = byName.get('Polymerization'); if (p) m.set(p.n, p); }
  return [...m.values()].map(c => c.id);
}
const P = {
  dk: curate(cubes.dk, '2002-12-31'),
  bc: curate(cubes.bc, '2003-12-31'),
  synchro: FORMATS.edison.cards.filter(c => { const d = first(c.id); return d && d >= '2008-01-01'; }).map(c => c.id),
};
fs.writeFileSync(PLAY + '/data/draft-pools.js', '// built by tools/build_pools.js: card ids in each curated or era draft pool\nself.DRAFT_POOLS = ' + JSON.stringify(P) + ';\n');
for (const k in P) { const cs = P[k].map(id => byId.get(id) || FORMATS.edison.cards.find(c => c.id === id)); const t = {}; for (const c of cs) { const x = ['spell', 'trap', 'normal', 'fusion', 'ritual'].includes(c.k) ? c.k : 'effect'; t[x] = (t[x] || 0) + 1; } console.log(k, P[k].length, JSON.stringify(t)); }
