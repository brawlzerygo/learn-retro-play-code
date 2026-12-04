// The public Play roadmap (Zack, 2026-11-30): learnretro.com/roadmap and its preview artifact.
// node play/tools/build_roadmap.mjs  ->  play/roadmap/index.html (self-contained: data and logo inlined)
// The timeline is every What's new entry (js/notes.js) with its Bug fixes (js/bugfixes.js), so it never drifts from the game.
// Coming up and Planned live below. Planned item ids are vote keys in the report Worker (VOTE_ITEMS there): keep them stable, and
// add a new id to the Worker before it goes live. A planned item with several real choices is a group whose sub-items get the votes.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), play = path.join(here, '..');
// NOTES_DIR=<folder> reads the notes from elsewhere, e.g. the live build (play-site/js) when play/ holds an unreleased version
const ND = process.env.NOTES_DIR ? path.resolve(process.env.NOTES_DIR) : path.join(play, 'js');
const { NOTES } = await import(pathToFileURL(path.join(ND, 'notes.js')));
const { BUGFIXES } = await import(pathToFileURL(path.join(ND, 'bugfixes.js')));
const SOON = [
  { t: 'Smarter CPU', d: 'The CPU keeps learning from how players play, with smarter plays on every level.' },
  { t: 'Tournament mode', d: 'A 16-player bracket against CPU opponents. Win 4 in a row.' },
  { t: 'Music', d: 'Menu and duel tracks, with a volume setting.' },
];
// formats: the ones players asked for (Perfect Circle, HAT, Tengu Plant) plus Wind-Up, one of Format Library's popular formats;
// names and years from Format Library (formatlibrary.com/api/formats), Tengu written the way players ask for it
export const PLANNED = [
  { id: 'formats', icon: 'layers', t: 'More formats', d: 'Vote for the formats you want to play next.', tag: 'plan', unit: 'formats', items: [
    { id: 'fmt-perfect-circle', t: 'Perfect Circle', y: '2008' }, { id: 'fmt-hat', t: 'HAT', y: '2014' },
    { id: 'fmt-tengu-plant', t: 'Tengu Plant', y: '2011' }, { id: 'fmt-wind-up', t: 'Wind-Up', y: '2012' }] },
  { id: 'online', icon: 'globe', t: 'Online play', d: 'Duel other players, not only the CPU.', tag: 'plan', unit: 'parts', items: [
    { id: 'online-rooms', t: 'Duel rooms with a friend' }, { id: 'online-matchmaking', t: 'Matchmaking at your level' }] },
  { id: 'practice', icon: 'target', t: 'Practice mode', d: 'Set up any board, hand and Graveyard, or pick a scenario, then duel the CPU from there.', tag: 'plan' },
  { id: 'accounts', icon: 'cloud', t: 'Accounts and cloud saves', d: 'Sign in so your decks and stats follow you to every device.', tag: 'plan' },
  { id: 'boosters', icon: 'package', t: 'Classic boosters for Sealed', d: 'Real set lists for Sealed, with published pull rates.', tag: 'idea' },
  { id: 'summon-effects', icon: 'sparkles', t: 'Card effects on summon', d: 'Effects that rise off the cards when they hit the field.', tag: 'idea' },
  { id: 'save-export', icon: 'save', t: 'Save file export', d: 'Back up your decks and stats to a file.', tag: 'idea' },
].map((x, i) => ({ ...x, order: i, items: x.items && x.items.map((s, j) => ({ ...s, order: j })) }));
// starting counts from requests already logged in FEEDBACK.md, one per player who asked (Zack, 2026-11-30: "set the current votes on
// these formats to a preselect based on the requests weve already gotten"; online set to 5 by Zack). The report Worker adds these to
// real votes (SEED there must match); players who asked can still vote themselves.
export const SEED = { 'fmt-perfect-circle': 5, 'fmt-hat': 4, 'fmt-tengu-plant': 1, 'online-rooms': 5, 'practice': 1, 'summon-effects': 1 };
/* Feature requests (Zack, 2026-12-01: "when a feature is requested at least 3 times, it moves to the public roadmap page"): bug-fixes keeps
   every request in notes/sessions/bug-fixes/board/features.json (asks across Instagram, Facebook and the in-game forms). Any feature with
   3 or more asks that isn't done and has a roadmap entry ({ id: 'fr-...', icon, line }) joins the column, tagged with its ask count.
   Ids start fr- so the report Worker accepts their votes without a redeploy. Done features stay on the timeline only. */
