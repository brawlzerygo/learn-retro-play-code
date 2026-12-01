// Builds the CPU Rubric page (play/rubric/index.html) from the scorer's results.
// Run: node play/engine-ygo/tests/rubric.mjs goat > play/rubric/goat.json ; node play/tools/build_rubric.mjs
// Then publish a one-link scratch copy to the rubric artifact.
import fs from 'fs'; import path from 'path';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), DIR = path.join(HERE, '../rubric');
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (e) { return null; } };
const DATA = { goat: read('goat.json'), edison: read('edison.json') };
// totals count only positions Zack has checked; drafts show their scores but don't move a level's total
const W = { ca: 25, res: 20, seq: 20, read: 15, safe: 20 };
for (const d of Object.values(DATA)) if (d) for (const lv of Object.keys(d.levels)) { const cats = {}; let tot = 0, w = 0;
  for (const c of Object.keys(W)) { const ps = d.positions.filter(p => p.cat === c && p.checked && p.scores[lv] != null); if (!ps.length) continue;
    const v = ps.reduce((a, p) => a + p.scores[lv], 0) / ps.length; cats[c] = Math.round(v); tot += v * W[c]; w += W[c]; }
  d.levels[lv] = { total: w ? Math.round(tot / w) : null, cats }; }
const BANDS = [
  { id: 'beginner', name: 'Beginner', lo: 55, hi: 65 },
  { id: 'intermediate', name: 'Intermediate', lo: 75, hi: 80 },
  { id: 'advanced', name: 'Advanced', lo: 85, hi: 90 },
  { id: 'tournament', name: 'Tournament', lo: 95, hi: 100, note: 'The Hint plays at this level, so it must score at the top.' },
];
const CATS = [
  { id: 'ca', name: 'Card advantage', weight: 25, what: 'Trades, +1s and searches. Never two cards for one, never a card spent on a threat that is already dead.', eg: 'Sangan as Tribute fodder; keeping MST when Jinzo already stops their Trap.' },
  { id: 'res', name: 'Resource control', weight: 20, what: 'The Normal Summon, Life Points, the Graveyard and tempo. Removal goes where battle cannot reach.', eg: 'Banish Spirit Reaper with Black Luster Soldier and let Jinzo run over Airknight Parshath.' },
  { id: 'seq', name: 'Sequencing and combos', weight: 20, what: 'The right order and full combo turns: lock first, clear before you commit, bait before the big play.', eg: 'Jinzo before Black Luster Soldier, so their Traps cannot answer it.' },
  { id: 'read', name: 'Reading the opponent', weight: 15, what: 'Their Set cards, what their deck runs, what they could be holding and their outs.', eg: 'Chain the Set Scapegoat when Mystical Space Typhoon targets it.' },
  { id: 'safe', name: 'Rules and safety', weight: 20, what: 'Never walk into an obvious trap or waste a card. The must-do plays every player makes: stop lethal, take lethal.', eg: 'Mirror Force against the attack that ends the duel; never Set Jinzo.' },
];
let DP = null; try { const h = JSON.parse(fs.readFileSync(path.join(HERE, '../../notes/sessions/game-engine/learned/duel-patterns.json'), 'utf8')); DP = h[h.length - 1]; } catch (e) { /* no sweep yet */ }
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtName = { goat: 'Goat', edison: 'Edison' };
function bandSvg(d) {
  // one 0-100 track per level: the target band, and the measured score as a marker
  const W = 640, row = 46, top = 26, H = top + BANDS.length * row + 8, x = v => 130 + (v / 100) * (W - 150);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Target band and measured score for each level">`;
  for (const t of [0, 25, 50, 75, 100]) s += `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 6}" y2="${H - 8}" class="grid"/><text x="${x(t)}" y="${top - 12}" class="tick" text-anchor="middle">${t}</text>`;
  BANDS.forEach((b, i) => { const y = top + i * row + row / 2; const m = d && d.levels[b.id] ? d.levels[b.id].total : null;
    s += `<text x="0" y="${y + 5}" class="lv">${b.name}</text><line x1="${x(0)}" x2="${x(100)}" y1="${y}" y2="${y}" class="track"/>`;
    s += `<rect x="${x(b.lo)}" y="${y - 9}" width="${x(b.hi) - x(b.lo)}" height="18" class="band"/>`;
    if (m != null) { const ok = m >= b.lo && m <= b.hi; s += `<circle cx="${x(m)}" cy="${y}" r="8" class="dot ${ok ? 'ok' : m > b.hi ? 'hi' : 'lo'}"/><text x="${Math.min(x(m) + 13, W - 24)}" y="${y + 5}" class="val">${m}</text>`; } });
  return s + '</svg>';
}
function fmtSection(f) {
  const d = DATA[f];
  if (!d || !d.positions.length) return `<section class="panel"><div class="kick">${fmtName[f]}</div><h2>${fmtName[f]} positions</h2><p class="muted">Not started. ${fmtName[f]} gets its own position set after Goat.</p></section>`;
  const cats = CATS.map(c => { const n = d.positions.filter(p => p.cat === c.id && p.checked).length;
    return `<tr><th scope="row">${c.name}</th><td class="num">${n}</td>${BANDS.map(b => { const v = d.levels[b.id] && d.levels[b.id].cats[c.id]; return `<td class="num">${v == null ? '<span class="muted">-</span>' : v}</td>`; }).join('')}</tr>`; }).join('');
  const rows = d.positions.map(p => `<tr><td><span class="pid">${esc(p.id)}</span>${p.checked ? '<span class="chip ok">Checked</span>' : '<span class="chip draft">Draft</span>'}</td>
    <td><b>${esc(p.title)}</b><div class="best">${esc(p.best)}</div><div class="why">${esc(p.why)}</div><div class="src">${esc(p.source)}</div></td>
    ${BANDS.map(b => { const v = p.scores[b.id]; return `<td class="num"><span class="cell ${v >= 100 ? 'full' : v > 0 ? 'part' : 'zero'}">${v}</span></td>`; }).join('')}</tr>`).join('');
  return `<section class="panel"><div class="kick">${fmtName[f]} · measured ${esc(new Date(d.when).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))}</div>
    <h2>Where each level stands</h2>${bandSvg(d)}
    <p class="legend"><span class="sw band"></span>Target band <span class="sw dot ok"></span>In band <span class="sw dot lo"></span>Below <span class="sw dot hi"></span>Above</p>
    <p class="muted small">${d.positions.filter(p => p.checked).length} checked positions so far (${d.positions.filter(p => !p.checked).length} draft waiting on Zack), of about 100 planned. With this few, one position moves a score by several points, so read these as early numbers. Drafts show their scores but don't count toward totals.</p>
    <h3>By category</h3><div class="tw"><table><thead><tr><th>Category</th><th class="num">Positions</th>${BANDS.map(b => `<th class="num">${b.name}</th>`).join('')}</tr></thead><tbody>${cats}</tbody></table></div>
    <h3>Positions</h3><div class="tw"><table class="pos"><thead><tr><th>Position</th><th>Best play and why</th>${BANDS.map(b => `<th class="num">${b.name.slice(0, 5)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
const html = `<title>Learn Retro CPU Rubric</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=Space+Mono:wght@400;700&display=swap">
<style>
/* Rewind: a dark tape-deck shell, cream text, orange for yours, amber second, stripes under headers. Single dark look by design. */
:root { --bg:#17120f; --panel:#221b16; --line:#4a3c31; --deep:#100c0a; --fg:#f3ead9; --muted:#a89c8d; --or:#ff5b1f; --am:#f59e0b; --ok:#5fbf7a; --lo:#ff5b1f; --hi:#6aa8e8;
  --head:'Space Grotesk', system-ui, sans-serif; --mono:'Space Mono', ui-monospace, monospace; color-scheme: dark; }
body { background:var(--bg); color:var(--fg); font:15px/1.55 var(--head); }
.wrap { max-width:1060px; margin:0 auto; padding-block:28px 60px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:grid; gap:22px; }
.stripes { height:9px; background:linear-gradient(var(--or) 0 3px, transparent 3px 6px, var(--am) 6px 9px); }
header h1 { font:700 clamp(28px, 5vw, 44px)/1.05 var(--head); margin:6px 0 10px; text-wrap:balance; } header h1 b { color:var(--or); }
.kick, th, .chip, .pid, .tick, .lv, .legend, .src { font-family:var(--mono); text-transform:uppercase; letter-spacing:.08em; }
.kick { font-size:12px; color:var(--am); }
.lead { max-width:68ch; color:var(--fg); margin:0 0 14px; }
.panel { background:var(--panel); border:1px solid var(--line); padding:20px clamp(14px, 3vw, 26px) 22px; position:relative; min-width:0; }
.panel::before { content:""; position:absolute; inset:0 0 auto; height:7px; background:linear-gradient(var(--or) 0 2px, transparent 2px 4px, var(--am) 4px 6px); }
h2 { font:700 22px/1.2 var(--head); margin:8px 0 12px; } h3 { font:700 16px var(--head); margin:22px 0 8px; color:var(--am); }
.muted { color:var(--muted); } .small { font-size:13px; }
.cats { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap:12px; }
.cat { background:var(--deep); border:1px solid var(--line); padding:14px 16px; display:grid; gap:6px; align-content:start; min-width:0; }
.cat .top { display:flex; justify-content:space-between; gap:10px; align-items:baseline; } .cat b { font-size:17px; }
.w { font:700 13px var(--mono); color:var(--bg); background:var(--am); padding:2px 7px; white-space:nowrap; }
.eg { font-size:13px; color:var(--muted); border-left:2px solid var(--or); padding-left:9px; }
.levels { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap:12px; }
.key { background:var(--deep); border:1px solid var(--line); border-bottom:4px solid #0b0807; padding:12px 14px; display:grid; gap:4px; }
.key .band { font:700 26px var(--head); color:var(--or); font-variant-numeric:tabular-nums; } .key p { margin:0; font-size:13px; color:var(--muted); }
svg { width:100%; height:auto; display:block; } svg text { fill:var(--fg); font-family:var(--mono); font-size:12px; }
svg .tick { fill:var(--muted); font-size:11px; } svg .lv { font-size:12px; } svg .val { font-weight:700; }
svg .grid { stroke:var(--line); stroke-width:1; } svg .track { stroke:var(--line); stroke-width:2; }
svg .band { fill:var(--am); opacity:.28; } svg .dot { stroke:var(--deep); stroke-width:2; }
.dot.ok { fill:var(--ok); } .dot.lo { fill:var(--lo); } .dot.hi { fill:var(--hi); }
.legend { font-size:11px; color:var(--muted); display:flex; flex-wrap:wrap; gap:6px 16px; align-items:center; margin:8px 0 4px; }
.sw { display:inline-block; width:12px; height:12px; margin-right:6px; vertical-align:-1px; } .sw.band { background:var(--am); opacity:.45; } .sw.dot { border-radius:50%; }
.sw.ok { background:var(--ok); } .sw.lo { background:var(--lo); } .sw.hi { background:var(--hi); }
.tw { overflow-x:auto; } table { border-collapse:collapse; width:100%; font-size:14px; }
th { font-size:11px; color:var(--muted); text-align:left; font-weight:400; padding:8px 10px; border-bottom:1px solid var(--line); white-space:nowrap; }
td { padding:10px; border-bottom:1px solid var(--line); vertical-align:top; } .num { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
tbody th { font:500 14px var(--head); text-transform:none; letter-spacing:0; color:var(--fg); }
.pos td:nth-child(2) { min-width:280px; } .pid { font-size:11px; color:var(--muted); display:block; margin-bottom:4px; }
.chip { font-size:10px; padding:2px 6px; border:1px solid; white-space:nowrap; } .chip.ok { color:var(--ok); } .chip.draft { color:var(--am); }
.best { margin-top:3px; } .why { color:var(--muted); font-size:13px; margin-top:3px; } .src { font-size:10px; color:var(--muted); margin-top:6px; }
.cell { display:inline-block; min-width:38px; padding:3px 6px; font:700 13px var(--mono); text-align:center; }
.cell.full { background:var(--ok); color:var(--deep); } .cell.part { background:var(--am); color:var(--deep); } .cell.zero { border:1px solid var(--or); color:var(--or); }
ol.how { margin:0; padding-left:20px; display:grid; gap:8px; max-width:72ch; }
</style>
<div class="wrap">
<header><div class="kick">Learn Retro Play · computer levels</div><h1>CPU <b>Rubric</b></h1><div class="stripes"></div>
<p class="lead" style="margin-top:14px">How strong each computer level should be, and how strong it is. Every level is scored out of 100 on a set of game positions with a known best play, across five categories. The Hint uses Tournament, so the same test checks the Hint.</p></header>
<section class="panel"><div class="kick">Targets</div><h2>Score bands</h2><div class="levels">${BANDS.map(b => `<div class="key"><span class="kick">${b.name}</span><span class="band">${b.lo} to ${b.hi === 100 ? '99+' : b.hi}</span>${b.note ? `<p>${esc(b.note)}</p>` : ''}</div>`).join('')}</div></section>
<section class="panel"><div class="kick">What gets scored</div><h2>Five categories</h2><div class="cats">${CATS.map(c => `<div class="cat"><div class="top"><b>${c.name}</b><span class="w">${c.weight} pts</span></div><div>${esc(c.what)}</div><div class="eg">${esc(c.eg)}</div></div>`).join('')}</div>
<p class="muted small" style="margin-top:12px">Weights add up to 100. Card advantage weighs most because Goat and Edison both turn on it. A level's total is its category scores weighted this way.</p></section>
${fmtSection('goat')}
${DP ? (() => { const pc = x => x == null ? '-' : Math.round(x * 100) + '%'; const P = DP.players;
  const rows = BANDS.map(b => { const c = P.cpu[b.id] || {}; return `<tr><th scope="row">${b.name}</th><td class="num">${c.duels || 0}</td><td class="num">${pc(c.win)}</td><td class="num">${c.swing == null ? '-' : (c.swing > 0 ? '+' : '') + c.swing}</td><td class="num">${c.monsters ?? '-'}</td></tr>`; }).join('');
  return `<section class="panel"><div class="kick">From real duels · sweep of ${esc(DP.date)} · ${DP.duels} finished duels, both formats</div><h2>How each level does against players</h2>
  <p class="lead small">The positions test one decision at a time. This is the other side: every saved duel replayed, start to finish. Swing is the change in card advantage over one full round (its turn and yours); the best quarter of players average <b>${P.top.swing > 0 ? '+' : ''}${P.top.swing}</b>, the weakest quarter <b>${P.low.swing}</b>.</p>
  <div class="tw"><table><thead><tr><th>Level</th><th class="num">Duels</th><th class="num">Computer wins</th><th class="num">Card swing per round</th><th class="num">Monsters after its turn</th></tr></thead><tbody>${rows}
  <tr><th scope="row" class="muted">Best players</th><td class="num">${P.top.players} players</td><td class="num">${pc(P.top.win)}</td><td class="num">${P.top.swing > 0 ? '+' : ''}${P.top.swing}</td><td class="num">${P.top.monsters}</td></tr>
  <tr><th scope="row" class="muted">Weakest players</th><td class="num">${P.low.players} players</td><td class="num">${pc(P.low.win)}</td><td class="num">${P.low.swing}</td><td class="num">${P.low.monsters}</td></tr></tbody></table></div>
  <h3>Gaps the sweep found</h3>${DP.flags.length ? `<ul class="how">${DP.flags.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '<p class="muted">None this sweep.</p>'}
  <p class="muted small">Players win ${pc(DP.playerWin)} of duels overall. A card lead at the start of turn 5 wins ${pc(DP.lead[5].card.ahead.win)}; 2 or more cards behind still wins ${pc(DP.comeback.win)}.</p></section>`; })() : ''}
${fmtSection('edison')}
<section class="panel"><div class="kick">Method</div><h2>How a position is scored</h2><ol class="how">
<li>Each position is a real board: a spot from a player's saved duel, a must-do play, or one Zack set up, like the Jinzo demo.</li>
<li>It names the best play and why, in plain words. Zack checks it; until then it is marked Draft.</li>
<li>The computer plays the spot at each level, several times for the levels that slip. A position's score is how often it found the best play.</li>
<li>Category scores average their positions; the total weights the five categories.</li>
<li>When a level misses its band, its settings are tuned until it lands there. A position the Tournament level misses points at a gap in how the computer thinks, and that gets fixed at the root.</li></ol></section>
</div>`;
fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, 'index.html'), html); console.log('wrote', path.join(DIR, 'index.html'));
