import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const HERE = path.resolve('.'), PLAY = path.join(HERE, '..'), ROOT = path.join(PLAY, '..');
const mod = await import(path.join(HERE, 'ocgcore/dist/index.js'));
async function load(engFile) {
  const ctx = { console, Math: Object.create(Math), Date, performance }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  let seed = 12345; ctx.Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const run = f => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  for (const f of ['data/edison.js', 'data/goat.js', 'data/tokens.js']) run(path.join(PLAY, f));
  run(path.join(HERE, 'data.js')); run(path.join(HERE, 'scripts-edison.js')); run(path.join(HERE, 'scripts-goat.js'));
  for (const fmt of ['edison', 'goat']) { const d = path.join(HERE, 'scripts', fmt); for (const f of fs.readdirSync(d)) if (f.endsWith('.lua')) ctx.YGO_SCRIPTS[fmt][f] = fs.readFileSync(path.join(d, f), 'utf8'); }
  run(engFile); ctx.EdisonEngine = ctx.EdisonEngineYGO; run(path.join(ROOT, 'js/ai.js'));
  const lib = await mod.default({ sync: true }); ctx.EdisonEngineYGO.boot(lib, mod); ctx.EdisonEngineYGO.defaultYv = 2; return ctx;
}
const out = [];
for (const f of [process.argv[2], path.join(HERE, 'engine-ygo.js')]) {
  const ctx = await load(f), E = ctx.EdisonEngine, AI = ctx.EdisonAI; const res = [];
  for (const fmt of ['edison', 'goat']) { const F = ctx.FORMATS[fmt]; E.init(F.cards, { format: fmt });
    const top = F.decks.filter(d => fmt === 'goat' ? d.tier === 'A' : d.tier === 'Best'); const dk = d => ({ name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) });
    for (let k = 0; k < 4; k++) { const g = E.newDuel({ decks: [dk(top[k % top.length]), dk(top[(k + 1) % top.length])], seed: 300 + k, first: k % 2, names: ['A', 'B'] }); let n = 0;
      while (g.prompt && g.winner == null && n++ < 3000) E.act(g, AI.decide(g, g.prompt.p, 'intermediate'));
      res.push(`${fmt}${k}:w${g.winner} t${g.turnNo} lp${g.p[0].lp}/${g.p[1].lp} h${g.history.length} ` + JSON.stringify(g.history).length); } }
  out.push(res);
}
for (let i = 0; i < out[0].length; i++) console.log(out[0][i] === out[1][i] ? 'same' : 'DIFF', out[0][i], '|', out[1][i]);
