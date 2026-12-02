// Edison card rulings, batch 23 (play/.audit/edison-rules/batch-23.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-23.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && g.winner == null && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => H.passUntil(g, P => P.type === 'idle' && P.p === p);
const toBattle = (g, p = 0) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
// run until stop; when player p is offered card n, take it once (yes / activate), and pick names from picks in order at its pick prompts
const take = (g, p, n, stop, picks = []) => { let took = false, seen = false; run(g, g => { if (offered(g, p, n)) { seen = true; if (!took) { took = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } if (took && g.prompt.type === 'pick' && g.prompt.p === p && picks.length) { const want = picks.shift(); const o = g.prompt.opts.find(o => H.name(g, o.u) === want); if (o) return [o.key]; } return null; }, stop); return { took, seen }; };
const watch = (g, p, n, stop) => { let seen = false; run(g, g => { if (offered(g, p, n)) { seen = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, stop); return seen; };

// ---- Water Dragon ----
const h2o = ['Hydrogeddon', 'Hydrogeddon', 'Oxygeddon'];
report('Water Dragon: offered when destroyed at Chain Link 1 (control, Dark Hole)', () => {
  const g = duel({ m: ['Water Dragon'], gy: h2o }, { hand: ['Dark Hole'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Dark Hole')]);
  const s = watch(g, 0, 'Water Dragon', idleOf(1));
  return { ok: s, msg: `offered: ${s} (want true); A GY [${zone(g, 0, 'gy')}]` };
});
report('Water Dragon: still activates when destroyed face-down', () => {
  const g = duel({ m: [{ n: 'Water Dragon', pos: 'set' }], gy: h2o }, { hand: ['Dark Hole'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Dark Hole')]);
  const s = watch(g, 0, 'Water Dragon', idleOf(1));
  return { ok: s, msg: `offered: ${s} (want true)` };
});
report('Water Dragon: misses the timing when destroyed at Chain Link 2 (Offerings chained to Upstart Goblin)', () => {
  const g = duel({ m: ['Water Dragon'], gy: h2o }, { hand: ['Upstart Goblin', 'Offerings to the Doomed'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Upstart Goblin')]);
  let chained = false;
  for (let i = 0; i < 6 && g.prompt && !chained; i++) {
    if (g.prompt.p === 1 && offered(g, 1, 'Offerings to the Doomed')) { E.act(g, [actKey(g, 'Offerings to the Doomed')]); if (g.prompt.type === 'pick') pickName(g, 'Water Dragon'); chained = true; break; }
    E.act(g, dflt(g));
  }
  if (!chained) return { ok: false, msg: 'B could not chain Offerings: ' + H.show(g) };
  const s = watch(g, 0, 'Water Dragon', idleOf(1));
  return { ok: zone(g, 0, 'gy').includes('Water Dragon') && !s, msg: `Water Dragon in GY: ${zone(g, 0, 'gy').includes('Water Dragon')}; offered: ${s} (want false)` };
});

// ---- Wave-Motion Cannon ----
report('Wave-Motion Cannon: can be sent to the GY the turn it is activated (for 0 damage)', () => {
  const g = duel({ hand: ['Wave-Motion Cannon'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Wave-Motion Cannon')]); run(g, () => null, idleOf(0));
  const onField = zone(g, 0, 'st').includes('Wave-Motion Cannon');
  const s = offered(g, 0, 'Wave-Motion Cannon');
  return { ok: onField && s, msg: `Cannon on field: ${onField}; send-to-GY effect offered the same turn: ${s} (want true)` };
});

// ---- Karma Cut ----
report('Karma Cut: target not banished if you gain control of it before resolution (Enemy Controller chained)', () => {
  const g = duel({ m: ['Big Koala'], hand: ['Enemy Controller', 'Mystic Tomato'], st: [{ n: 'Karma Cut', pos: 'set' }] }, { m: ['Vorse Raider'], gy: ['Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Karma Cut')]);
  let chained = false;
  for (let i = 0; i < 12 && g.prompt && !(idleOf(0)(g)); i++) {
    const P = g.prompt;
    if (P.type === 'pick' && P.p === 0) { const o = P.opts.find(o => H.name(g, o.u) === (chained ? (/[Tt]ribute|[Rr]elease/.test(P.text || '') ? 'Big Koala' : 'Vorse Raider') : (/discard|[Ss]end/i.test(P.text || '') ? 'Mystic Tomato' : 'Vorse Raider'))) || P.opts[0]; E.act(g, [o.key]); continue; }
    if (P.type === 'respond' && P.p === 0 && !chained && offered(g, 0, 'Enemy Controller')) { E.act(g, [actKey(g, 'Enemy Controller')]); chained = true; continue; }
    if (P.type === 'choose' && P.p === 0 && chained) { const o = P.opts.find(o => /[Cc]ontrol/.test(o.label)) || P.opts[P.opts.length - 1]; E.act(g, [o.key]); continue; }
    E.act(g, dflt(g));
  }
  if (!chained) return { ok: false, msg: 'A could not chain Enemy Controller to Karma Cut: ' + H.show(g) };
  const aM = zone(g, 0, 'm'), banB = zone(g, 1, 'ban'), banA = zone(g, 0, 'ban');
  return { ok: aM.includes('Vorse Raider') && !banB.includes('Vorse Raider') && !banA.includes('Vorse Raider'), msg: `A monsters [${aM}]; B banished [${banB}]; A banished [${banA}] (want Vorse Raider on A's field, none banished)` };
});

// ---- A Feint Plan ----
report('A Feint Plan: with only face-down monsters, the opponent can\'t attack at all (no direct attack)', () => {
  const g = duel({ m: [{ n: 'Mystic Tomato', pos: 'set' }], st: [{ n: 'A Feint Plan', pos: 'set' }] }, { m: ['Vorse Raider'] }, 1);
  toIdle(g, 1); E.act(g, ['bp']);
  let used = false; run(g, g => { if (!used && offered(g, 0, 'A Feint Plan')) { used = true; return [actKey(g, 'A Feint Plan')]; } return null; }, idleOf(1));
  if (!used) return { ok: false, msg: 'A Feint Plan never offered: ' + H.show(g) };
  const atks = g.prompt.opts.filter(o => o.key.startsWith('atk:')).map(o => o.label);
  return { ok: atks.length === 0, msg: `B attack options [${atks}] (want none)` };
});
report('A Feint Plan: activated after an attack on a face-down monster, that attack still goes ahead', () => {
  const g = duel({ m: [{ n: 'Mystic Tomato', pos: 'set' }], st: [{ n: 'A Feint Plan', pos: 'set' }] }, { m: ['Vorse Raider'] }, 1);
  toBattle(g, 1); declare(g, 'Vorse Raider');
  if (g.prompt && g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  let used = false; run(g, g => { if (!used && offered(g, 0, 'A Feint Plan')) { used = true; return [actKey(g, 'A Feint Plan')]; } return null; }, idleOf(1));
  if (!used) return { ok: false, msg: 'A Feint Plan not offered at the attack' };
  const gone = zone(g, 0, 'gy').includes('Mystic Tomato');
  return { ok: gone, msg: `Mystic Tomato destroyed by the attack: ${gone} (want true); A monsters [${zone(g, 0, 'm')}]` };
});

// ---- Absolute End ----
report('Absolute End: activated during an attack, that attack becomes a direct attack', () => {
  const g = duel({ m: [{ n: 'Big Koala', pos: 'def' }], st: [{ n: 'Absolute End', pos: 'set' }] }, { m: ['Vorse Raider'] }, 1);
  toBattle(g, 1); declare(g, 'Vorse Raider', 'Big Koala');
  let used = false; run(g, g => { if (!used && offered(g, 0, 'Absolute End')) { used = true; return [actKey(g, 'Absolute End')]; } return null; }, idleOf(1));
  if (!used) return { ok: false, msg: 'Absolute End not offered at the attack' };
  return { ok: g.p[0].lp === 8000 - 1900 && zone(g, 0, 'm').includes('Big Koala'), msg: `A LP ${g.p[0].lp} (want 6100); A monsters [${zone(g, 0, 'm')}]` };
});

// ---- After the Struggle ----
report('After the Struggle: a monster that attacked directly is destroyed at the end of the Battle Phase', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['After the Struggle'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'After the Struggle')]); run(g, () => null, idleOf(0));
  H.pick(g, /Battle/, 0); toIdle(g); declare(g, 'Vorse Raider');
  run(g, () => null, g => idleOf(0)(g) && g.phase !== undefined && !g.prompt.opts.some(o => o.key.startsWith('atk:')) && g.prompt.opts.some(o => o.key === 'endbp'));
  if (g.prompt.opts.some(o => o.key === 'endbp')) E.act(g, ['endbp']);
  run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 8000 - 1900 && zone(g, 0, 'gy').includes('Vorse Raider'), msg: `B LP ${g.p[1].lp}; Vorse Raider in A GY: ${zone(g, 0, 'gy').includes('Vorse Raider')} (want true)` };
});

// ---- Ancient Crimson Ape ----
report('Ancient Crimson Ape: gains 1000 when another monster you control is destroyed (control)', () => {
  const g = duel({ m: ['Ancient Crimson Ape', 'Mystic Tomato'] }, { hand: ['Fissure'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Fissure')]); run(g, () => null, idleOf(1));
  return { ok: g.p[0].lp === 9000, msg: `A LP ${g.p[0].lp} (want 9000)` };
});
report('Ancient Crimson Ape: no LP when the Ape itself is destroyed along with another monster (Dark Hole)', () => {
  const g = duel({ m: ['Ancient Crimson Ape', 'Mystic Tomato'] }, { hand: ['Dark Hole'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Dark Hole')]); run(g, () => null, idleOf(1));
  return { ok: g.p[0].lp === 8000, msg: `A LP ${g.p[0].lp} (want 8000); A GY [${zone(g, 0, 'gy')}]` };
});

// ---- Acid Trap Hole ----
report('Acid Trap Hole: a face-down Jinzo is flipped and destroyed', () => {
  const g = duel({ st: [{ n: 'Acid Trap Hole', pos: 'set' }] }, { m: [{ n: 'Jinzo', pos: 'set' }] });
  toIdle(g); E.act(g, [actKey(g, 'Acid Trap Hole')]);
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Jinzo').key] : null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Jinzo'), msg: `B GY [${zone(g, 1, 'gy')}], B monsters [${zone(g, 1, 'm')}] (want Jinzo in GY)` };
});

// ---- Gladiator Beast tag-out (Secutor ruling 12) ----
report('Gladiator Beast: tag-out offered at the end of the Battle Phase after it battled (control)', () => {
  const g = duel({ m: ['Gladiator Beast Bestiari'], deckTop: ['Gladiator Beast Darius', ...filler] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }] });
  toBattle(g); declare(g, 'Gladiator Beast Bestiari', 'Mystic Tomato');
  run(g, () => null, g => idleOf(0)(g) && g.prompt.opts.some(o => o.key === 'endbp') && !g.prompt.opts.some(o => o.key.startsWith('atk:')));
  if (g.prompt.opts.some(o => o.key === 'endbp')) E.act(g, ['endbp']);
  const s = watch(g, 0, 'Gladiator Beast Bestiari', idleOf(0));
  return { ok: s, msg: `tag-out offered: ${s} (want true)` };
});
report('Gladiator Beast: no tag-out when its attack was negated by Negate Attack', () => {
  const g = duel({ m: ['Gladiator Beast Bestiari'], deckTop: ['Gladiator Beast Darius', ...filler] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }], st: [{ n: 'Negate Attack', pos: 'set' }] });
  toBattle(g); declare(g, 'Gladiator Beast Bestiari', 'Mystic Tomato');
  let used = false, tag = false;
  run(g, g => { if (!used && offered(g, 1, 'Negate Attack')) { used = true; return [actKey(g, 'Negate Attack')]; } if (offered(g, 0, 'Gladiator Beast Bestiari')) { tag = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, g => idleOf(0)(g) && g.phase !== undefined && !g.prompt.opts.some(o => o.key === 'endbp' || o.key.startsWith('atk:')));
  if (!used) return { ok: false, msg: 'Negate Attack not offered' };
  return { ok: !tag, msg: `tag-out offered: ${tag} (want false)` };
});

// ---- Wild Fire ----
report('Wild Fire: if Blaze Accelerator is removed in a chain, the effect is gone and you can still attack', () => {
  const g = duel({ m: ['Vorse Raider'], st: [{ n: 'Blaze Accelerator', pos: 'up' }, { n: 'Wild Fire', pos: 'set' }] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  toIdle(g); if (!offered(g, 0, 'Wild Fire')) return { ok: false, msg: 'Wild Fire not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Wild Fire')]);
  let mst = false; run(g, g => { if (!mst && offered(g, 1, 'Mystical Space Typhoon')) { mst = true; return [actKey(g, 'Mystical Space Typhoon')]; } if (mst && g.prompt.type === 'pick' && g.prompt.p === 1) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Blaze Accelerator'); if (o) return [o.key]; } return null; }, idleOf(0));
  if (!mst) return { ok: false, msg: 'B never offered MST' };
  const alive = zone(g, 0, 'm').includes('Vorse Raider');
  H.pick(g, /Battle/, 0); toIdle(g);
  const atk = g.prompt.opts.some(o => o.key.startsWith('atk:'));
  return { ok: alive && atk, msg: `Vorse Raider still on field: ${alive}; attack offered: ${atk} (want both true); A LP ${g.p[0].lp}` };
});

// ---- Woodland Sprite ----
report('Woodland Sprite: Black Pendant sent by its effect still triggers (control)', () => {
  const g = duel({ m: ['Woodland Sprite'], hand: ['Black Pendant'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Black Pendant')]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Woodland Sprite').key] : null, idleOf(0));
  E.act(g, [actKey(g, 'Woodland Sprite')]); run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 7000, msg: `B LP ${g.p[1].lp} (want 7000: 500 Sprite + 500 Pendant)` };
});
report('Woodland Sprite: Malevolent Nuzzler sent as its cost misses the timing; usable twice a turn', () => {
  const g = duel({ m: ['Woodland Sprite'], hand: ['Malevolent Nuzzler', 'Black Pendant'] }, {});
  toIdle(g);
  for (const eq of ['Malevolent Nuzzler', 'Black Pendant']) { E.act(g, [actKey(g, eq)]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Woodland Sprite').key] : null, idleOf(0)); }
  E.act(g, [actKey(g, 'Woodland Sprite')]);
  let nuz = false; run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Malevolent Nuzzler'); if (o) return [o.key]; } if (offered(g, 0, 'Malevolent Nuzzler')) { nuz = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, idleOf(0));
  const again = offered(g, 0, 'Woodland Sprite');
  return { ok: !nuz && again && g.p[1].lp === 7500, msg: `Nuzzler trigger offered: ${nuz} (want false); Sprite offered again: ${again} (want true); B LP ${g.p[1].lp}` };
});

console.log(`\n${good} ok, ${bad} FAIL`);
if (bad) process.exit(1);
