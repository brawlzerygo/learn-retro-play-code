// Edison card rulings, batch 21 (play/.audit/edison-rules/batch-21.json, edisonformat.com card rulings): Reaper of the Cards to Super Junior Confrontation.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-21.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle0 = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n);
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n).key;
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 120)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => nm(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const toTurn = (g, n) => { for (let i = 0; i < 120 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; if (p.type === 'idle') E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key]); else E.act(g, dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };
const endBattle = g => run(g, null, g => idle0(g) && g.phase !== 'battle' && !/battle/i.test(String(g.phase)), 60);

// ---------------------------------------------------------------- Snipe Hunter
report('Snipe Hunter #5: Stardust Dragon can’t respond (it is unknown whether the card will be destroyed)', () => {
  // control: Stardust Dragon answers Mystical Space Typhoon
  const c = start(duel({ hand: ['Mystical Space Typhoon'] }, { m: ['Stardust Dragon'], st: [{ n: 'Sakuretsu Armor', pos: 'set' }] }));
  E.act(c, [actKey(c, 'Mystical Space Typhoon')]); run(c, pickPref(['Sakuretsu Armor']), g => g.prompt.p === 1 && g.prompt.type === 'respond', 10);
  const ctl = offered(c, 1, 'Stardust Dragon'); if (!ctl) return { ok: false, msg: 'control: Stardust not offered against MST ' + H.show(c) };
  const g = start(duel({ m: ['Snipe Hunter'], hand: ['Mystic Tomato'] }, { m: ['Stardust Dragon'], st: [{ n: 'Sakuretsu Armor', pos: 'set' }] }));
  if (!offered(g, 0, 'Snipe Hunter')) return { ok: false, msg: 'control: Snipe Hunter not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Snipe Hunter')]); run(g, pickPref(['Mystic Tomato', 'Sakuretsu Armor']), g => g.prompt.p === 1 && g.prompt.type === 'respond', 10);
  const sd = offered(g, 1, 'Stardust Dragon');
  return { ok: !sd, msg: `Stardust offered vs MST ${ctl}; vs Snipe Hunter ${sd} (want false)` };
});

// ---------------------------------------------------------------- Sakuretsu Armor
report('Sakuretsu Armor #2: turn player chains Book of Moon to flip the attacker face-down; it is not destroyed', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Book of Moon'] }, { st: [{ n: 'Sakuretsu Armor', pos: 'set' }] });
  toBattle(g); declare(g, 'Vorse Raider');
  let sak = false, bom = false;
  run(g, g => {
    if (!sak && offered(g, 1, 'Sakuretsu Armor')) { sak = true; return [actKey(g, 'Sakuretsu Armor')]; }
    if (sak && !bom && offered(g, 0, 'Book of Moon')) { bom = true; return [actKey(g, 'Book of Moon')]; }
    return pickPref(['Vorse Raider'])(g);
  }, g => sak && bom && idle0(g), 40);
  const alive = names(g, 0, 'm').includes('Vorse Raider');
  return { ok: sak && bom && alive, msg: `Sakuretsu ${sak}, Book of Moon ${bom}; Vorse Raider still on field ${alive} (want true); A GY [${names(g, 0, 'gy')}]` };
});

// ---------------------------------------------------------------- Sasuke Samurai
report('Sasuke Samurai #1: a face-down Man-Eater Bug is destroyed without being flipped (its Flip Effect does not activate)', () => {
  const g = duel({ m: ['Sasuke Samurai', 'Vorse Raider'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  toBattle(g); declare(g, 'Sasuke Samurai');
  const seen = run(g, pickPref(['Vorse Raider']), g => idle0(g), 40);
  const bug = names(g, 1, 'gy').includes('Man-Eater Bug'), vorse = names(g, 0, 'm').includes('Vorse Raider');
  return { ok: bug && vorse && g.p[0].lp === 8000, msg: `Bug in GY ${bug}, Vorse still on field ${vorse} (want true), A LP ${g.p[0].lp}` };
});
report('Sasuke Samurai #3: a face-down Mystic Tomato destroyed this way is not "destroyed by battle" (no Tomato effect)', () => {
  const g = duel({ m: ['Sasuke Samurai'] }, { m: [{ n: 'Mystic Tomato', pos: 'set' }] });
  toBattle(g); declare(g, 'Sasuke Samurai');
  let asked = false; run(g, g => { if (g.prompt.p === 1 && offered(g, 1, 'Mystic Tomato')) asked = true; return null; }, g => idle0(g), 40);
  const tom = names(g, 1, 'gy').includes('Mystic Tomato'), mons = names(g, 1, 'm').length;
  return { ok: tom && !asked && mons === 0, msg: `Tomato in GY ${tom}, its effect offered ${asked} (want false), B monsters after ${mons} (want 0), B LP ${g.p[1].lp}` };
});

// ---------------------------------------------------------------- Reflect Bounder
report('Reflect Bounder #2: attacked by a weaker monster, it deals its damage, battle happens, then destroys itself', () => {
  const g = duel({ m: ['Mystic Tomato'] }, { m: [{ n: 'Reflect Bounder', pos: 'atk' }] });
  toBattle(g); declare(g, 'Mystic Tomato');
  run(g, null, g => idle0(g), 40);
  const rb = names(g, 1, 'gy').includes('Reflect Bounder');
  return { ok: rb && g.p[0].lp === 6300, msg: `A LP ${g.p[0].lp} (want 6300 = 1400 effect + 300 battle), Bounder in GY ${rb}` };
});
report('Reflect Bounder #3: Waboku does not stop its damage (effect damage, not Battle Damage)', () => {
  const g = duel({ m: ['Mystic Tomato'], st: [{ n: 'Waboku', pos: 'set' }] }, { m: [{ n: 'Reflect Bounder', pos: 'atk' }] });
  toBattle(g); declare(g, 'Mystic Tomato');
  let wab = false; run(g, g => { if (!wab && offered(g, 0, 'Waboku')) { wab = true; return [actKey(g, 'Waboku')]; } return null; }, g => wab && idle0(g), 40);
  return { ok: wab && g.p[0].lp === 6600, msg: `Waboku used ${wab}; A LP ${g.p[0].lp} (want 6600: 1400 effect damage, 0 battle)` };
});

// ---------------------------------------------------------------- Reasoning
report('Reasoning #5: can’t be activated after Scapegoat this turn', () => {
  const g = start(duel({ hand: ['Scapegoat', 'Reasoning'] }, {}));
  const ctl = offered(g, 0, 'Reasoning'); if (!ctl) return { ok: false, msg: 'control: Reasoning not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Scapegoat')]); run(g, null, idle0);
  const after = offered(g, 0, 'Reasoning');
  return { ok: !after, msg: `Reasoning offered before ${ctl}, after Scapegoat ${after} (want false)` };
});

// ---------------------------------------------------------------- Secret Barrel
report('Secret Barrel #1: a card the opponent chains to it still counts (their chained MST: 200 damage)', () => {
  const g = start(duel({ st: [{ n: 'Secret Barrel', pos: 'set' }, { n: 'Sakuretsu Armor', pos: 'set' }] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }));
  if (!offered(g, 0, 'Secret Barrel')) return { ok: false, msg: 'control: Secret Barrel not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Secret Barrel')]);
  let mst = false; run(g, g => { if (!mst && offered(g, 1, 'Mystical Space Typhoon')) { mst = true; return [actKey(g, 'Mystical Space Typhoon')]; } return pickPref(['Sakuretsu Armor'])(g); }, g => mst && idle0(g), 30);
  return { ok: mst && g.p[1].lp === 7800, msg: `MST chained ${mst}; B LP ${g.p[1].lp} (want 7800)` };
});

