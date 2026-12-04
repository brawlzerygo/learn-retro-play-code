// The stand-in engine in Node: the game's own data, the computer (js/ai.js) on both sides, full duels.
//   node play/engine-ygo/test.mjs [duels per format] [level] [edison|goat|both]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' ')), PLAY = path.join(HERE, '..'), ROOT = path.join(PLAY, '..');
const mod = await import(path.join(HERE, 'ocgcore/dist/index.js'));
const N = +process.argv[2] || 4, LEVEL = process.argv[3] || 'intermediate', WHICH = process.argv[4] || 'both';
export async function load() {
  const ctx = { console, Math, Date, performance }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  const run = f => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  for (const f of ['data/edison.js', 'data/goat.js', 'data/tokens.js']) run(path.join(PLAY, f));
  run(path.join(HERE, 'data.js')); run(path.join(HERE, 'scripts-edison.js')); run(path.join(HERE, 'scripts-goat.js'));
  // our period scripts straight from their folders (no rebuild needed while writing them)
  for (const fmt of ['edison', 'goat']) { const d = path.join(HERE, 'scripts', fmt); if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (f.endsWith('.lua')) ctx.YGO_SCRIPTS[fmt][f] = fs.readFileSync(path.join(d, f), 'utf8'); }
  run(process.env.ENGINE_FILE || path.join(HERE, 'engine-ygo.js')); // ENGINE_FILE: measure another version of the layer
  ctx.EdisonEngine = ctx.EdisonEngineYGO;
  run(process.env.AI_FILE || path.join(ROOT, 'js/ai.js')); // AI_FILE: score another version of the computer (the live one, for comparison)
  const lib = await mod.default({ sync: true }); ctx.EdisonEngineYGO.boot(lib, mod);
  ctx.EdisonEngineYGO.defaultYv = +process.env.YV || 5; // tests run the newest rules revision (5 since 2026-12-02: Edison trigger and Set Trap windows) (YV=1: as 1.84 released); replays pass the duel's own yv
  return ctx;
}
if (decodeURIComponent(new URL(import.meta.url).pathname) === path.resolve(process.argv[1])) {
  const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI;
  for (const fmt of WHICH === 'both' ? ['edison', 'goat'] : [WHICH]) {
    const F = ctx.FORMATS[fmt]; E.init(F.cards, { format: fmt });
    let done = 0, errs = 0, turns = 0, ms = 0, choices = 0; const why = {};
    for (let i = 0; i < N; i++) {
      const a = F.decks[(i * 7) % F.decks.length], b = F.decks[(i * 13 + 5) % F.decks.length];
      const deck = d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) });
      const t0 = Date.now();
      try {
        const g = E.newDuel({ decks: [deck(a), deck(b)], seed: 1000 + i, first: i % 2, names: ['You', 'Computer'] });
        let n = 0;
        while (g.prompt && g.winner == null && n++ < 3000) { const k = AI.decide(g, g.prompt.p, LEVEL); E.act(g, k); }
        if (g.winner != null) done++; else why[n >= 3000 ? 'too long' : 'no prompt'] = (why[n >= 3000 ? 'too long' : 'no prompt'] || 0) + 1;
        turns += g.turnNo; choices += g.history.length;
      } catch (e) { errs++; const k = String(e.message).slice(0, process.env.LONG ? 900 : 90); why[k] = (why[k] || 0) + 1; if (process.env.DEBUG) console.error(e); }
      ms += Date.now() - t0;
    }
    console.log(`${fmt}: ${N} duels at ${LEVEL}: ${done} finished, ${errs} errors; ${(turns / N).toFixed(1)} turns, ${(choices / N).toFixed(0)} choices, ${(ms / N / 1000).toFixed(1)} s per duel`);
    for (const [k, v] of Object.entries(why)) console.log(`   ${v}x ${k}`);
  }
}