const FEAT = path.join(play, '../notes/sessions/bug-fixes/board/features.json');
const ICONS_OK = new Set(['layers', 'globe', 'cloud', 'package', 'sparkles', 'save', 'target', 'swords', 'mouse-pointer-click', 'bulb']);
try { for (const f of (JSON.parse(fs.readFileSync(FEAT, 'utf8')).features || [])) {
  if (!f.roadmap || f.status === 'done' || (f.asks || []).length < 3 || !/^fr-[a-z0-9-]{2,40}$/.test(f.roadmap.id) || PLANNED.some(x => x.id === f.roadmap.id)) continue;
  PLANNED.push({ id: f.roadmap.id, icon: ICONS_OK.has(f.roadmap.icon) ? f.roadmap.icon : 'bulb', t: f.title, d: f.roadmap.line || f.title, tag: 'req', asks: f.asks.length, order: PLANNED.length });
} } catch (e) { console.warn('feature requests not read:', e.message); }
export const VOTE_IDS = PLANNED.flatMap(x => x.items ? x.items.map(s => s.id) : [x.id]);
// the two numbers, counted fresh on every build (Zack, 2026-11-30: "auto update those counters whenever we're fixing bugs and pushing
// updates"): every live publish of the game (commits in play-site/, the live repo) and every player report marked fixed in FEEDBACK.md
import { execFileSync } from 'node:child_process';
const updates = +execFileSync('git', ['-C', path.join(play, '../play-site'), 'rev-list', '--count', 'HEAD'], { env: { ...process.env, DEVELOPER_DIR: '/Library/Developer/CommandLineTools' } }).toString().trim();
const fixedReports = fs.readFileSync(path.join(play, 'FEEDBACK.md'), 'utf8').split('\n').filter(l => l.startsWith('| 20'))
  .filter(l => { const st = (l.split('|')[5] || ''); return /\blive\b|\bfixed\b/i.test(st) && !/not a bug/i.test(st); }).length;
// What's new lines with an annotated picture (shots/<version>/<name>-web|phone.webp, tools/feature-shot.mjs) get a See it key here too:
// the artifact carries the pictures inline (it can't load them from outside), the live page loads them from play.learnretro.com
const shotNotes = live => NOTES.map(n => ({ ...n, items: n.items.map(x => { if (typeof x === 'string' || !x.shot) return typeof x === 'string' ? x : x.t;
  const o = { t: x.t }; for (const k of ['web', 'phone']) { if (x.has && x.has !== k) continue; const f = path.join(play, 'shots', `${x.shot}-${k}.webp`);
    if (live) o[k] = `https://play.learnretro.com/shots/${x.shot}-${k}.webp`; else if (fs.existsSync(f)) o[k] = 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64'); }
  return o.web || o.phone ? o : x.t; }) }));
const base = { fixes: BUGFIXES, soon: SOON, planned: PLANNED, seed: SEED, stats: { updates, fixedReports } };
let data = { ...base, notes: shotNotes(false) };
const liveData = { ...base, notes: shotNotes(true) };
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(play, 'roadmap/logo.png')).toString('base64');
const tpl = fs.readFileSync(path.join(play, 'roadmap/template.html'), 'utf8');
// the shared hub header and footer (build/rewind/site-chrome.mjs, owned by the website session): the roadmap looks like the hub and the
// blog (Zack, 2026-11-30: "the main header needs to stay the same as hub though, same with the blog page")
const root = path.join(play, '..');
const { hubHeader, footer } = await import(pathToFileURL(path.join(root, 'build/rewind/site-chrome.mjs')));
const fill = (t, site, header, foot) => t.replace('__SITE__', site).replace('__HEADER__', header).replace('__FOOTER__', foot)
  .replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c'));
// the artifact preview can only load fonts from outside, so the site's look, script and logo are inlined and site links made absolute
const abs = h => h.replace(/(href|src)="\/(?!\/)/g, '$1="https://learnretro.com/').replace(/https:\/\/learnretro\.com\/img\/icon-t4-512\.png/g, logo);
const css = fs.readFileSync(path.join(root, 'build/rewind/rewind.css'), 'utf8').replace(/url\(\/img\/icon-t4-512\.png\)/g, `url(${logo})`).replace(/url\(\/(edison|goat)\//g, 'url(https://learnretro.com/$1/');
const js = fs.readFileSync(path.join(root, 'build/rewind/rewind.js'), 'utf8');
const artifact = fill(tpl, `<style>${css}</style>\n<script>${js}</script>`, abs(hubHeader()), abs(footer('hub')));
// the live page: a full document on learnretro.com with the site's own files
const split = tpl.indexOf('<svg width="0"');
const site = `<link rel="canonical" href="https://learnretro.com/roadmap/">
<link rel="icon" href="/img/icon-d4-32.png" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="/img/icon-d4-180.png">
<meta property="og:title" content="Learn Retro Play roadmap"><meta property="og:url" content="https://learnretro.com/roadmap/">
<link rel="stylesheet" href="/rewind.css?v=11">
<script src="/rewind.js?v=7"></script>
<script src="/consent.js" defer></script>`;
// the live page takes website's snippets unchanged (hub/tools/header.html and footer.html, written by site-chrome.mjs; the blog does the same)
const snip = f => fs.readFileSync(path.join(root, 'hub/tools', f), 'utf8').trim();
data = liveData;   // the live page links the pictures (play.learnretro.com/shots/), so it stays small; only the artifact inlines them
const live = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' + fill(tpl.slice(0, split), site, '', '') + '</head>\n<body>\n' + fill(tpl.slice(split), '', snip('header.html'), snip('footer.html')) + '\n</body>\n</html>\n';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(play, 'roadmap/index.html'), artifact);
  if (process.argv.includes('--live')) { fs.mkdirSync(path.join(root, 'hub/roadmap'), { recursive: true }); fs.writeFileSync(path.join(root, 'hub/roadmap/index.html'), live); console.log('hub/roadmap/index.html', live.length, 'bytes'); }
  console.log('roadmap/index.html', artifact.length, 'bytes;', VOTE_IDS.length, 'vote items;', updates, 'updates,', fixedReports, 'reported bugs fixed');
}
