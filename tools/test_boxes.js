// the engine: YGOPro, the game's engine since 1.84 (Zack, 2026-12-01: "we need everything on the new engine"); OLD=1 runs the old one
const OLDE = !!process.env.OLD; let YLIB = null, YMOD = null;
// Box balance by real duels (Zack, 2026-11-25: "did you simulate duels with these pulls? would want the games to be relatively balanced").
// For each pool, opens boxes with the game's own sealed code (js/game.js), auto-builds a deck from each, and duels every box's decks against
// Booster box decks, computer against computer at the same level on both sides, seats swapped every game.
// node tools/test_boxes.js [duels per matchup] [pools, comma list] [level]
const vm = require('vm'), fs = require('fs'), path = require('path');
const PLAY = path.join(__dirname, '..'), N = +process.argv[2] || 10, POOLS = (process.argv[3] || 'goat,bc,edison').split(','), LEVEL = process.argv[4] || 'advanced';
function host() {
  const out = []; const ctx = { console, Math, Date, setTimeout: () => 0, location: { search: OLDE ? '?engine=old' : '' }, postMessage: m => out.push(m), performance };
  if (!OLDE) ctx.ygoBoot = async E => E.boot(YLIB, YMOD);
  ctx.self = ctx; ctx.importScripts = (...fs_) => { for (const f of fs_) vm.runInContext(fs.readFileSync(path.join(PLAY, 'js', f.replace(/\?.*$/, '')), 'utf8'), ctx, { filename: f }); };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(PLAY, 'js/worker.js'), 'utf8'), ctx, { filename: 'worker.js' });
  return { send: m => ctx.onmessage({ data: m }), out, ctx };
}
(async () => {
if (!OLDE) { YMOD = await import(path.join(PLAY, 'engine-ygo/ocgcore/dist/index.js')); YLIB = await YMOD.default({ sync: true }); }
const h = host(); h.send({ type: 'init' }); for (let w = 0; w < 300 && !h.out.length; w++) await new Promise(r => setTimeout(r, 20)); const READY = h.out.shift().formats;
const src = fs.readFileSync(path.join(PLAY, 'js/game.js'), 'utf8');
global.self = global; for (const f of ['goat', 'edison', 'draft-pools', 'tile-art', 'box-mix']) require(path.join(PLAY, `data/${f}.js`));
const FM = global.FORMATS, CARD = {}; for (const f of ['goat', 'edison']) CARD[f] = new Map(FM[f].cards.map(c => [String(c.id), c]));
const sc = {}; const store = {}; const helpers = { FM, rec: (f, id) => CARD[f].get(String(id)) || null, playable: (f, id) => (sc[f] = sc[f] || new Set(READY[f].scripted)).has(String(id)),
  LIMIT: r => r && r.b === 'F' ? 0 : r && r.b === 'L' ? 1 : r && r.b === 'S' ? 2 : 3, isExtraK: r => r && (r.k === 'fusion' || r.k === 'synchro'), TILE_ART: new Set(Object.values(self.TILE_ART || []).map(Number)),
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
  newDeck: f => ({ id: 't', fmt: f, name: 'Box deck', main: [], extra: [] }) };
let DP = null; helpers.limitIn = (pool, r) => { const P = pool && DP ? DP[pool] : null; if (r && r.cl && !(P && P.classic)) return 0; const l = helpers.LIMIT(r); return l === 0 && P && P.forbiddenAs != null ? P.forbiddenAs : l; };
const cut = (from, to) => src.slice(src.indexOf(from), src.indexOf(to));
const D = new Function(...Object.keys(helpers), cut('const RAR = ', 'let dSel = null') + '; return { DPOOLS, draftTiers, isMon, themesFor, RAR, DTHEMES };')(...Object.values(helpers)); DP = D.DPOOLS;
const RN = new Function(...Object.keys(helpers), 'isMon', cut('let RND = ', 'function renderRandom') + '; return { RND_TYPE };')(...Object.values(helpers), D.isMon);
const SE = new Function(...Object.keys(helpers), 'DPOOLS', 'draftTiers', 'isMon', 'themesFor', 'RAR', 'DTHEMES', 'RND_TYPE', cut('const SEALED_PACKS', 'function sealedBar') + '; return { boxTypes, startSealed, sealedAuto, packTypes };')
  (...Object.values(helpers), D.DPOOLS, D.draftTiers, D.isMon, D.themesFor, D.RAR, D.DTHEMES, RN.RND_TYPE);
function boxDeck(pk, kind) { const x = SE.startSealed(pk, kind); SE.sealedAuto(x); return { main: x.deck.main.map(Number), extra: x.deck.extra.map(Number), pulled: x.packs.reduce((a, p) => a + p.length, 0) }; }
function duel(f, A, B, seed, first) {   // A sits in seat 0 (played by the Tournament-level hint, at LEVEL when LEVEL is set), B is the computer at LEVEL
  h.out.length = 0; h.send({ type: 'start', format: f, you: { name: 'A', main: A.main, extra: A.extra }, cpu: { name: 'B', main: B.main, extra: B.extra }, level: LEVEL, seed, first });
  let guard = 0;
  for (;;) {
    const ms = h.out.splice(0).filter(m => m.type === 'update' || m.type === 'error');
    for (const m of ms) { if (m.type === 'error') return { err: m.message }; if (m.over) return { winner: m.over.winner, why: m.over.why }; }
    const last = ms[ms.length - 1]; if (!last || !last.prompt || guard++ > 3000) return { stuck: true };
    h.send({ type: 'hint' }); const hint = h.out.filter(m => m.type === 'hint').pop(); for (let j = h.out.length - 1; j >= 0; j--) if (h.out[j].type === 'hint') h.out.splice(j, 1);
    if (!hint) return { err: 'no hint' }; h.send({ type: 'act', keys: hint.keys });
  }
}
const t0 = Date.now(), res = {};
for (const pk of POOLS) {
  const f = D.DPOOLS[pk].fmt, boxes = SE.boxTypes(pk), themed = boxes.filter(b => b.k.startsWith('tb:'));
  const list = [...boxes.filter(b => !b.k.startsWith('tb:') && b.k !== 'box'), ...themed.slice(0, 3)];
  res[pk] = {};
  for (const b of list) {
    let w = 0, l = 0, d = 0, bad = 0, turns = 0;
    for (let i = 0; i < N; i++) {
      const X = boxDeck(pk, b.k), Y = boxDeck(pk, 'box'), swap = i % 2;   // swap seats every game
      const r = duel(f, swap ? Y : X, swap ? X : Y, 900 + i, (i >> 1) % 2);
      if (r.err || r.stuck) { bad++; console.log('  problem', pk, b.name, r.err || 'stuck'); continue; }
      const xWon = swap ? r.winner === 1 : r.winner === 0; if (r.winner === -1) d++; else if (xWon) w++; else l++;
    }
    res[pk][b.name] = `${w}-${l}${d ? '-' + d : ''} vs Booster (${Math.round(100 * w / Math.max(1, w + l))}% wins)${bad ? `, ${bad} problems` : ''}`;
    console.log(pk, b.name, res[pk][b.name], `${Math.round((Date.now() - t0) / 1000)}s`);
  }
}
console.log(JSON.stringify(res, null, 1)); process.exit(0);
})();
