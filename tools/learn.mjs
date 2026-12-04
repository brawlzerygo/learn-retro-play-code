// Learn from players (Zack, 2026-11-30: "set up an auto sweep that runs and detects human patterns and teaches itself to get better").
//   node tools/learn.mjs            download new saved duels, replay them all, find player patterns, update js/ai.js's LEARNED block,
//                                   run the computer guards, write a short report
//   node tools/learn.mjs --dry      everything except writing js/ai.js
// A pattern (play/AI_PLAN.md Part 5): the same kind of spot seen at least MIN_SPOTS times from at least MIN_PLAYERS player ids,
// with one answer chosen at least SHARE of the time. Spots are players' choices only; the computer's own choices in the same
// duels are counted beside them so the report shows where the computer differs. Two kinds of spot:
//   summon   a monster its owner could Set or Normal Summon face-up, and did one of them
//   respond  a card that could be activated in a response window (by window kind, AI.windowKind), and whether it was
// Data: play/.duels/raw (the saved duels, gitignored), play/.duels/spots (each duel's spots, replayed once).
// Report: notes/sessions/game-engine/learned/<date>.md (both formats), plus one per format in notes/sessions/<fmt>-engine/learned/. Changes reach the live game with the next game release (Zack, 2026-11-30).
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
const PLAY = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), '..'), ROOT = path.join(PLAY, '..');
const DRY = process.argv.includes('--dry');
const MIN_SPOTS = 30, MIN_PLAYERS = 10, SHARE = 0.8, KEEP = 0.75;
// the patterns the computer follows now (js/ai.js LEARNED block), for the band below
const FMTS = ['edison', 'goat'];   // each format learns only from its own duels (brain split step 2, Zack 2026-12-01)
const PREV_RAW = (() => { try { const t = fs.readFileSync(path.join(ROOT, 'js/ai.js'), 'utf8').match(/const LEARNED = (.*);\n\/\/ LEARNED:END/); return t ? JSON.parse(t[1]) : {}; } catch (e) { return {}; } })();
const PREV = f => (PREV_RAW && PREV_RAW[f]) || (PREV_RAW && PREV_RAW.summon ? PREV_RAW : {});   // the old mixed block counts as each format's until the first split run
const RAW = path.join(PLAY, '.duels/raw'), SPOTS = path.join(PLAY, '.duels/spots');
for (const d of [RAW, SPOTS]) fs.mkdirSync(d, { recursive: true });
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());

// 1. download duels we don't have yet
const env = fs.readFileSync(path.join(ROOT, '.env'), 'utf8'), KEY = (env.match(/^LR_DUELS_KEY=(.+)$/m) || [])[1];
if (!KEY) { console.error('LR_DUELS_KEY is missing from .env'); process.exit(1); }
const BASE = 'https://learn-retro-report.brawlzerygo.workers.dev';
const get = async p => { const r = await fetch(BASE + p, { headers: { Authorization: 'Bearer ' + KEY } }); if (!r.ok) throw new Error(`${r.status} ${p}`); return r.json(); };
const have = new Set(fs.readdirSync(RAW).map(f => parseInt(f)));
const { duels: recent } = await get('/duels?limit=500');
const maxId = Math.max(0, ...recent.map(d => d.id), ...have);
const want = []; for (let i = 1; i <= maxId; i++) if (!have.has(i)) want.push(i);
let got = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (want.length) { const i = want.shift(); try { fs.writeFileSync(path.join(RAW, i + '.json'), JSON.stringify(await get('/duel/' + i))); got++; } catch (e) { if (!/^404/.test(e.message)) console.error('download', i, e.message); } } }));

