// Copies what the game needs from the Edison and Goat sites into play/, so play.learnretro.com stands alone:
//   engine/   the shared rules engine, every card script file and the computer (copied as they are, never edited here)
//   data/     edison.js and goat.js: only the cards in that format's decks, plus its decks
//   img/      the art for those cards (421x614 WebP, the same files the sites serve) and the card back
// Run after any engine, card script, deck or art change:  node play/tools/sync.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(PLAY, '..');                       // learn-edison/
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const load = files => { const ctx = { window: {} }; vm.createContext(ctx); for (const f of files) vm.runInContext(rd(f), ctx, { filename: f }); return ctx.window; };

for (const d of ['engine', 'engine/cards', 'data', 'img']) fs.mkdirSync(path.join(PLAY, d), { recursive: true });

// engine, card scripts, computer
// SYNC_SKIP=full-09,full-10 leaves out card files still being written (2026-11-26: the full card pool is scripted in batches)
const SKIP = new Set((process.env.SYNC_SKIP || '').split(',').filter(Boolean).map(x => x.replace(/\.js$/, '') + '.js'));
const engineFiles = ['js/engine.js', 'js/ai.js', ...fs.readdirSync(path.join(ROOT, 'js/cards')).filter(f => f.endsWith('.js') && !SKIP.has(f)).sort().map(f => 'js/cards/' + f)];
for (const old of fs.readdirSync(path.join(PLAY, 'engine/cards'))) fs.rmSync(path.join(PLAY, 'engine/cards', old));
for (const f of engineFiles) fs.copyFileSync(path.join(ROOT, f), path.join(PLAY, 'engine', f.replace('js/', '')));
fs.writeFileSync(path.join(PLAY, 'engine/manifest.js'), `// written by tools/sync.mjs\nself.ENGINE_FILES = ${JSON.stringify(engineFiles.map(f => f.replace('js/', '')))};\n`);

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
  // the deck builder's pool: every card the engine can play in this format (scripted, or a Normal monster), plus every deck card
  const eng = load(engineFiles.filter(f => f !== 'js/ai.js')).EdisonEngine; eng.init(cards, { format: fmt });
  for (const c of cards) if (eng.scripted(c.n)) used.add(String(c.id));
  const keep = [...used].map(id => byId.get(id)).map(c => { const r = { ...c }; delete r.rb; delete r.ru; return r; });
  for (const c of keep) {
    const src = [path.join(ROOT, imgDir, `${c.id}.webp`), path.join(ROOT, 'img', `${c.id}.webp`), path.join(ROOT, 'goat/img', `${c.id}.webp`), path.join(PLAY, 'assets/classic-img', `${c.id}.webp`)].find(p => fs.existsSync(p));
    if (!src) { console.warn(`${fmt}: no art for ${c.n} (${c.id})`); continue; }
    const dst = path.join(PLAY, 'img', `${c.id}.webp`);
    if (!fs.existsSync(dst) || fs.statSync(dst).size !== fs.statSync(src).size) fs.copyFileSync(src, dst);
    arts.add(`${c.id}.webp`);
  }
  const js = `// written by tools/sync.mjs from the ${fmt} site's data (${keep.length} cards in ${out.length} decks)\n` +
    `self.FORMATS = self.FORMATS || {};\nself.FORMATS[${JSON.stringify(fmt)}] = ${JSON.stringify({ cards: keep, decks: out })};\n`;
  fs.writeFileSync(path.join(PLAY, 'data', `${fmt}.js`), js);
  console.log(`${fmt}: ${keep.length} cards, ${out.length} decks, ${(js.length / 1024).toFixed(0)} KB`);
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
