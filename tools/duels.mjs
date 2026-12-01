// Saved duels (Zack, 2026-11-29): read the duels players finished, from the Cloudflare Worker (admin key LR_DUELS_KEY in learn-edison/.env).
//   node tools/duels.mjs list [goat|edison] [limit]   recent duels: id, date, format, level, result, turns, decks, player id
//   node tools/duels.mjs stats [goat|edison]          win rate per level, and per player for players with 3+ duels
//   node tools/duels.mjs get <id>                     saves play/.duels/<id>.json, then watch it at http://localhost:8801/?replay=<id>
//                                                     (or print the board with: node tools/replay_report.mjs .duels/<id>.json)
import fs from 'node:fs'; import path from 'node:path';
const PLAY = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), '..');
const env = fs.readFileSync(path.join(PLAY, '..', '.env'), 'utf8'), KEY = (env.match(/^LR_DUELS_KEY=(.+)$/m) || [])[1];
if (!KEY) { console.error('LR_DUELS_KEY is missing from learn-edison/.env'); process.exit(1); }
const BASE = 'https://learn-retro-report.brawlzerygo.workers.dev';
const get = async p => { const r = await fetch(BASE + p, { headers: { Authorization: 'Bearer ' + KEY } }); if (!r.ok) throw new Error(`${r.status} ${await r.text()}`); return r.json(); };
const [cmd, a, b] = process.argv.slice(2);
const fmtQ = f => (f === 'goat' || f === 'edison') ? `&format=${f}` : '';
if (cmd === 'list') {
  const { duels } = await get(`/duels?limit=${+b || +a || 50}${fmtQ(a)}`);
  for (const d of duels) console.log(`D-${1000 + d.id}  id ${d.id}  ${d.created.slice(0, 16).replace('T', ' ')}  ${d.format}  ${d.level.padEnd(12)} ${d.result.padEnd(4)} ${String(d.turns).padStart(3)} turns  ${d.you_deck} vs ${d.cpu_deck}  (${d.device}, player ${d.pid.slice(0, 8)})${d.why ? '  ' + d.why : ''}`);
  if (!duels.length) console.log('No saved duels yet.');
} else if (cmd === 'stats') {
  const { duels } = await get(`/duels?limit=500${fmtQ(a)}`);
  const by = (k) => { const m = new Map(); for (const d of duels) { const x = m.get(d[k]) || { n: 0, win: 0, turns: 0 }; x.n++; if (d.result === 'win') x.win++; x.turns += d.turns; m.set(d[k], x); } return m; };
  console.log(`${duels.length} duels (latest 500)\n\nPlayer win rate by level:`);
  for (const [k, x] of by('level')) console.log(`  ${k.padEnd(13)} ${x.n} duels, players won ${Math.round(100 * x.win / x.n)}%, ${Math.round(x.turns / x.n)} turns on average`);
  const pl = [...by('pid')].filter(([, x]) => x.n >= 3).sort((p, q) => q[1].n - p[1].n);
  console.log(`\nPlayers with 3+ duels: ${pl.length}`); for (const [k, x] of pl.slice(0, 20)) console.log(`  ${k.slice(0, 8)}  ${x.n} duels, won ${x.win}`);
} else if (cmd === 'get' && a) {
  const id = String(a).replace(/^D-/, ''), n = /^D-/.test(a) ? +id - 1000 : +id;
  const row = await get(`/duel/${n}`), d = JSON.parse(row.data);
  fs.mkdirSync(path.join(PLAY, '.duels'), { recursive: true });
  const f = path.join(PLAY, '.duels', `${n}.json`); fs.writeFileSync(f, JSON.stringify(d));
  console.log(`Saved ${f}\n${d.format}, ${row.level}, ${row.result} in ${row.turns} turns: ${row.you_deck} vs ${row.cpu_deck}, ${d.history.length} moves, game version ${d.v}`);
  console.log(`Watch it: http://localhost:8801/?replay=${n}   (Browser pane config "learn-retro-play")`);
} else console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 6).join('\n'));