// 2. replay each new duel once and keep its spots and its story (turn-by-turn snapshots, for the whole-duel analysis). Duels
// replay on the engine that played them, from the live build (play-site/, what play.learnretro.com serves), never play/'s working
// copy, which may hold unreleased engine changes (2026-11-30: about 170 duels stopped on a prompt the working copy had added).
// Before the switch that is our old engine; a duel whose setup says engine 'ygo' (YGOPro, the default since 1.84) replays on the
// YGOPro stand-in (Zack, 2026-12-01: "continue learning from players after the engine swap... configured right for pre and post
// swap"). A duel that failed is tried again whenever its engine changes (eng, a fingerprint of that engine's files); a saved story
// from an older sweep is redone when SV changes.
const SV = 3; // 3: every decision recorded (dec), brain split step 6 part 2 (2026-12-01)
const LIVE = fs.existsSync(path.join(ROOT, 'play-site')) ? path.join(ROOT, 'play-site') : PLAY;
// the old engine, for duels saved before the switch: the live build's copy while it still ships one, else the newest live build in
// play-site's history that had it (the old engine leaves the game after 1.84; old duels keep replaying from that history)
let ctx = null, eng = null;
function oldCtx() {
  if (ctx) return ctx;
  if (!process.env.LEARN_OLD_FROM_HISTORY && fs.existsSync(path.join(LIVE, 'engine/manifest.js'))) { // LEARN_OLD_FROM_HISTORY=1: test the history path
    ctx = { console: { log() {}, warn() {}, error() {} }, Math, Date }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
    const hash = crypto.createHash('sha1'); const run = (f, base = LIVE) => { const t = fs.readFileSync(path.join(base, f), 'utf8'); if (base === LIVE) hash.update(t); vm.runInContext(t, ctx, { filename: f }); };
    run('engine/manifest.js'); for (const f of ctx.ENGINE_FILES) run('engine/' + f); for (const f of ['edison', 'goat', 'tokens']) run(`data/${f}.js`);
    eng = hash.digest('hex').slice(0, 12); run('js/ai.js', ROOT); return ctx;
  }
  ctx = versionCtx(Infinity); eng = ctx ? ctx.__eng : 'none'; return ctx;
}
// the YGOPro engine, loaded the first time a YGOPro duel comes up: the live build's copy once it ships one, else play/'s
let Y = null, engY = null;
async function ygo() {
  if (Y) return Y;
  const base = fs.existsSync(path.join(LIVE, 'engine-ygo/engine-ygo.js')) ? LIVE : PLAY, h = crypto.createHash('sha1');
  const yc = { console: { log() {}, warn() {}, error() {} }, Math, Date, performance }; yc.window = yc; yc.self = yc; yc.globalThis = yc; vm.createContext(yc);
  const r = f => { const t = fs.readFileSync(f, 'utf8'); h.update(t); vm.runInContext(t, yc, { filename: f }); };
  for (const f of ['edison', 'goat', 'tokens']) r(path.join(base, `data/${f}.js`));
  for (const f of ['data.js', 'scripts-edison.js', 'scripts-goat.js', 'engine-ygo.js']) r(path.join(base, 'engine-ygo', f));
  yc.EdisonEngine = yc.EdisonEngineYGO; vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ai.js'), 'utf8'), yc, { filename: 'ai.js' });
  const mod = await import(path.join(base, 'engine-ygo/ocgcore/dist/index.js')); yc.EdisonEngineYGO.boot(await mod.default({ sync: true }), mod);
  engY = 'y' + h.digest('hex').slice(0, 11); return (Y = yc);
}
// an older duel that no longer replays on today's live engine replays on the live build of its own version (from play-site's git
// history: the commit whose game.js?v= was the newest at or below the duel's v), loaded once per version
let VC = null; const verCtx = new Map();
function versionCtx(v) {
  if (!fs.existsSync(path.join(ROOT, 'play-site/.git'))) return null;
  const git = (...a) => execFileSync('git', a, { cwd: path.join(ROOT, 'play-site'), encoding: 'utf8', maxBuffer: 1 << 28 });
  if (!VC) { VC = []; for (const h of git('log', '--format=%h', '--', 'index.html').trim().split('\n')) { const m = git('show', h + ':index.html').match(/game\.js\?v=(\d+)/); if (m) VC.push({ h, v: +m[1] }); } }
  const cands = VC.filter(x => x.v <= v).sort((a, b) => b.v - a.v);
  for (const pick of cands) { const c = loadAt(pick); if (c) return c; if (v !== Infinity) return null; } return null;
}
function loadAt(pick) {
  const git = (...a) => execFileSync('git', a, { cwd: path.join(ROOT, 'play-site'), encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  if (verCtx.has(pick.h)) return verCtx.get(pick.h);
  const c = { console: { log() {}, warn() {}, error() {} }, Math, Date }; c.window = c; c.self = c; vm.createContext(c);
  const r = f => vm.runInContext(git('show', pick.h + ':' + f), c, { filename: f });
  try { r('engine/manifest.js'); for (const f of c.ENGINE_FILES) r('engine/' + f); for (const f of ['edison', 'goat', 'tokens']) r(`data/${f}.js`);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ai.js'), 'utf8'), c, { filename: 'ai.js' }); c.__fmt = null; c.__eng = 'v' + pick.v; }
  catch (e) { verCtx.set(pick.h, null); return null; }
  verCtx.set(pick.h, c); return c;
}
// a side at a moment: Life Points and where its cards are (cards = hand + field, the plain card-advantage count)
const snap = (g, p) => { const P = g.p[p], m = P.m.filter(Boolean).length, st = P.st.filter(Boolean).length + (P.fz ? 1 : 0); return { lp: P.lp, hand: P.hand.length, m, st, set: P.st.filter(c => c && c.pos === 'set').length, gy: P.gy.length, cards: P.hand.length + m + st }; };
let replayed = 0, failed = 0;
for (const f of fs.readdirSync(RAW)) {
  const out = path.join(SPOTS, f);
  const row = JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8')), r = JSON.parse(row.data), isY = r.engine === 'ygo';
  if (isY) await ygo();
  if (fs.existsSync(out)) { const o = JSON.parse(fs.readFileSync(out, 'utf8')); if (o.sv === SV && (!o.err || (isY ? o.eng === engY : o.vt))) continue; }
  const play1 = (C, engName) => {
  const EE = C.EdisonEngine, AA = C.EdisonAI;
  const rec = { id: row.id, format: r.format, level: row.level, result: row.result, why: row.why, pid: row.pid, first: r.first || 0, engine: isY ? 'ygo' : 'old', spots: [], story: [], dec: [], err: null, eng: engName, sv: SV };
  try {
    if (C.__fmt !== r.format) { EE.init(C.FORMATS[r.format].cards, { format: r.format }); C.__fmt = r.format; }
    const g = EE.newDuel({ decks: r.decks, seed: r.seed, first: r.first, names: ['You', 'Computer'], askPos: true, standbyWin: !!r.standbyWin, drawWin: !!r.drawWin, board: r.board || undefined, yv: r.yv || 1, nofind: !!r.nofind, ftfSeat: r.nofind ? 0 : undefined });
    const nameOf = u => { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'deck', 'extra']) for (const c of (P[z] || [])) if (c && c.u === u) return EE.name(c); return null; };
    let turn = -1; const mark = () => { if (g.turnNo !== turn) { turn = g.turnNo; rec.story.push({ t: g.turnNo, tp: g.tp, s: [snap(g, 0), snap(g, 1)] }); } };
    for (let i = 0; i < r.history.length; i++) {
      mark();
      const pr = g.prompt, key = r.history[i][0] || '', who = pr.p === 0 ? 'P' : 'C';
      if (pr.type === 'idle') {
        const set = new Set(pr.opts.filter(o => o.kind === 'set').map(o => o.u));
        const both = pr.opts.filter(o => o.kind === 'ns' && /^(Normal|Tribute) Summon$/.test(o.label) && set.has(o.u)).map(o => o.u);
        const [a, b] = key.split(':');
        if ((a === 'set' || a === 'ns') && both.includes(+b)) rec.spots.push({ who, kind: 'summon', card: nameOf(+b), pick: a === 'set' ? 1 : 0 });
      } else if (pr.type === 'respond') {
        const w = AA.windowKind(pr.text), used = key.startsWith('a:') ? nameOf(+key.split(':')[1]) : null;
        for (const n of new Set(pr.opts.filter(o => o.key.startsWith('a:')).map(o => nameOf(o.u)))) if (n) rec.spots.push({ who, kind: 'respond', card: n + '@' + w, pick: used === n ? 1 : 0 });
      }
      // every decision with a real choice (2+ options), both seats: the options and the pick as kind:card, and both sides' Life
      // Points, hand and field (Zack, 2026-12-01: train the new levels on what players actually do, not on the old computer)
      if (pr.opts && pr.opts.length >= 2) {
        const lab = o => { const k = (o.key || '').split(':')[0], n = o.u != null ? nameOf(o.u) : null; return n ? `${o.kind || k}:${n}` : (o.label && !n && k !== 'pass' && k !== 'y' && k !== 'n' ? `${k}:${o.label}` : k); };
        const byKey = new Map(pr.opts.map(o => [o.key, o])), pick = (r.history[i] || []).map(k => byKey.has(k) ? lab(byKey.get(k)) : String(k));
        const sm = p => { const P = g.p[p]; return [P.lp, P.hand.length, P.m.filter(Boolean).length, P.st.filter(Boolean).length]; };
        rec.dec.push({ w: who, t: g.turnNo, tp: g.tp === pr.p ? 1 : 0, ph: g.phase, ty: pr.type, wk: pr.type === 'respond' ? AA.windowKind(pr.text) : undefined, o: pr.opts.map(lab), c: pick, s: [sm(pr.p), sm(1 - pr.p)] });
      }
      EE.act(g, r.history[i], r.pzs && r.pzs[i]);
    }
    rec.story.push({ t: g.turnNo, tp: g.tp, end: true, s: [snap(g, 0), snap(g, 1)] });
  } catch (e) { rec.err = e.message; rec.spots = []; rec.story = []; rec.dec = []; }
  return rec; };
  if (!isY) oldCtx();
  let rec = isY ? play1(Y, engY) : ctx ? play1(ctx, eng) : { id: row.id, err: 'no old engine to replay on', eng: 'none', sv: SV, spots: [], story: [] };
  if (rec.err && !isY && r.v) { const vc = versionCtx(+r.v); if (vc) { const r2 = play1(vc, vc.__eng); if (!r2.err) rec = r2; } rec.vt = true; if (rec.err) rec.eng = eng; }
  if (rec.err) failed++; else replayed++;
  fs.writeFileSync(out, JSON.stringify(rec));
}

// 3. count every spot: players by card, with the computer's own choices beside them
const TT = {}, PL = {}, ND = {}; const allP = new Set(); let nDuels = 0;
for (const f of FMTS) { TT[f] = {}; PL[f] = new Set(); ND[f] = 0; }
for (const f of fs.readdirSync(SPOTS)) {
  const d = JSON.parse(fs.readFileSync(path.join(SPOTS, f), 'utf8')); if (d.err || !TT[d.format]) continue; nDuels++; allP.add(d.pid); ND[d.format]++; PL[d.format].add(d.pid);
  const T = TT[d.format];
  for (const s of d.spots) {
    const k = s.kind + '|' + s.card, x = T[k] || (T[k] = { n: 0, y: 0, ids: new Set(), cn: 0, cy: 0 });
    if (s.who === 'P') { x.n++; x.y += s.pick; x.ids.add(d.pid); } else { x.cn++; x.cy += s.pick; }
  }
}
// 3b. every decision and a skill rating per player (brain split step 6 part 2, Zack 2026-12-01: "train it from the beginning on this
// player-led human data"; the difficulty a player picks and how they do against it are the skill signal). Each computer level is an
// anchor (Beginner 800, Intermediate 1000, Advanced 1200, Tournament 1400); a player starts at 1000 and moves after every finished
// duel, Elo style, in the order the duels were played (faster for the first 10). The band is the level their rating sits nearest:
// the new levels each learn from the band that plays like them. Written to play/.duels/players-<fmt>.json (local, gitignored).
const ANCHOR = { beginner: 800, intermediate: 1000, advanced: 1200, tournament: 1400 }, BANDS = Object.keys(ANCHOR);
const RATE = {}, DEC = {};
for (const f of FMTS) { RATE[f] = {}; DEC[f] = { P: 0, C: 0, duels: 0 }; }
const rows = fs.readdirSync(SPOTS).map(f => JSON.parse(fs.readFileSync(path.join(SPOTS, f), 'utf8'))).filter(d => !d.err && RATE[d.format]).sort((a, b) => a.id - b.id);
for (const d of rows) {
  if (d.dec && d.dec.length) { DEC[d.format].duels++; for (const x of d.dec) DEC[d.format][x.w]++; }
  if (!d.pid || !ANCHOR[d.level] || !/^(win|loss|draw)$/.test(d.result)) continue;
  const R = RATE[d.format], p = R[d.pid] || (R[d.pid] = { r: 1000, n: 0, w: 0, lv: {} });
  const exp = 1 / (1 + Math.pow(10, (ANCHOR[d.level] - p.r) / 400)), sc = d.result === 'win' ? 1 : d.result === 'draw' ? 0.5 : 0;
  p.r += (p.n < 10 ? 40 : 24) * (sc - exp); p.n++; p.w += sc; p.lv[d.level] = (p.lv[d.level] || 0) + 1;
}
const bandOf = r => BANDS.reduce((b, l) => Math.abs(ANCHOR[l] - r) < Math.abs(ANCHOR[b] - r) ? l : b, 'beginner');
const BANDN = {};
for (const f of FMTS) { BANDN[f] = Object.fromEntries(BANDS.map(b => [b, 0]));
  const out = Object.fromEntries(Object.entries(RATE[f]).map(([pid, x]) => { const b = bandOf(x.r); if (x.n >= 5) BANDN[f][b]++; return [pid, { rating: Math.round(x.r), duels: x.n, winRate: +(x.w / x.n).toFixed(2), band: b, picked: x.lv }]; }));
  fs.writeFileSync(path.join(PLAY, `.duels/players-${f}.json`), JSON.stringify(out)); } // local data, written on dry runs too
const skillLines = fmt => { const F = fmt === 'goat' ? 'Goat' : 'Edison', n = Object.keys(RATE[fmt]).length, b = BANDN[fmt];
  return [`## Every decision and player skill (${F})`, `- Decisions recorded: ${DEC[fmt].P} by players and ${DEC[fmt].C} by the computer, in ${DEC[fmt].duels} duels.`,
    `- Players rated: ${n}. With 5 or more duels, the level they play like: Beginner ${b.beginner}, Intermediate ${b.intermediate}, Advanced ${b.advanced}, Tournament ${b.tournament}.`]; };
const pct = x => Math.round(100 * x);
const learned = { updated: today };
const near = [];
for (const fmt of FMTS) { const T = TT[fmt], L = learned[fmt] = { duels: ND[fmt], players: PL[fmt].size, summon: {}, respond: {} };
for (const [k, x] of Object.entries(T)) {
  const [kind, card] = k.split('|'), s = x.y / x.n, c = x.cn ? x.cy / x.cn : null;
  // Set or face-up is one choice between two answers, so both directions count. A response window is different: a card players
  // rarely use in a window kind (Solemn Judgment, 11% of summons) is "use it at the right moment", not "never use it", so only
  // "almost always used" is learned there.
  // a band (2026-12-01: Bottomless Trap Hole went 81%, 80%, dropped): a new pattern needs SHARE (80%); one already learned stays until
  // it falls below KEEP (75%), so a pattern near the bar doesn't flicker in and out night to night
  const had = (PREV(fmt)[kind] || {})[card], bar = had ? KEEP : SHARE;
  const enough = x.n >= MIN_SPOTS && x.ids.size >= MIN_PLAYERS, strong = kind === 'summon' ? (s >= bar || s <= 1 - bar) : s >= bar;
  const e = { [kind === 'summon' ? 'set' : 'use']: Math.round(s * 100) / 100, n: x.n, players: x.ids.size };
  if (enough && strong) L[kind][card] = e;
  else if (x.n >= 20 && c != null && x.cn >= 20 && Math.abs(s - c) >= 0.4) near.push(`${fmt}: ${card} (${kind}): players ${pct(s)}% of ${x.n} (${x.ids.size} players), computer ${pct(c)}% of ${x.cn}`);
}
for (const kind of ['summon', 'respond']) L[kind] = Object.fromEntries(Object.entries(L[kind]).sort());
}

// 3b. whole duels (Zack, 2026-12-01: "learn what makes an entire duel successful, how early decisions impact the mid game and end
// game, what defines a good player, general decision patterns... during every learning sweep"). From each duel's story (both sides'
// Life Points and cards at the start of every turn) and its result, seen from the player's seat (P) and the computer's (C).
const DU = []; for (const f of fs.readdirSync(SPOTS)) { const d = JSON.parse(fs.readFileSync(path.join(SPOTS, f), 'utf8')); if (!d.err && d.story && d.story.length > 1 && (d.result === 'win' || d.result === 'loss')) DU.push(d); }
const wr = a => a.length ? a.filter(d => d.result === 'win').length / a.length : null;
const P1 = x => x == null ? '-' : Math.round(x * 100) + '%';
const at = (d, t) => d.story.find(x => x.t === t && !x.end) || null; // the start of turn t
const H = { duels: DU.length, playerWin: wr(DU) };
// who is ahead at turns 3, 5, 7, and how often the side ahead wins: cards (hand + field) against Life Points
H.lead = {}; for (const t of [3, 5, 7]) {
  const rows = DU.map(d => ({ d, x: at(d, t) })).filter(r => r.x); const card = { ahead: [], even: [], behind: [] }, lp = { ahead: [], even: [], behind: [] };
  let cHit = 0, cN = 0, lHit = 0, lN = 0;
  for (const { d, x } of rows) { const cd = x.s[0].cards - x.s[1].cards, ld = x.s[0].lp - x.s[1].lp, won = d.result === 'win';
    card[cd >= 2 ? 'ahead' : cd <= -2 ? 'behind' : 'even'].push(d); lp[ld >= 2000 ? 'ahead' : ld <= -2000 ? 'behind' : 'even'].push(d);
    if (cd) { cN++; if ((cd > 0) === won) cHit++; } if (ld) { lN++; if ((ld > 0) === won) lHit++; } }
  H.lead[t] = { n: rows.length, card: Object.fromEntries(Object.entries(card).map(([k, a]) => [k, { n: a.length, win: wr(a) }])), lp: Object.fromEntries(Object.entries(lp).map(([k, a]) => [k, { n: a.length, win: wr(a) }])), cardCalls: cN ? cHit / cN : null, lpCalls: lN ? lHit / lN : null };
}
// going first or second
H.first = { first: { n: DU.filter(d => d.first === 0).length, win: wr(DU.filter(d => d.first === 0)) }, second: { n: DU.filter(d => d.first === 1).length, win: wr(DU.filter(d => d.first === 1)) } };
// the opening: the player's turn-1 board when going first (the start of turn 2), against the result
const open = DU.filter(d => d.first === 0 && at(d, 2)); H.open = { n: open.length, backrow: {}, monsters: {}, handLeft: {} };
const bucket = (o, k, d) => (o[k] = o[k] || []).push(d);
for (const d of open) { const s = at(d, 2).s[0]; bucket(H.open.backrow, Math.min(s.st, 3) + (s.st >= 3 ? '+' : ''), d); bucket(H.open.monsters, Math.min(s.m, 2) + (s.m >= 2 ? '+' : ''), d); bucket(H.open.handLeft, s.hand <= 1 ? '0-1' : s.hand <= 3 ? '2-3' : '4+', d); }
for (const k of ['backrow', 'monsters', 'handLeft']) H.open[k] = Object.fromEntries(Object.entries(H.open[k]).sort().map(([b, a]) => [b, { n: a.length, win: wr(a) }]));
// committing: a turn where a side put 3+ more cards on its field, and how many of them were gone by its next turn (overextension)
const commit = side => { const big = [], small = []; for (const d of DU) for (let i = 0; i + 2 < d.story.length; i++) { const a = d.story[i], b = d.story[i + 1], c = d.story[i + 2]; if (a.tp !== side || a.end) continue;
  const f = x => x.s[side].m + x.s[side].st, put = f(b) - f(a); if (put <= 0) continue; const lost = Math.max(0, f(b) - f(c)); (put >= 3 ? big : small).push(lost / put); }
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; return { big: { n: big.length, lost: avg(big) }, small: { n: small.length, lost: avg(small) } }; };
H.commit = { P: commit(0), C: commit(1) };
// comebacks: 2+ cards behind at the start of turn 5 and still won
const behind5 = DU.filter(d => { const x = at(d, 5); return x && x.s[0].cards - x.s[1].cards <= -2; }); H.comeback = { n: behind5.length, win: wr(behind5) };
// habits, per side: cards held at the end of its own turn, Set backrow then, monsters then, and the card swing over a full round
function habits(ds, side) { const hand = [], set = [], mon = [], swing = [];
  for (const d of ds) for (let i = 0; i + 1 < d.story.length; i++) { const a = d.story[i], b = d.story[i + 1]; if (a.tp !== side || a.end) continue; hand.push(b.s[side].hand); set.push(b.s[side].set); mon.push(b.s[side].m);
    const c = d.story[i + 2]; if (c) swing.push((c.s[side].cards - c.s[1 - side].cards) - (a.s[side].cards - a.s[1 - side].cards)); }
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 100) / 100 : null; return { turns: hand.length, hand: avg(hand), set: avg(set), monsters: avg(mon), swing: avg(swing) }; }
// what makes a good player: players with 8+ finished duels, best quarter against weakest quarter by win rate (each level weighted the same way for both)
const byP = {}; for (const d of DU) if (d.pid) (byP[d.pid] = byP[d.pid] || []).push(d);
const ranked = Object.values(byP).filter(a => a.length >= 8).map(a => ({ a, w: wr(a) })).sort((x, y) => y.w - x.w); const q = Math.max(1, Math.floor(ranked.length / 4));
const top = ranked.slice(0, q).flatMap(x => x.a), low = ranked.slice(-q).flatMap(x => x.a);
H.players = { ranked: ranked.length, top: { players: q, win: wr(top), ...habits(top, 0) }, low: { players: q, win: wr(low), ...habits(low, 0) },
  cpu: Object.fromEntries(['beginner', 'intermediate', 'advanced', 'tournament'].map(lv => { const ds = DU.filter(d => d.level === lv); return [lv, { duels: ds.length, win: ds.length ? 1 - wr(ds) : null, ...habits(ds, 1) }]; })) };
