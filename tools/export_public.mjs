// The public copy of the game's source (Zack, 2026-11-30: "yes prep the repo"). YGOPro's AGPL-3.0 license means the code running at
// play.learnretro.com must be public once the YGOPro engine is live. This writes ../play-public/: every file git tracks or would track in
// play/ (the .gitignore already keeps out planning notes, player reports, saved duels and rulings copies), minus the review mock-ups.
// It then checks the copy for player names and handles (taken from the local FEEDBACK.md), Zack's own name, and real keys from .env,
// and stops if any turns up. Published with: sh build/publish.sh --site play-public "what changed"
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.resolve(PLAY, '../play-public');
const SKIP = [/^mockups\//, /^clips\//, /(^|\/)Icon\r?$/, /\.DS_Store$/];
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: PLAY }).toString().split('\0').filter(f => f && !SKIP.some(r => r.test(f)) && fs.existsSync(path.join(PLAY, f)));
fs.mkdirSync(OUT, { recursive: true });
for (const e of fs.readdirSync(OUT)) if (e !== '.git') fs.rmSync(path.join(OUT, e), { recursive: true, force: true });
for (const f of files) { const d = path.join(OUT, f); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(PLAY, f), d); }
// what must never be public
const fb = fs.existsSync(path.join(PLAY, 'FEEDBACK.md')) ? fs.readFileSync(path.join(PLAY, 'FEEDBACK.md'), 'utf8') : '';
const who = fb.split('\n').filter(l => /^\|\s*20\d\d-/.test(l)).map(l => l.split('|')[2] || '').flatMap(w => w.split(/[,/]/)).map(w => w.replace(/\(.*$/, '').replace(/^@/, '').trim()).filter(w => w.length >= 4 && !/[()]/.test(w) && !/^(zack|cloudflare|report|unknown|game|anonymous)/i.test(w));
const env = fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => l.slice(l.indexOf('=') + 1).trim()).filter(v => v.length >= 12);
const FIXED = new Set(['zack balzer', 'zackbalzer', 'balzerzack', 'zacks-macbook', 'imnerd']);
const GENERIC = /^(a player|players?|anonymous|unknown|someone|a user|user)$/i;   // not names: the bug log's generic reporter labels
const bad = [...new Set([...who.filter(w => !/^v?\d+$/i.test(w.trim()) && !GENERIC.test(w.trim())), ...FIXED])]   // a version number ("v380") from the log is not a name.map(w => w.toLowerCase());
const hits = [];
for (const f of files) {
  if (f === 'tools/export_public.mjs') continue;   // this file lists the words it looks for
  const p = path.join(OUT, f); if (fs.statSync(p).size > 20e6) continue; const buf = fs.readFileSync(p); if (buf.includes(0)) continue;   // text files only
  const t = buf.toString('utf8'), lo = t.toLowerCase();
  // player names are matched as whole words (2026-12-01: a first name sat inside "America" and "numeric"); the fixed private words anywhere
  for (const w of bad) { const hit = FIXED.has(w) ? lo.includes(w) : new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(lo); if (hit) hits.push(`${f}: a name or private word ("${w}")`); }
  for (const k of env) if (t.includes(k)) hits.push(`${f}: a key from .env`);
  if (!f.startsWith('engine-ygo/ocgcore/') && /(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY)/.test(t)) hits.push(`${f}: something shaped like a key`);
}
if (hits.length) { console.log('Not public-safe:\n' + hits.join('\n')); process.exit(1); }
console.log(`play-public: ${files.length} files, checked for ${bad.length} names and ${env.length} keys: clean`);