// ---------------------------------------------------------------- Splendid Venus
const venusJinzo = withVenus => {
  const g = start(duel({ m: withVenus ? ['Splendid Venus'] : [], st: [{ n: 'Gravity Bind', pos: 'set' }] }, { m: ['Mystic Tomato'], hand: ['Jinzo'] }));
  E.act(g, [actKey(g, 'Gravity Bind')]); run(g, null, idle0);
  const up = names(g, 0, 'st').includes('Gravity Bind');
  toTurn(g, 2);
  const ns = opt(g, 'ns:', 'Jinzo'); if (!ns) throw new Error('no Jinzo summon ' + H.show(g));
  E.act(g, [ns.key]); run(g, g => { const p = g.prompt; if (p.type === 'pick') return pickPref(['Mystic Tomato'])(g); if (p.type === 'choose' && p.p === 1) { const o = p.opts.find(o => /atk|attack/i.test(o.label)); return o ? [o.key] : null; } return null; }, g => g.prompt.type === 'idle' && g.prompt.p === 1, 20);
  if (!names(g, 1, 'm').includes('Jinzo')) throw new Error('Jinzo not summoned ' + H.show(g));
  H.pick(g, /Battle/, 1); H.passUntil(g, p => p.type === 'idle' && p.p === 1);
  const can = g.prompt.opts.some(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Jinzo');
  return { up, can };
};
report('Splendid Venus #1: under Jinzo, the Venus player’s face-up Continuous Trap (Gravity Bind) is not negated', () => {
  const c = venusJinzo(false); if (!c.up || !c.can) return { ok: false, msg: `control (no Venus): Gravity Bind up ${c.up}, Jinzo can attack ${c.can} (want true)` };
  const r = venusJinzo(true);
  return { ok: r.up && !r.can, msg: `no Venus: Jinzo can attack ${c.can}; with Venus: Gravity Bind up ${r.up}, Jinzo can attack ${r.can} (want false)` };
});

// ---------------------------------------------------------------- Ring of Destruction (Forbidden in Edison; tested for the ruling)
report('Ring of Destruction #2: damage is the monster’s current ATK, not its original ATK', () => {
  const g = duel({ st: [{ n: 'Ring of Destruction', pos: 'set' }] }, { m: ['Vorse Raider', 'Splendid Venus'] });
  toTurn(g, 2);
  let used = false;
  run(g, g => {
    const p = g.prompt;
    if (!used && offered(g, 0, 'Ring of Destruction')) { used = true; return [actKey(g, 'Ring of Destruction')]; }
    if (p.type === 'pick') return pickPref(['Vorse Raider'])(g);
    if (p.type === 'idle' && p.p === 1) { const o = p.opts.find(o => /Battle/.test(o.label)) || p.opts.find(o => o.key === 'end'); return o ? [o.key] : null; }
    return null;
  }, g => used && g.prompt.type === 'idle', 60);
  const gone = names(g, 1, 'gy').includes('Vorse Raider');
  return { ok: used && gone && g.p[0].lp === 6600 && g.p[1].lp === 6600, msg: `Ring used ${used}, Vorse destroyed ${gone}; LP A ${g.p[0].lp} B ${g.p[1].lp} (want 6600 each: Vorse is 1400 under Venus)` };
});

console.log(bad ? `${bad} FAIL` : 'all ok');
