// Copies what the game needs from the Edison and Goat sites into play/, so play.learnretro.com stands alone:
//   engine/   the computer (js/ai.js). The rules come from engine-ygo/ since 1.84; the old engine and its card scripts were removed
//             after one release (game-engine, Zack approved, 2026-12-01; backup in notes/archive/old-engine-2026-12-01.tar.gz)
//   data/     edison.js and goat.js: only the cards in that format's decks, plus its decks
//   img/      the art for those cards (421x614 WebP, the same files the sites serve) and the card back
// Run after any engine, card script, deck or art change:  node play/tools/sync.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(PLAY, '..');                       // learn-edison/
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const load = files => { const ctx = { window: {} }; vm.createContext(ctx); for (const f of files) vm.runInContext(rd(f), ctx, { filename: f }); return ctx.window; };

for (const d of ['engine', 'data', 'img']) fs.mkdirSync(path.join(PLAY, d), { recursive: true });

// the computer
if (!process.env.NOAI) fs.copyFileSync(path.join(ROOT, 'js/ai.js'), path.join(PLAY, 'engine/ai.js'));   // NOAI=1: data only, leaves the computer as it is in play/

// tokens: the engine's ids and their official token art (the same art the sites show)
const TOKENS = { 'tok-sheep': [73915052, 73915053, 73915054, 73915055], 'tok-gorz': [44330099], 'tok-fluff': [15341822, 15341823] };

const arts = new Set();
function pack(fmt, cardsFile, decksFile, cardsVar, decksVar, imgDir, classicFile) {
  const w = load([cardsFile, decksFile]);
  const cards = w[cardsVar], decks = w[decksVar];
  // the classic cards (Duelist Kingdom and Battle City pools, play/tools/build_classic.mjs) the Goat site doesn't list: marked cl, so only the classic pools use them
  if (classicFile) { const ctx = { self: {} }; vm.createContext(ctx); vm.runInContext(rd(classicFile), ctx); const have = new Set(cards.map(c => c.n)); for (const c of ctx.self.CLASSIC_CARDS) if (!have.has(c.n)) cards.push({ ...c, cl: 1 }); }
  const byId = new Map(cards.map(c => [String(c.id), c]));
  const used = new Set();
  const out = decks.map(d => {
    const ids = f => (d[f] || []).map(x => String(x && x.id != null ? x.id : x)).filter(id => byId.has(id));
    const o = { name: d.name, tier: d.tier, main: ids('main'), extra: ids('extra'), side: ids('side') };
    // Goat: a deck that runs Metamorphosis keeps Thousand-Eyes Restrict in its Fusion Deck (the Goat site's deck notes say so;
    // the guide lists name no Fusion Deck), so Metamorphosis has its target
    if (fmt === 'goat' && !o.extra.length && o.main.some(id => byId.get(id).n === 'Metamorphosis')) { const ter = cards.find(c => c.n === 'Thousand-Eyes Restrict'); if (ter) { o.extra = [String(ter.id)]; o.extraNote = 'Thousand-Eyes Restrict added for Metamorphosis'; } }
    for (const f of ['main', 'extra', 'side']) o[f].forEach(id => used.add(id));
    for (const k of ['credit', 'url', 'player', 'event', 'place']) if (d[k]) o[k] = d[k];
    return o;
  });
  // Edison deck tiers (Zack, 2026-12-03, game-engine's DECK_TIERS_PLAN.md, game-design's spec play/mockups/deck-tiers/): the tournament decks
  // from TopDeck (Top 5, Competitive, Rogue, each with up to 3 versions and its meta stats), our 40 Starter lists with a line on how each
  // plays, and the old Casual lists. The site's 55 lists stay whole for the lessons and staples; the game no longer uses them as tiers.
  let decksOut = out;
  if (fmt === 'edison') {
    const rj = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'build/raw', f), 'utf8'));
    const cur = rj('topdeck/edison-curated.json'), st = rj('starters.json');
    const idsOf = a => (a || []).map(String).filter(id => byId.has(id));
    const tour = cur.decks.map(d => { const vs = d.versions.map(v => ({ ...(v.name ? { name: v.name } : {}), label: v.label, player: v.player, event: v.event, date: v.date, players: v.players || null, standing: v.standing, record: v.record, main: idsOf(v.main), extra: idsOf(v.extra), side: idsOf(v.side) }))
        .sort((x, y) => (x.standing || 99) - (y.standing || 99) || String(y.date).localeCompare(String(x.date)));   // the default is the best finish
      vs.forEach(v => ['main', 'extra', 'side'].forEach(f => v[f].forEach(id => used.add(id))));
      return { key: 'td:' + d.name, name: d.name, tier: d.tier, share: d.share, ...(d.first ? { first: 1 } : {}), decksInMeta: d.decksInMeta, winRate: d.winRate, topCut: d.topCut, ...(d.poster ? { poster: String(d.poster) } : {}), versions: vs, main: vs[0].main, extra: vs[0].extra, side: vs[0].side }; });
    const lines = Object.fromEntries((st.lines ? Object.entries(st.lines) : []).concat((st.keep || []).filter(x => x && typeof x === 'object').map(x => [x.name, x.line])));
    const keepNames = (st.keep || []).map(x => typeof x === 'string' ? x : x.name), posters = st.posters || st.poster || {};
    const byName = new Map(out.map(o => [o.name, o]));
    // edison-engine's beginner lists (starters.json `lists`: exactly 40 cards, Extra Deck, a line on how it plays); the site's 55 lists stay as they are
    const SL = st.lists || {};
    const starters = keepNames.filter(n => SL[n] || byName.has(n)).map(n => { const L = SL[n], o = byName.get(n) || { name: n };
      if (L) { const mm = idsOf(L.main), ex = idsOf(L.extra), sd = idsOf(L.side); [mm, ex, sd].forEach(a => a.forEach(id => used.add(id))); return { name: n, key: n, tier: 'Starter', main: mm, extra: ex, side: sd.length ? sd : (o.side || []), ...(L.line || lines[n] ? { line: L.line || lines[n] } : {}), ...(posters[n] ? { poster: String(posters[n]) } : {}) }; }
      return { ...o, key: n, tier: 'Starter', ...(lines[n] ? { line: lines[n] } : {}), ...(posters[n] ? { poster: String(posters[n]) } : {}) }; });
    const casual = out.filter(o => o.tier === 'Casual').map(o => ({ ...o, key: 'casual:' + o.name, tier: 'Casual' }));
    decksOut = [...tour, ...casual, ...starters];
    console.log(`edison tiers: ${tour.length} tournament decks (${tour.reduce((n, d) => n + d.versions.length, 0)} versions), ${starters.length} Starter, ${casual.length} Casual (source ${cur.source}, ${cur.fetched})`);
    globalThis.__tdMeta = { source: cur.source, fetched: cur.fetched, events: cur.events || null, decks: cur.decks.reduce((n, d) => n + (d.decksInMeta || 0), 0) };
  }
  // the deck builder's pool: every card the engine can play in this format (scripted, or a Normal monster), plus every deck card
  // every card YGOPro can play in this format (engine-ygo/playable.json, written by node play/engine-ygo/playable.mjs; game-engine, 2026-12-01)
  const PLAYABLE = JSON.parse(fs.readFileSync(path.join(PLAY, 'engine-ygo/playable.json'), 'utf8'));
  for (const id of PLAYABLE[fmt] || []) if (byId.has(String(id))) used.add(String(id));
  const keep = [...used].map(id => byId.get(id)).map(c => { const r = { ...c }; delete r.rb; delete r.ru; return r; });
  for (const c of keep) {
    const src = [path.join(ROOT, imgDir, `${c.id}.webp`), path.join(ROOT, 'img', `${c.id}.webp`), path.join(ROOT, 'goat/img', `${c.id}.webp`), path.join(PLAY, 'assets/classic-img', `${c.id}.webp`)].find(p => fs.existsSync(p));
    if (!src) { console.warn(`${fmt}: no art for ${c.n} (${c.id})`); continue; }
    const dst = path.join(PLAY, 'img', `${c.id}.webp`);
    if (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size) fs.copyFileSync(src, dst);
    arts.add(`${c.id}.webp`);
  }
  const js = `// written by tools/sync.mjs from the ${fmt} site's data (${keep.length} cards in ${decksOut.length} decks)\n` +
    `self.FORMATS = self.FORMATS || {};\nself.FORMATS[${JSON.stringify(fmt)}] = ${JSON.stringify({ cards: keep, decks: decksOut, ...(fmt === 'edison' && globalThis.__tdMeta ? { tdMeta: globalThis.__tdMeta } : {}) })};\n`;
  fs.writeFileSync(path.join(PLAY, 'data', `${fmt}.js`), js);
  console.log(`${fmt}: ${keep.length} cards, ${decksOut.length} decks, ${(js.length / 1024).toFixed(0)} KB`);
}
pack('edison', 'data/cards.js', 'data/decks.js', 'EDISON_CARDS', 'EDISON_DECKS', 'img');
pack('goat', 'goat/data/cards.js', 'goat/data/decks.js', 'GOAT_CARDS', 'GOAT_DECKS', 'goat/img', 'play/data/classic-cards.js');

