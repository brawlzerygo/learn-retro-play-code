// Period text vs modern text (edison-engine, 2026-12-02; Zack: "ok set it up with edison and goat engine").
// Cards without our own period script run on YGOPro's modern scripts, which follow today's wording. When a card's action words
// changed since the format's year (Tempest Magician: "discard" became "send ... to the GY", so Super Rejuvenation stopped counting
// it), the game plays the modern card. This compares, for every playable card of a format, the action words of the period text
// with the modern text the vendored script follows, and lists only the cards where they differ.
//   node play/engine-ygo/text-check.mjs [edison|goat] [--all]   (--all also lists cards already marked fine)
// Rerun after every vendor update (vendor.mjs): only new mismatches show. Writes text-check-<fmt>.json beside this file.
// Period text: Edison = its errata text, else the Edison-accurate text (ps), else the card text (tx, listed as "no period wording");
// Goat = the card text (tx). Shared cards: a card in both pools with a period script in only one format is listed until it is
// ported or noted in text-check-ok.json under "<fmt>".shared. Modern text: the BabelCDB card database the scripts were written from.
// A flagged card gets one of: a period script in scripts/<fmt>/ (then it's skipped), or a line in text-check-ok.json saying why the
// modern script already plays it right. Where the change matters in play, add a guard test.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { DatabaseSync } from 'node:sqlite';
const H = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), PLAY = path.join(H, '..'), ROOT = path.join(PLAY, '..');
const FMT = process.argv[2] || 'edison', ALL = process.argv.includes('--all');
const ctx = {}; ctx.self = ctx; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(PLAY, `data/${FMT}.js`), 'utf8'), ctx);
const cards = new Map(ctx.FORMATS[FMT].cards.map(c => [+c.id, c]));
const errata = new Map();
if (FMT === 'edison') { const f = path.join(ROOT, 'data/errata.js'); if (fs.existsSync(f)) { vm.runInContext(fs.readFileSync(f, 'utf8'), ctx); for (const e of ctx.EDISON_ERRATA || []) if (e.id && e.text) errata.set(+e.id, e.text); } }
const pool = JSON.parse(fs.readFileSync(path.join(H, 'playable.json'), 'utf8'))[FMT] || [];
// modern text: the first database that has the card
const dbs = ['cards.cdb', 'cards-unofficial.cdb', 'goat-entries.cdb'].map(f => path.join(H, 'vendor/BabelCDB', f)).filter(fs.existsSync).map(f => new DatabaseSync(f, { readOnly: true }));
const modern = id => { for (const d of dbs) { const r = d.prepare('select desc from texts where id = ?').get(id); if (r && r.desc) return r.desc; } return null; };
const okFile = path.join(H, 'text-check-ok.json'), OK = fs.existsSync(okFile) ? JSON.parse(fs.readFileSync(okFile, 'utf8')) : {};
const ok = OK[FMT] || {};
// action words; older texts (and many in the card database) say "select" where PSCT says "target", and "remove from play" for "banish"
const WORDS = {
  discard: [/\bdiscard/],
  send: [/\bsend\b|\bsent\b|\bsends\b/],
  destroy: [/\bdestroy/],
  banish: [/\bbanish/, /\bremov(e|es|ed|ing)\b.{0,60}\bfrom play/],
  tribute: [/\btribut/],
  // "attack target" names the monster being attacked; "select" only targets when it picks a card on the field or in a Graveyard
  target: [/(?<!attack )\btarget(?!(ed|s)? (by|for) an attack)(?<!attack targeting)/, /\bselect\b[^.;:]{0,80}\b(on the field|you control|your opponent controls|either player controls|on (your|your opponent's|their|either player's) side|in (your|your opponent's|their|either player's) (graveyard|gy))/],
  optional: [/\byou can\b/],
};
// rule notes that only say what doesn't happen ("isn't sent to the GY") aren't actions
const words = (t, period) => { const s = t.toLowerCase().replace(/[“”"]/g, '"').replace(/(isn't|is not|aren't|are not|cannot be|can't be) (sent|destroyed|banished|tributed|targeted)\b[^.\n]*/g, '').replace(/declares an attack targeting|targeted for an attack|attack target/g, 'attacks'), out = new Set();
  for (const [k, res] of Object.entries(WORDS)) if (res.some(re => re.test(s))) out.add(k); return out; };
