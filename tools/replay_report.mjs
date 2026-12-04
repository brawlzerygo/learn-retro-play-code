// Replays a player's bug report: node tools/replay_report.mjs <report.json> [moves]   (report.json = the D1 row's data column)
// Loads the same engine files the game ships (play/engine), replays every move and prints the log and the board.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const PLAY = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), '..');
const r = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), N = process.argv[3] ? +process.argv[3] : r.history.length;
// a duel played on YGOPro (its setup says engine 'ygo', the default since 1.84) replays on the YGOPro stand-in; older ones on the old engine
let ctx;
if (r.engine === 'ygo') { ctx = await (await import('../engine-ygo/test.mjs')).load(); console.log('Engine: YGOPro'); }
else { ctx = { console, Math, Date }; ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
  // the old engine: play/engine while the game still has it; after it's removed, the live build (play-site) of the report's version
  // from git history, the newest at or below it that had the old engine
  let read = f => fs.readFileSync(path.join(PLAY, f), 'utf8');
  if (!fs.existsSync(path.join(PLAY, 'engine/manifest.js'))) { const { execFileSync } = await import('node:child_process'); const SITE = path.join(PLAY, '../play-site');
    const git = (...a) => execFileSync('git', a, { cwd: SITE, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    const vs = git('log', '--format=%h', '--', 'engine/manifest.js').trim().split('\n').map(h => ({ h, v: +((git('show', h + ':index.html').match(/game\.js\?v=(\d+)/) || [])[1] || 0) }));
    // the live build that was serving the report's version: the commit that put game.js?v=<v> into index.html (2026-12-01: picking by the
    // last change to engine/manifest.js gave v167 for a v380 report, which broke every replay)
    let pick = null; if (r.v) { const hs = git('log', '--format=%h', '-S', `game.js?v=${r.v}"`, '--', 'index.html').trim().split('\n').filter(Boolean);
      const add = hs[hs.length - 1]; if (add) { try { git('show', add + ':engine/manifest.js'); pick = { h: add, v: r.v }; } catch (e) {} } }
    pick = pick || vs.filter(x => x.v <= (r.v || Infinity)).sort((a, b) => b.v - a.v)[0] || vs[0]; read = f => git('show', pick.h + ':' + f); console.log(`Old engine from the live build of v${pick.v} (git history)`); }
  const run = f => vm.runInContext(read(f), ctx, { filename: f });
  run('engine/manifest.js'); for (const f of ctx.ENGINE_FILES) run('engine/' + f); for (const f of ['edison', 'goat', 'tokens']) run(`data/${f}.js`); console.log('Engine: old (saved before the YGOPro switch)'); }
const E = ctx.EdisonEngine; E.init(ctx.FORMATS[r.format].cards, { format: r.format });
const now = (fs.readFileSync(path.join(PLAY, 'index.html'), 'utf8').match(/game\.js\?v=(\d+)/) || [])[1];
if (now && +now !== r.v) console.log(`NOTE: report made on version ${r.v}, this code is ${now}: replay may differ (check out that version if it does).`);
const g = E.newDuel({ decks: r.decks, seed: r.seed, first: r.first, names: ['You', 'Computer'], askPos: true, standbyWin: !!r.standbyWin, drawWin: !!r.drawWin, board: r.board || undefined, yv: r.yv || 1, nofind: !!r.nofind, ftfSeat: r.nofind ? 0 : undefined });
for (let i = 0; i < N; i++) { try { E.act(g, r.history[i], r.pzs && r.pzs[i]); } catch (e) { console.log(`stopped at move ${i}: ${e.message}`); break; } }
console.log(g.log.slice(-40).join('\n'));
const nm = c => c ? `${E.name(c)}${c.pos === 'set' ? ' (set)' : c.pos === 'def' ? ' (def)' : ''}` : '-';
g.p.forEach((P, i) => console.log(`\n${i === 0 ? 'Player' : 'Computer'}: ${P.lp} LP | M: ${P.m.map(nm).join(', ')} | S/T: ${P.st.map(nm).join(', ')} | Field: ${nm(P.fz)}\n  Hand: ${P.hand.map(nm).join(', ')}\n  GY: ${P.gy.map(nm).join(', ')}\n  Banished: ${P.ban.map(nm).join(', ')}`));
console.log(`\nTurn ${g.turnNo}, ${g.phase}; waiting: ${g.prompt ? `player ${g.prompt.p} ${g.prompt.type} "${g.prompt.text || ''}"` : 'nothing'}`);