// candidate principles: a habit where the best players and the weakest differ clearly, and the Tournament computer sits nearer the weakest
const flags = []; const T0 = H.players.cpu.tournament;
for (const [k, word] of [['hand', 'cards kept in hand at the end of its turn'], ['set', 'Set Spells and Traps at the end of its turn'], ['monsters', 'monsters on the field at the end of its turn'], ['swing', 'card swing per round']]) {
  const a = H.players.top[k], b = H.players.low[k], c = T0 && T0[k]; if (a == null || b == null || c == null) continue;
  const dir = Math.sign(a - b); if (Math.abs(a - b) < 0.15 || !dir) continue;
  if ((c - b) * dir <= 0) flags.push(`${word}: best players ${a}, weakest ${b}, Tournament computer ${c} (at or past the weakest)`);
  else if (Math.abs(c - b) < Math.abs(c - a)) flags.push(`${word}: best players ${a}, weakest ${b}, Tournament computer ${c} (closer to the weakest)`); }
H.flags = flags;
fs.mkdirSync(path.join(ROOT, 'notes/sessions/game-engine/learned'), { recursive: true });
{ const hf = path.join(ROOT, 'notes/sessions/game-engine/learned/duel-patterns.json'); let hist = []; try { hist = JSON.parse(fs.readFileSync(hf, 'utf8')); } catch (e) { /* first run */ }
  hist = hist.filter(x => x.date !== today); hist.push({ date: today, ...H }); fs.writeFileSync(hf, JSON.stringify(hist, null, 1)); }
