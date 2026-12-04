// YGOPro's sources, pinned (Zack, 2026-11-30: "set up the pinned vendor folder, in the safest most efficient and effective way").
// The game only changes when we choose: VERSIONS.json holds the exact commits; vendor/ holds those copies (not committed).
//   node engine-ygo/vendor.mjs status          what's pinned, what's on disk, and how far upstream has moved
//   node engine-ygo/vendor.mjs fetch           (re)create vendor/ at the pinned commits (a new Mac, or after a clean-up)
//   node engine-ygo/vendor.mjs update          show what changed upstream for the cards we play (nothing is changed)
//   node engine-ygo/vendor.mjs update --apply  move CardScripts and BabelCDB to upstream's latest, rebuild, run every check;
//                                              if any check fails, everything goes back to the pinned versions
// The browser build of the core (engine-ygo/ocgcore, npm ocgcore-wasm) is updated by hand: a new version means new tests anyway.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), PLAY = path.join(HERE, '..'), V = path.join(HERE, 'vendor');
const VF = path.join(HERE, 'VERSIONS.json'), VER = JSON.parse(fs.readFileSync(VF, 'utf8'));
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: PLAY, stdio: 'pipe', timeout: 1800000, ...opts }).toString();
const SRC = { CardScripts: 'CardScripts', BabelCDB: 'BabelCDB', 'ocgcore-wasm': 'ocgcore-wasm' };
function fetchAt(name, commit) {
  const dir = path.join(V, SRC[name]); fs.mkdirSync(V, { recursive: true });
  if (!fs.existsSync(path.join(dir, '.git'))) { fs.mkdirSync(dir, { recursive: true }); git(dir, 'init', '-q'); git(dir, 'remote', 'add', 'origin', VER[name].repo + '.git'); }
  try { git(dir, 'cat-file', '-e', commit + '^{commit}'); } catch { git(dir, 'fetch', '-q', '--depth', '1', 'origin', commit); }
  git(dir, 'checkout', '-q', commit);
  if (name === 'ocgcore-wasm') { git(dir, 'submodule', 'update', '--init', '--depth', '1', '-q', 'cpp/ygo'); }
}
function head(name) { try { return git(path.join(V, SRC[name]), 'rev-parse', 'HEAD'); } catch { return null; } }
function latest(name) { return execFileSync('git', ['ls-remote', VER[name].repo + '.git', 'HEAD']).toString().split(/\s/)[0]; }
const cmd = process.argv[2] || 'status', APPLY = process.argv.includes('--apply');
if (cmd === 'fetch') {
  for (const n of Object.keys(SRC)) { process.stdout.write(`${n} ${VER[n].commit.slice(0, 10)}... `); fetchAt(n, VER[n].commit); console.log('ok'); }
} else if (cmd === 'status') {
  for (const n of Object.keys(SRC)) { const h = head(n); let up = '?'; try { up = latest(n); } catch {}
    console.log(`${n.padEnd(13)} pinned ${VER[n].commit.slice(0, 10)}  on disk ${h ? h.slice(0, 10) : 'missing'}${h && h !== VER[n].commit ? '  (DIFFERENT: run fetch)' : ''}  upstream ${up.slice(0, 10)}${up === VER[n].commit ? ' (up to date)' : ''}`); }
} else if (cmd === 'update') {
  // which of the scripts and cards we use changed upstream
  const used = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(HERE, 'scripts-edison.js'), 'utf8').replace(/^[\s\S]*?self\.YGO_SCRIPTS\.edison = /, '').replace(/;\s*$/, ''))));
  for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join(HERE, 'scripts-goat.js'), 'utf8').replace(/^[\s\S]*?self\.YGO_SCRIPTS\.goat = /, '').replace(/;\s*$/, '')))) used.add(k);
  const ours = new Set([...fs.readdirSync(path.join(HERE, 'scripts/edison')), ...fs.readdirSync(path.join(HERE, 'scripts/goat'))].filter(f => f.endsWith('.lua')));
  const next = {};
  for (const n of ['CardScripts', 'BabelCDB']) {
    const dir = path.join(V, SRC[n]), up = latest(n); next[n] = up;
    if (up === VER[n].commit) { console.log(`${n}: up to date`); continue; }
    git(dir, 'fetch', '-q', 'origin', up);
    const files = git(dir, 'diff', '--name-only', VER[n].commit, up).split('\n').filter(Boolean);
    if (n === 'CardScripts') { const hit = files.map(f => path.basename(f)).filter(f => used.has(f)); const patched = hit.filter(f => ours.has(f));
      console.log(`CardScripts: ${files.length} files changed upstream, ${hit.length} of them in our duels${patched.length ? `; ${patched.length} are cards we patched (review them: ${patched.join(', ')})` : ''}`); }
    else console.log(`BabelCDB: changed files: ${files.join(', ') || 'none'}`);
  }
  if (!APPLY) { console.log('Nothing changed. Add --apply to move to these versions (rebuild and every check, undone if a check fails).'); process.exit(0); }
  const old = JSON.stringify(VER, null, 2), done = [];
  /* the period-text check (text-check.mjs, edison-engine 2026-12-02, Zack: "ok set it up with edison and goat engine"): a modern script whose
   wording changes play (send vs discard, destroy, banish, Tribute, target, "you can") must not slip in with an update. The cards each
   format already has flagged are the baseline; a card newly flagged by the update stops it, and everything is put back. */
  const flagged = f => { sh('node', ['engine-ygo/text-check.mjs', f]); const j = JSON.parse(fs.readFileSync(path.join(HERE, `text-check-${f}.json`), 'utf8')); return new Set((j.flagged || []).map(x => x.n || x.name || JSON.stringify(x))); };
  const before = { edison: flagged('edison'), goat: flagged('goat') };
  try {
    for (const n of ['CardScripts', 'BabelCDB']) if (next[n] && next[n] !== VER[n].commit) { git(path.join(V, SRC[n]), 'checkout', '-q', next[n]); VER[n].commit = next[n]; done.push(n); }
    if (!done.length) { console.log('Already up to date.'); process.exit(0); }
    fs.writeFileSync(VF, JSON.stringify(VER, null, 2) + '\n');
    console.log(sh('node', ['engine-ygo/build.mjs']).trim());
    for (const t of fs.readdirSync(path.join(HERE, 'tests')).filter(f => f.endsWith('.mjs') && !f.startsWith('_'))) { sh('node', [path.join('engine-ygo/tests', t)]); console.log(`ok   tests/${t}`); }
    for (const f of ['edison', 'goat']) { const out = sh('node', ['tools/test_worker.js', '6', f], { env: { ...process.env, QUICK: '1', ENGINE: 'ygo' } }); console.log('ok   ' + out.trim().split('\n').pop()); }
    for (const f of ['edison', 'goat']) { const now = flagged(f), fresh = [...now].filter(n => !before[f].has(n));
      if (fresh.length) throw new Error(`FAIL text-check ${f}: the update changes the wording of ${fresh.length} card(s) in play: ${fresh.slice(0, 8).join(', ')} (see engine-ygo/text-check-${f}.json)`);
      console.log(`ok   text-check ${f}: ${now.size} flagged (${before[f].size} before)`); }
    console.log(`Updated ${done.join(' and ')}. Commit VERSIONS.json and the rebuilt bundles with the game's next release.`);
  } catch (e) {
    console.log('FAILED: ' + String(e.stdout || e.message).split('\n').filter(l => /FAIL|rror/.test(l)).slice(0, 8).join('\n'));
    fs.writeFileSync(VF, old + '\n'); const P = JSON.parse(old); for (const n of done) git(path.join(V, SRC[n]), 'checkout', '-q', P[n].commit);
    sh('node', ['engine-ygo/build.mjs']); console.log('Put back to the pinned versions and rebuilt. Nothing changed.'); process.exit(1);
  }
} else console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 9).join('\n'));
