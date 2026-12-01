// the engine: YGOPro, the game's engine since 1.84 (Zack, 2026-12-01: "we need everything on the new engine"); OLD=1 runs the old one
const OLDE = !!process.env.OLD; let YLIB = null, YMOD = null;
// Drafts random decks with the game's own draft code (js/game.js, ARENA DRAFT) and plays them computer vs computer through the duel host,
// to catch card mixes the prebuilt decks never put together. node play/tools/test_draft.js [duels per pool]
const vm = require('vm'), fs = require('fs'), path = require('path');
const PLAY = path.join(__dirname, '..'), N = +process.argv[2] || 3;
function host() {
  const out = []; const ctx = { console, Math, Date, setTimeout, location: { search: OLDE ? '?engine=old' : '' }, postMessage: m => out.push(m), performance };
  if (!OLDE) ctx.ygoBoot = async E => E.boot(YLIB, YMOD);
  ctx.self = ctx; ctx.importScripts = (...fs_) => { for (const f of fs_) vm.runInContext(fs.readFileSync(path.join(PLAY, 'js', f.replace(/\?.*$/, '')), 'utf8'), ctx, { filename: f }); };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(PLAY, 'js/worker.js'), 'utf8'), ctx, { filename: 'worker.js' });
  return { send: m => ctx.onmessage({ data: m }), out, ctx };
}
(async () => {
if (!OLDE) { YMOD = await import(path.join(PLAY, 'engine-ygo/ocgcore/dist/index.js')); YLIB = await YMOD.default({ sync: true }); }
const h = host(); h.send({ type: 'init' }); for (let w = 0; w < 300 && !h.out.length; w++) await new Promise(r => setTimeout(r, 20)); const READY = h.out.shift().formats;
// the draft code, cut out of game.js and run with the few helpers it uses
const src = fs.readFileSync(path.join(PLAY, 'js/game.js'), 'utf8'); const a = src.indexOf('const RAR = '), b = src.indexOf('let dSel = null');
global.self = global; require(path.join(PLAY, 'data/goat.js')); require(path.join(PLAY, 'data/edison.js')); require(path.join(PLAY, 'data/draft-pools.js'));
const FM = global.FORMATS, CARD = {}; for (const f of ['goat', 'edison']) CARD[f] = new Map(FM[f].cards.map(c => [String(c.id), c]));
const sc = {}; const helpers = { FM, rec: (f, id) => CARD[f].get(String(id)) || null, playable: (f, id) => (sc[f] = sc[f] || new Set(READY[f].scripted)).has(String(id)),
  LIMIT: r => r && r.b === 'F' ? 0 : r && r.b === 'L' ? 1 : r && r.b === 'S' ? 2 : 3, isExtraK: r => r && (r.k === 'fusion' || r.k === 'synchro'), TILE_ART: new Set(), localStorage: { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = v; }, removeItem(k) { delete this.m[k]; } } };
let DP = null; helpers.limitIn = (pool, r) => { const P = pool && DP ? DP[pool] : null; if (r && r.cl && !(P && P.classic)) return 0; const l = helpers.LIMIT(r); return l === 0 && P && P.forbiddenAs != null ? P.forbiddenAs : l; };
const D = new Function(...Object.keys(helpers), src.slice(a, b) + '; return { DPOOLS, startDraft, draftNext, DR, saveDR, draftTiers, isMon, themesFor };')(...Object.values(helpers));
DP = D.DPOOLS;
// the random and jank code too
const ra = src.indexOf('let RND = '), rb = src.indexOf('function renderRandom');
const RN = new Function(...Object.keys(helpers), 'isMon', 'DPOOLS', 'show', 'renderRandom', src.slice(ra, rb) + '; return { rndThemes, buildRandom, jankPool };')(...Object.values(helpers), D.isMon, D.DPOOLS, () => {}, () => {});
(async () => {
  const st = { done: 0, err: 0, stuck: 0 };
  const jobs = [];
  for (const pk of Object.keys(D.DPOOLS)) if (!D.DPOOLS[pk].hidden) jobs.push(pk);
  // classic pools: one themed draft per theme, checked for size and limits (themes: 2 of the 3 offers on theme)
  for (const pk of Object.keys(D.DPOOLS).filter(k => D.DPOOLS[k].classic)) for (const t of D.themesFor(pk)) { let x = D.startDraft(pk, t.k); while (x.offer && x.offer.ids.length) { x[x.offer.part].push(x.offer.ids[0]); if (x.offer.tier === 'UR') x.ur++; x.offer = D.draftNext(x); } const on = x.main.filter(id => t.test(helpers.rec('goat', id))).length; console.log(`  theme ${pk}/${t.k}: ${x.main.length}+${x.extra.length}, ${on} on theme`); if (x.main.length !== 40) st.err++; }
  // jank drafts: every theme fills 40 Main and 8 Extra
  for (const f of ['goat', 'edison']) for (const t of RN.rndThemes(f)) { const pk = RN.jankPool(f, t); let x = D.startDraft(pk); while (x.offer && x.offer.ids.length) { x[x.offer.part].push(x.offer.ids[Math.floor(Math.random() * 3)]); if (x.offer.tier === 'UR') x.ur++; x.offer = D.draftNext(x); } const ok = x.main.length === 40 && x.extra.length === 8; console.log(`  jank draft ${f}/${t.name}: ${x.main.length}+${x.extra.length}${ok ? '' : '  SHORT'}`); if (!ok) st.err++; }
  for (const f of ['goat', 'edison']) { const th = RN.rndThemes(f); console.log(f, 'themes', th.map(t => t.name).join(', ')); jobs.push({ f, th }); }
  for (const pk of jobs) {
    const f = typeof pk === 'string' ? D.DPOOLS[pk].fmt : pk.f; if (typeof pk === 'string') { const T = D.draftTiers(pk); console.log(pk, 'main', Object.values(T.main).map(x => x.length).join('/'), 'extra', Object.values(T.extra).map(x => x.length).join('/')); }
    for (let i = 0; i < N; i++) {
      const draft = () => { if (typeof pk !== 'string') { const t = Math.random() < 0.25 ? null : pk.th[Math.floor(Math.random() * pk.th.length)]; const d = RN.buildRandom(f, t); console.log('  ', f, t ? t.name : 'random', d.main.length, d.extra.length); return d; } let x = D.startDraft(pk); while (x.offer && x.offer.ids.length) { const id = x.offer.ids[Math.floor(Math.random() * 3)]; x[x.offer.part].push(id); if (x.offer.tier === 'UR') x.ur++; x.offer = D.draftNext(x); } return x; };
      const p = draft(), q = draft(); if (p.main.length !== 40 || p.extra.length !== 8) { console.log('BAD SIZE', p.main.length, p.extra.length); st.err++; }
      const cnt = new Map(); for (const id of [...p.main, ...p.extra]) cnt.set(id, (cnt.get(id) || 0) + 1); for (const [id, k] of cnt) if (k > helpers.limitIn(typeof pk === 'string' ? pk : null, helpers.rec(f, id))) { console.log('OVER LIMIT', id, k); st.err++; }
      h.out.length = 0; h.send({ type: 'start', format: f, you: { name: 'A', main: p.main, extra: p.extra }, cpu: { name: 'B', main: q.main, extra: q.extra }, level: 'easy', seed: 500 + i, first: i % 2 });
      let guard = 0, over = null;
      for (;;) {
        const ms = h.out.splice(0).filter(m => m.type === 'update' || m.type === 'error'); for (const m of ms) { if (m.type === 'error') { console.log('ERROR', pk, m.message, (m.stack || '').split('\n').slice(0, 3).join(' | ')); st.err++; over = 1; break; } if (m.over) over = m.over; }
        if (over) break; const last = ms[ms.length - 1]; if (!last || !last.prompt || guard++ > 3000) { st.stuck++; console.log('stuck', pk); break; }
        h.send({ type: 'hint' }); const hint = h.out.filter(m => m.type === 'hint' || m.type === 'error').pop(); for (let j = h.out.length - 1; j >= 0; j--) if (h.out[j].type === 'hint') h.out.splice(j, 1);
        if (!hint || hint.type !== 'hint') { console.log('hint failed', pk); st.err++; break; } h.send({ type: 'act', keys: hint.keys });
      }
      if (over && over !== 1) st.done++; h.out.length = 0;
    }
  }
  console.log(JSON.stringify(st)); process.exit(0);
})();
})();