const wholeDuel = () => { const L = H.lead, o = [];
  o.push(`${H.duels} finished duels. Players won ${P1(H.playerWin)}. Going first ${P1(H.first.first.win)} (${H.first.first.n}), second ${P1(H.first.second.win)} (${H.first.second.n}).`);
  for (const t of [3, 5, 7]) if (L[t] && L[t].n) o.push(`Start of turn ${t} (${L[t].n} duels): ahead on cards (2+) wins ${P1(L[t].card.ahead.win)} of ${L[t].card.ahead.n}, behind wins ${P1(L[t].card.behind.win)} of ${L[t].card.behind.n}; ahead on LP (2000+) wins ${P1(L[t].lp.ahead.win)} of ${L[t].lp.ahead.n}. The card leader wins ${P1(L[t].cardCalls)}, the LP leader ${P1(L[t].lpCalls)}.`);
  o.push(`Comebacks: 2+ cards behind at turn 5 and still won ${P1(H.comeback.win)} of ${H.comeback.n}.`);
  const ob = H.open; o.push(`Opening when going first (${ob.n} duels): by Set backrow ${Object.entries(ob.backrow).map(([k, v]) => `${k}: ${P1(v.win)} (${v.n})`).join(', ')}; by cards left in hand ${Object.entries(ob.handLeft).map(([k, v]) => `${k}: ${P1(v.win)} (${v.n})`).join(', ')}.`);
  const c = H.commit; o.push(`Committing 3+ cards in a turn: players lose ${P1(c.P.big.lost)} of them by their next turn (${c.P.big.n} turns), against ${P1(c.P.small.lost)} for smaller turns; the computer ${P1(c.C.big.lost)} against ${P1(c.C.small.lost)}.`);
  const p = H.players; o.push(`Best quarter of players (${p.top.players}, ${P1(p.top.win)} wins) against the weakest quarter (${P1(p.low.win)}): cards kept in hand ${p.top.hand} vs ${p.low.hand}, Set backrow ${p.top.set} vs ${p.low.set}, monsters ${p.top.monsters} vs ${p.low.monsters}, card swing per round ${p.top.swing} vs ${p.low.swing}.`);
  o.push(`Computer by level (its win rate; hand, backrow, monsters, swing): ${Object.entries(p.cpu).map(([k, v]) => `${k} ${P1(v.win)} of ${v.duels} (${v.hand}, ${v.set}, ${v.monsters}, ${v.swing})`).join('; ')}.`);
  return o.map(x => '- ' + x); };

