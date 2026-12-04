// UI key guards (a player's report, 2026-12-02: Enter after game 1 of a best of three opened the results and ended the match).
// Enter or Esc on the end-of-duel bar must press the bar's main (.pri) key, never call goResults() directly.
import fs from 'fs';
const s = fs.readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const fail = m => { console.error('UI1 FAIL: ' + m); process.exit(1); };
const line = s.split('\n').find(l => l.includes("$('#postBar') && (e.key === 'Enter'"));
if (!line) fail('no Enter/Esc handler for the end-of-duel bar');
if (!line.includes("#postBar .gb.pri")) fail('Enter/Esc does not press the bar\'s main key');
const bar = s.slice(s.indexOf('function postDuelBar'), s.indexOf('function postDuelBar') + 3000);
if (!/next \? [^:]*class="gb sm pri" data-p="side"/.test(bar)) fail('mid-match bar: Side is not the main key');
if (!/: '<button class="gb sm pri" data-p="res"/.test(bar)) fail('last game: See results is not the main key');
console.log('UI1 ok: Enter on the end bar goes to the Side Deck mid-match, results otherwise');
// UI2 (2026-12-02): in the middle of a best of three, Rematch on Results and the home Continue card go on to siding, never startDuel()
if (!/\$\('#resAgain'\)\.onclick = \(\) => nextGame\(\)/.test(s)) fail('UI2: Results Rematch does not go through nextGame()');
if (!/c\.onclick = \(\) => \{[^}]*nextGame\(\)/.test(s)) fail('UI2: home Continue does not go through nextGame()');
if (!/function nextGame\(\) \{ if \(matchNext\(\)\) \{[^}]*sideScreen\(\)/.test(s)) fail('UI2: nextGame() does not side mid-match');
console.log('UI2 ok: mid-match Rematch and Continue go on to siding');
