// Builds what the YGOPro stand-in engine loads (2026-11-30, Zack approved the move to YGOPro; plan:
// notes/sessions/game-engine/YGOPRO_PLAN.md). Run after a card, deck or script change:  node play/engine-ygo/build.mjs
//   data.js           every card's YGOPro record (type, stats, archetypes) plus the effect labels of the cards we play
//   scripts-<fmt>.js  every Lua script a duel of that format can need: YGOPro's helpers, the script of each card in our pool
//                     (and the scripts those load), with our period versions (scripts/<fmt>/c<id>.lua) loaded in place of YGOPro's
// Sources: engine-ygo/vendor/BabelCDB and engine-ygo/vendor/CardScripts at the commits in VERSIONS.json.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), PLAY = path.join(HERE, '..');
const VENDOR = path.join(HERE, 'vendor'); // pinned by VERSIONS.json (node engine-ygo/vendor.mjs fetch)
const EDO = path.join(VENDOR, 'CardScripts');
if (!fs.existsSync(path.join(EDO, 'utility.lua'))) { console.error('engine-ygo/vendor is missing: run node engine-ygo/vendor.mjs fetch'); process.exit(1); }
const q = (db, sql) => JSON.parse(execFileSync('sqlite3', ['-json', path.join(VENDOR, 'BabelCDB', db), sql], { maxBuffer: 1 << 28 }).toString() || '[]');
const cols = 'd.id,d.alias,d.setcode,d.type,d.atk,d.def,d.level,d.race,d.attribute,t.name,' + Array.from({ length: 16 }, (_, i) => `t.str${i + 1}`).join(',');
const rows = [...q('cards.cdb', `select ${cols} from datas d join texts t on t.id=d.id`), ...q('goat-entries.cdb', `select ${cols} from datas d join texts t on t.id=d.id`)];

// our playable pools (the game's own data)
const ctx = {}; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
for (const f of ['edison', 'goat']) vm.runInContext(fs.readFileSync(path.join(PLAY, `data/${f}.js`), 'utf8'), ctx);
const pool = { edison: new Set(ctx.FORMATS.edison.cards.map(c => +c.id).filter(Boolean)), goat: new Set(ctx.FORMATS.goat.cards.map(c => +c.id).filter(Boolean)) };
// a pool id YGOPro doesn't have (an alternate art id like Barrel Dragon's 81480461) stands for YGOPro's card of the same name: that card's
// data and script are included too (the engine maps the id by name at run time, engine-ygo.js codeFor); 2026-12-01
{ const ids = new Set(rows.map(r => r.id)), byName = new Map(); for (const r of rows) if (r.id < 100000000 && (!byName.has(r.name) || r.id < byName.get(r.name))) byName.set(r.name, r.id);
  for (const f of ['edison', 'goat']) for (const c of ctx.FORMATS[f].cards) if (+c.id && !ids.has(+c.id) && byName.has(c.n)) pool[f].add(byName.get(c.n)); }
// Goat-era versions YGOPro ships (goat-entries: their own ids, alias = the card)
const goatVer = {}; for (const r of rows) if (r.id >= 504700000 && r.id < 504800000 && r.alias) goatVer[r.alias] = r.id;
// an alternate-art id in our Goat data (Mystic Tomato 83011278, Metalmorph 68540059) uses its original card's Goat version too
{ const al = {}; for (const r of rows) if (r.alias) al[r.id] = r.alias; for (const id of pool.goat) if (!goatVer[id] && al[id] && goatVer[al[id]]) goatVer[id] = goatVer[al[id]]; }

// data.js: [id, alias, setcode, type, atk, def, level, race, attribute] for every card (tokens and anything a script creates need theirs),
// names and effect labels only for the cards we play (and their Goat versions)
const used = new Set([...pool.edison, ...pool.goat, ...Object.values(goatVer)]);
const D = {}, S = {}, N = {};
for (const r of rows) {
  D[r.id] = [r.alias, String(r.setcode), r.type, r.atk, r.def, r.level, r.race, r.attribute];
  if (used.has(r.id) || used.has(r.alias) || (r.type & 0x4000)) { N[r.id] = r.name; const s = []; for (let i = 1; i <= 16; i++) s.push(r[`str${i}`] || ''); while (s.length && !s[s.length - 1]) s.pop(); if (s.length) S[r.id] = s; }
}
fs.writeFileSync(path.join(HERE, 'data.js'), `// written by engine-ygo/build.mjs from Project Ignis BabelCDB\nself.YGO_DATA = ${JSON.stringify({ D, S, N, goatVer })};\n`);

// scripts-<fmt>.js
const readEdo = n => { for (const d of ['.', 'official', 'goat', 'pre-errata', 'unofficial']) { const p = path.join(EDO, d, n); if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8'); } return null; };
for (const fmt of ['edison', 'goat']) {
  const out = {}, want = [];
  for (const f of fs.readdirSync(EDO)) if (f.endsWith('.lua')) want.push(f);   // the helpers (utility.lua loads them by name)
  const aliasOf = {}; for (const r of rows) if (r.alias) aliasOf[r.id] = r.alias;   // alternate-art ids run their original card's script
  for (const id of pool[fmt]) { want.push(`c${id}.lua`); if (aliasOf[id]) want.push(`c${aliasOf[id]}.lua`); if (fmt === 'goat' && goatVer[id]) want.push(`c${goatVer[id]}.lua`); }
  const ours = path.join(HERE, 'scripts', fmt);
  const read = n => fs.existsSync(path.join(ours, n)) ? fs.readFileSync(path.join(ours, n), 'utf8') : readEdo(n);
  while (want.length) {
    const n = want.pop(); if (n in out) continue; const t = read(n); out[n] = t;
    if (t) for (const m of t.matchAll(/["'](c\d+\.lua|[a-z_]+\.lua)["']/g)) if (!(m[1] in out)) want.push(m[1]);   // scripts this one loads
    // a card whose script calls another card's functions (c12345.something) needs that card's script too
    // (only from card scripts: the shared helpers mention hundreds of cards they don't need loaded)
    if (t && /^c\d+\.lua$/.test(n)) for (const m of t.matchAll(/\bc(\d{4,10})\./g)) { const k = `c${m[1]}.lua`; if (!(k in out)) want.push(k); }
  }
  for (const k of Object.keys(out)) if (out[k] == null) delete out[k];
  fs.writeFileSync(path.join(HERE, `scripts-${fmt}.js`), `// written by engine-ygo/build.mjs: Project Ignis CardScripts (AGPL-3.0) and our period versions (engine-ygo/scripts/${fmt})\nself.YGO_SCRIPTS = self.YGO_SCRIPTS || {};\nself.YGO_SCRIPTS.${fmt} = ${JSON.stringify(out)};\n`);
  console.log(fmt, Object.keys(out).length, 'scripts,', (fs.statSync(path.join(HERE, `scripts-${fmt}.js`)).size / 1e6).toFixed(1), 'MB');
}
console.log('data', Object.keys(D).length, 'cards,', (fs.statSync(path.join(HERE, 'data.js')).size / 1e6).toFixed(1), 'MB');