// 4. write the block into js/ai.js (only if the patterns changed), then run the guards; undo if they fail
const AIF = path.join(ROOT, 'js/ai.js'), src = fs.readFileSync(AIF, 'utf8');
const m = src.match(/\/\/ LEARNED:BEGIN\nconst LEARNED = (.*);\n\/\/ LEARNED:END/);
if (!m) { console.error('LEARNED block not found in js/ai.js'); process.exit(1); }
const oldRaw = JSON.parse(m[1]), oldOf = f => oldRaw[f] || (oldRaw.summon ? oldRaw : { summon: {}, respond: {} });
// a change worth writing: a pattern added or dropped, or a share that moved a step of 5% (not the nightly drift of a point or two)
const step = x => Math.round(x * 20);
const sig1 = o => JSON.stringify({ s: Object.fromEntries(Object.entries(o.summon).map(([k, v]) => [k, step(v.set)])), r: Object.fromEntries(Object.entries(o.respond).map(([k, v]) => [k, step(v.use)])) });
const changed = !oldRaw.edison || FMTS.some(f => sig1(oldOf(f)) !== sig1(learned[f]));
const diff = [];
for (const fmt of FMTS) { const old = oldOf(fmt), lf = learned[fmt];
for (const kind of ['summon', 'respond']) {
  const f = kind === 'summon' ? 'set' : 'use', word = kind === 'summon' ? 'Set' : 'used';
  for (const [k, v] of Object.entries(lf[kind])) { const o = old[kind][k]; if (!o) diff.push(`${fmt}, new: ${k} (${kind}), players ${word} it ${pct(v[f])}% (${v.n} times, ${v.players} players)`); else if (o[f] !== v[f]) diff.push(`${fmt}, changed: ${k} (${kind}) ${pct(o[f])}% to ${pct(v[f])}%`); }
  for (const k of Object.keys(old[kind])) if (!lf[kind][k]) diff.push(`${fmt}, dropped: ${k} (${kind}), no longer passes the bar`);
}
}
// another session editing js/ai.js right now (its board status says so): count and report, but leave the file alone tonight
const busy = fs.readdirSync(path.join(ROOT, 'notes/sessions/status')).filter(f => f !== 'game-engine.md' && /^Touching:(?!\s*nothing\b).*\bai\.js/m.test(fs.readFileSync(path.join(ROOT, 'notes/sessions/status', f), 'utf8'))).map(f => f.replace(/\.md$/, ''));
let guards = 'not run (no change)';
if (changed && busy.length) guards = `not run: ${busy.join(', ')} is editing js/ai.js, so the file was left alone (tomorrow's run tries again)`;
else if (changed && !DRY) {
  fs.writeFileSync(AIF, src.replace(m[0], `// LEARNED:BEGIN\nconst LEARNED = ${JSON.stringify(learned)};\n// LEARNED:END`));
  // the guards players' engine runs (YGOPro since 1.84): the root-cause guards ported to it, and the computer's guards
  try { for (const t of ['root-ported', 'ai-guards']) execFileSync('node', [`play/engine-ygo/tests/${t}.mjs`], { cwd: ROOT, stdio: 'pipe', timeout: 1800000 }); guards = 'passed'; }
  catch (e) { fs.writeFileSync(AIF, src); guards = 'FAILED, js/ai.js put back as it was:\n' + String(e.stdout || '').split('\n').filter(l => /FAIL|✗|Error/.test(l)).slice(0, 10).join('\n'); }
}