// what the vendored script does, per action word
const DOES = { discard: /REASON_DISCARD|DiscardHand|Cost\.(Self)?Discard|DiscardCost|DiscardDeck/, send: /SendtoGrave\(/, destroy: /Duel\.Destroy\(/, banish: /Duel\.Remove\(/,
  tribute: /Duel\.Release\(|ReleaseRitualMaterial|Ritual\.|CheckReleaseGroup|SelectReleaseGroup/, target: /EFFECT_FLAG_CARD_TARGET/ };
const res = { format: FMT, autoFine: 0, made: new Date().toISOString().slice(0, 10), pool: pool.length, periodScript: 0, noModern: [], noPeriod: [], flagged: [], fine: [] };
for (const id of pool) {
  const c = cards.get(+id); if (!c) continue;
  if (fs.existsSync(path.join(H, `scripts/${FMT}/c${id}.lua`))) { res.periodScript++; continue; }
  const m = modern(+id); if (!m) { res.noModern.push(c.n); continue; }
  const hasPs = c.ps && !/^No (Edison-Accurate|rulings)/i.test(c.ps.trim()), p = errata.get(+id) || (FMT === 'edison' ? (hasPs ? c.ps : c.tx) : c.tx) || '';
  if (FMT === 'edison' && !errata.has(+id) && !hasPs) res.noPeriod.push(c.n);
  // an effectless monster has nothing to compare
  if (!p.trim() || c.k === 'normal') continue;
  const a = words(p, true), b = words(m, false);
  const onlyPeriod = [...a].filter(k => !b.has(k)), onlyModern = [...b].filter(k => !a.has(k));
  // "you can" alone is wording style in pre-PSCT text; it only counts beside another change
  let real = [...onlyPeriod, ...onlyModern].filter(k => k !== 'optional');
  const sf = path.join(H, `vendor/CardScripts/official/c${id}.lua`), sc = fs.existsSync(sf) ? fs.readFileSync(sf, 'utf8') : '';
  // a discard the script doesn't make one (The Secret of the Bandit: the modern text still says "discards", the script sends it)
  if (sc && a.has('discard') && !DOES.discard.test(sc) && !real.includes('discard')) { real.push('discard'); onlyPeriod.push('discard'); }
  if (!real.length) continue;
  // the script decides: a word only the period text has is fine when the script already does it; a word only the modern text has
  // is fine when the script doesn't do it (so only real differences in play are left)
  if (sc) real = real.filter(k => !DOES[k] || (onlyPeriod.includes(k) ? !DOES[k].test(sc) : DOES[k].test(sc)));
  if (!real.length) { res.autoFine++; continue; }
  const row = { id: +id, n: c.n, period: onlyPeriod.filter(k => real.includes(k)), modern: onlyModern.filter(k => real.includes(k)) };
  if (ok[id]) { row.fine = ok[id]; res.fine.push(row); } else res.flagged.push(row);
}
const count = k => res.flagged.filter(r => r.period.includes(k) || r.modern.includes(k)).length;
res.byWord = Object.fromEntries(Object.keys(WORDS).map(k => [k, count(k)]));
// shared cards (Zack, 2026-12-02: "if it's the same card that had the same text in both 2005 and 2010, like it needs to apply to both"):
// cards in both formats' pools with a period script in only one; each needs that script ported or a note why not (EDISON_RULES.md, GOAT_RULES.md)
{ const other = FMT === 'goat' ? 'edison' : 'goat', P2 = JSON.parse(fs.readFileSync(path.join(H, 'playable.json'), 'utf8'))[other] || [], both = new Set(P2.map(Number));
  // Goat period scripts may sit under the Goat-era version's own id (5047xxxxx, the card's alias in goat-entries.cdb): count those too
  const ydc = {}; ydc.self = ydc; vm.createContext(ydc); vm.runInContext(fs.readFileSync(path.join(H, 'data.js'), 'utf8'), ydc);
  const goatVer = (ydc.YGO_DATA && ydc.YGO_DATA.goatVer) || {};
  // alternate-art ids run their original card's script (data.js D[id][0]), so a period script may sit under the original id
  const orig = id => { const d = ydc.YGO_DATA && ydc.YGO_DATA.D && ydc.YGO_DATA.D[id]; return d && d[0] && ydc.YGO_DATA.D[d[0]] ? d[0] : id; };
  const has = (f, id) => fs.existsSync(path.join(H, `scripts/${f}/c${id}.lua`)) || fs.existsSync(path.join(H, `scripts/${f}/c${orig(id)}.lua`)) || !!(f === 'goat' && goatVer[id] && fs.existsSync(path.join(H, `scripts/goat/c${goatVer[id]}.lua`)));
  // YGOPro's own Goat-era version (vendor/CardScripts/goat), which Goat plays: a separate list, since those were never checked for 2010
  const vendorGoat = id => !!(goatVer[id] && fs.existsSync(path.join(H, `vendor/CardScripts/goat/c${goatVer[id]}.lua`)));
  // a card kept different on purpose has a reason under "<fmt>".shared in text-check-ok.json (either format's file entry counts)
  const kept = id => (OK[FMT] && OK[FMT].shared && OK[FMT].shared[id]) || (OK[other] && OK[other].shared && OK[other].shared[id]);
  res.shared = { both: pool.filter(id => both.has(+id)).length, onlyHere: [], onlyThere: [], kept: [], goatEra: [] };
  // a Goat-era version Goat plays (ours or YGOPro's) counts as Goat's period script when matching the two formats
  const hasP = (f, id) => has(f, id) || (f === 'goat' && vendorGoat(id));
  for (const id of pool) { if (!both.has(+id)) continue; const a = hasP(FMT, id), b = hasP(other, id); if (a === b) continue;
    const c = cards.get(+id); const n = c ? c.n : String(id);
    if ((FMT === 'goat' ? a : b) && !has('goat', id) && vendorGoat(id) && !kept(id)) { res.shared.goatEra.push(n); continue; }   // YGOPro's Goat-era version only: its own list
    if (kept(id)) { res.shared.kept.push(n); continue; } (a ? res.shared.onlyHere : res.shared.onlyThere).push(n); }
}
fs.writeFileSync(path.join(H, `text-check-${FMT}.json`), JSON.stringify(res, null, 1));
console.log(`${FMT}: ${pool.length} playable, ${res.periodScript} with a period script, ${res.flagged.length} flagged, ${res.autoFine} settled by their script, ${res.fine.length} marked fine, ${res.noPeriod.length} with no period wording, ${res.noModern.length} not in the card database`);
console.log('flagged by word:', JSON.stringify(res.byWord));
{ const O = FMT === 'goat' ? 'Edison' : 'Goat', L = a => a.length ? ' (' + a.join(', ') + ')' : '';
  console.log(`shared with ${O}: ${res.shared.both} cards; open: a period script only in ${FMT} ${res.shared.onlyHere.length}${L(res.shared.onlyHere)}, only in ${O} ${res.shared.onlyThere.length}${L(res.shared.onlyThere)}`);
  console.log(`  kept different on purpose: ${res.shared.kept.length}${L(res.shared.kept)}`);
  console.log(`  Goat plays YGOPro's Goat-era version, Edison the modern one (not yet checked for 2010): ${res.shared.goatEra.length}`); }
for (const r of res.flagged) console.log(`  ${r.n} (${r.id}): period only ${r.period.join(', ') || '-'}; modern only ${r.modern.join(', ') || '-'}`);
if (ALL) for (const r of res.fine) console.log(`  fine: ${r.n}: ${r.fine}`);