for (const ids of Object.values(TOKENS)) for (const id of ids) {
  const src = [path.join(ROOT, 'img', `${id}.webp`), path.join(ROOT, 'goat/img', `${id}.webp`)].find(p => fs.existsSync(p));
  if (src) { fs.copyFileSync(src, path.join(PLAY, 'img', `${id}.webp`)); arts.add(`${id}.webp`); }
}
fs.copyFileSync(path.join(ROOT, 'img/back.webp'), path.join(PLAY, 'img/back.webp')); arts.add('back.webp');
fs.writeFileSync(path.join(PLAY, 'data/tokens.js'), `self.TOKEN_ART = ${JSON.stringify(TOKENS)};\n`);

// The website's daily monster backgrounds (hub/bg-monsters.js, Zack 2026-11-29: the game in the site's look): the same
// pools and the same three a day, turned into a list the game reads (js/bg-monsters.js); their art is kept in img/.
{
  let src = fs.readFileSync(path.join(ROOT, 'hub/bg-monsters.js'), 'utf8');
  const cut = src.indexOf('  var glow'); if (cut < 0) throw new Error('hub/bg-monsters.js changed shape: update tools/sync.mjs');
  src = src.slice(0, cut).replace(/var format = location\.pathname[^\n]*\n[^\n]*\n/, "var format = 'hub';\n")
    .replace("'/' + f + '/img/' + id + '.webp'", "'img/' + id + '.webp'")
    .replace(/  if \(typeof module[^\n]*\n/, '');
  if (!src.includes("var format = 'hub'") || !src.includes("'img/' + id")) throw new Error('hub/bg-monsters.js changed shape: update tools/sync.mjs');
  fs.writeFileSync(path.join(PLAY, 'js/bg-monsters.js'), '/* Generated by tools/sync.mjs from hub/bg-monsters.js: do not edit. */\n' + src + '  self.LR_BG_TODAY = today;\n})();\n');
  for (const m of src.matchAll(/^\s*(\d+), \/\//gm)) arts.add(`${m[1]}.webp`);
}
for (const f of fs.readdirSync(path.join(PLAY, 'img'))) if (!arts.has(f)) fs.rmSync(path.join(PLAY, 'img', f));
console.log(`img: ${arts.size} files`);