// 5. report
const comp = (fmt, kind, f, word) => Object.entries(learned[fmt][kind]).map(([k, v]) => { const x = TT[fmt][kind + '|' + k]; const c = x && x.cn ? ` (computer ${pct(x.cy / x.cn)}% of ${x.cn})` : ''; return `- ${k}: players ${word} it ${pct(v[f])}% of ${v.n} times, ${v.players} players${c}`; });
const rep = [`# What the computer learned from players, ${today}`, '',
  `${nDuels} duels from ${allP.size} players (${got} new today; ${replayed} replayed, ${failed} failed to replay).`,
  `Changes to js/ai.js: ${changed ? (DRY ? 'yes (dry run, not written)' : 'yes') : 'none'}. Guards: ${guards}.`, '',
  '## Changes since last run', ...(diff.length ? diff.map(x => '- ' + x) : ['- none']), '',
  ...FMTS.flatMap(fmt => [`## Every pattern the ${fmt === 'goat' ? 'Goat' : 'Edison'} brain follows (${ND[fmt]} duels, ${PL[fmt].size} players)`, '### Set or face-up', ...(comp(fmt, 'summon', 'set', 'Set').length ? comp(fmt, 'summon', 'set', 'Set') : ['- none']),
  '### Response windows', ...(comp(fmt, 'respond', 'use', 'used').length ? comp(fmt, 'respond', 'use', 'used') : ['- none']), '']),
  '## Big differences below the bar (for review, not learned)', ...(near.length ? near.slice(0, 15).map(x => '- ' + x) : ['- none']), '',
  ...FMTS.flatMap(f => [...skillLines(f), '']),
  '## Whole duels (every sweep; history in learned/duel-patterns.json)', ...wholeDuel(), '',
  '## Principles to check (best players differ from the weakest, and the computer plays like the weakest)', ...(H.flags.length ? H.flags.map(x => '- ' + x) : ['- none this run'])].join('\n');
const RD = path.join(ROOT, 'notes/sessions/game-engine/learned'); fs.mkdirSync(RD, { recursive: true });
fs.writeFileSync(path.join(RD, today + '.md'), rep + '\n');
// tell the board when the computer changed: game-engine checks it, duel-simulator ships it with the next game release
if (changed && guards === 'passed' && !DRY) for (const who of ['game-engine', 'duel-simulator']) {
  const f = path.join(ROOT, 'notes/sessions/inbox', who + '.md'); if (!fs.existsSync(f)) continue;
  const line = `- ${today} from learn sweep (automatic): the computer learned new player patterns (${diff.length} changes) and js/ai.js's LEARNED block was updated, guards passed. Report: notes/sessions/game-engine/learned/${today}.md.` + (who === 'duel-simulator' ? ' It ships with the next game release (sync first).' : '') + '\n';
  const t = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, t.includes('## Open\n') ? t.replace('## Open\n', '## Open\n' + line) : t + line);
}
// per format (brain split step 4, 2026-12-01): each format engine gets its own report in notes/sessions/<fmt>-engine/learned/<date>.md,
// and a line in its inbox when its own patterns changed; game-engine keeps the full report above and its one-line note
for (const fmt of FMTS) {
  const F = fmt === 'goat' ? 'Goat' : 'Edison', mine = diff.filter(x => x.startsWith(fmt + ', ')).map(x => x.slice(fmt.length + 2));
  const fr = [`# What the ${F} brain learned from players, ${today}`, '',
    `${ND[fmt]} ${F} duels from ${PL[fmt].size} players. Changes to the ${F} patterns: ${mine.length ? mine.length + (DRY ? ' (dry run, not written)' : '') : 'none'}. Guards: ${guards}.`, '',
    '## Changes since last run', ...(mine.length ? mine.map(x => '- ' + x) : ['- none']), '',
    '### Set or face-up', ...(comp(fmt, 'summon', 'set', 'Set').length ? comp(fmt, 'summon', 'set', 'Set') : ['- none']),
    '### Response windows', ...(comp(fmt, 'respond', 'use', 'used').length ? comp(fmt, 'respond', 'use', 'used') : ['- none']), '',
    ...skillLines(fmt), '',
    `Full report for both formats (whole duels, principles to check): notes/sessions/game-engine/learned/${today}.md`].join('\n');
  const FD = path.join(ROOT, `notes/sessions/${fmt}-engine/learned`); fs.mkdirSync(FD, { recursive: true }); fs.writeFileSync(path.join(FD, today + '.md'), fr + '\n');
  if (mine.length && guards === 'passed' && !DRY) { const f = path.join(ROOT, 'notes/sessions/inbox', fmt + '-engine.md');
    if (fs.existsSync(f)) { const line = `- ${today} from learn sweep (automatic): the ${F} brain learned ${mine.length} pattern change${mine.length > 1 ? 's' : ''} from players; guards passed. Report: notes/sessions/${fmt}-engine/learned/${today}.md\n`;
      const t = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, t.includes('## Open\n') ? t.replace('## Open\n', '## Open\n' + line) : t + line); } }
}
console.log(rep);
