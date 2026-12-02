// Edison card rulings, batch 24 (play/.audit/edison-rules/batch-24.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-24.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && g.winner == null && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => H.passUntil(g, P => P.type === 'idle' && P.p === p);
const toBattle = g => { toIdle(g); H.pick(g, /Battle/, 0); toIdle(g); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
// activate card n for player p (from idle), then answer target picks with the named cards
const activate = (g, p, n, ...targets) => { toIdle(g, p); E.act(g, [actKey(g, n)]); for (const t of targets) if (g.prompt && g.prompt.type === 'pick') pickName(g, t); };
const atkOpts = g => g.prompt.opts.filter(o => o.key.startsWith('atk:')).map(o => `${H.name(g, o.u)}->${o.label}`);
// Tribute Summon n, tributing the named cards
const tribute = (g, n, ...ts) => { toIdle(g); E.act(g, [optKey(g, 'ns:', n)]); for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'idle'; i++) { if (g.prompt.type === 'pick' && g.prompt.opts.some(o => ts.includes(H.name(g, o.u)))) { const ks = g.prompt.opts.filter(o => ts.includes(H.name(g, o.u))).slice(0, Math.max(g.prompt.max || ts.length, 1)).map(o => o.key); E.act(g, ks); } else if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(o => /atk|attack/i.test(o.label)) || g.prompt.opts[0]; E.act(g, [o.key]); } else E.act(g, dflt(g)); } toIdle(g); };

// ---- Angel O7 ----
// Card Trooper (B) has an ignition effect; Angel O7 Tribute Summoned stops it.
const trooperOffered = g => { endTurn(g, 0); toIdle(g, 1); return offered(g, 1, 'Card Trooper'); };
report('Angel O7: not Tribute Summoned (preset), opponent can activate a monster effect (control)', () => {
  const g = duel({ m: ['Angel O7'] }, { m: ['Card Trooper'] });
  const o = trooperOffered(g); return { ok: o, msg: `Card Trooper offered: ${o} (want true)` };
});
report('Angel O7: Tribute Summoned, monster effects can\'t be activated', () => {
  const g = duel({ m: ['Vorse Raider', 'Sangan'], hand: ['Angel O7'] }, { m: ['Card Trooper'] });
  tribute(g, 'Angel O7', 'Vorse Raider', 'Sangan');
  if (!zone(g, 0, 'm').includes('Angel O7')) return { ok: false, msg: 'Tribute Summon failed: ' + H.show(g) };
  const o = trooperOffered(g); return { ok: !o, msg: `Card Trooper offered: ${o} (want false)` };
});
report('Angel O7: flipped face-down (Book of Moon) then face-up by a card effect (Book of Taiyou), the effect stays', () => {
  const g = duel({ m: ['Vorse Raider', 'Sangan'], hand: ['Angel O7', 'Book of Moon', 'Book of Taiyou'] }, { m: ['Card Trooper'] });
  tribute(g, 'Angel O7', 'Vorse Raider', 'Sangan');
  activate(g, 0, 'Book of Moon', 'Angel O7'); run(g, () => null, idleOf(0));
  activate(g, 0, 'Book of Taiyou', 'Angel O7'); run(g, () => null, idleOf(0));
  const a = H.find(g, 0, 'm', 'Angel O7');
  const o = trooperOffered(g); return { ok: !o, msg: `Angel pos ${a && a.pos}; Card Trooper offered: ${o} (want false: the ruling keeps the effect; YGOPro resets it on RESET_TURN_SET)` };
});
report('Angel O7: banished temporarily (Interdimensional Matter Transporter) and back, the effect stays', () => {
  const g = duel({ m: ['Vorse Raider', 'Sangan'], hand: ['Angel O7'], st: ['Interdimensional Matter Transporter'] }, { m: ['Card Trooper'] });
  tribute(g, 'Angel O7', 'Vorse Raider', 'Sangan');
  activate(g, 0, 'Interdimensional Matter Transporter', 'Angel O7'); run(g, () => null, idleOf(0));
  endTurn(g, 0); toIdle(g, 1);
  const back = zone(g, 0, 'm').includes('Angel O7'), o = offered(g, 1, 'Card Trooper');
  return { ok: back && !o, msg: `Angel back: ${back}; Card Trooper offered: ${o} (want false)` };
});

// ---- Ante ----
report('Ante: can\'t activate as the only card in hand; can\'t with opponent\'s hand empty; can otherwise (control)', () => {
  const g1 = duel({ hand: ['Ante'] }, { hand: ['Vorse Raider'] }); toIdle(g1); const o1 = offered(g1, 0, 'Ante');
  const g2 = duel({ hand: ['Ante', 'Vorse Raider'] }, {}); toIdle(g2); const o2 = offered(g2, 0, 'Ante');
  const g3 = duel({ hand: ['Ante', 'Vorse Raider'] }, { hand: ['Sangan'] }); toIdle(g3); const o3 = offered(g3, 0, 'Ante');
  return { ok: !o1 && !o2 && o3, msg: `only card: ${o1} (want false); opp empty: ${o2} (want false); normal: ${o3} (want true)` };
});

// ---- Appropriate ----
report('Appropriate: opponent draws outside the Draw Phase (Pot of Greed), you draw 2; with 2 face-up, 4', () => {
  const g = duel({ st: [{ n: 'Appropriate', pos: 'up' }] }, { hand: ['Pot of Greed'] }, 1);
  const h0 = g.p[0].hand.length; activate(g, 1, 'Pot of Greed'); run(g, () => null, idleOf(1));
  const d1 = g.p[0].hand.length - h0;
  const g2 = duel({ st: [{ n: 'Appropriate', pos: 'up' }, { n: 'Appropriate', pos: 'up' }] }, { hand: ['Pot of Greed'] }, 1);
  const h2 = g2.p[0].hand.length; activate(g2, 1, 'Pot of Greed'); run(g2, () => null, idleOf(1));
  const d2 = g2.p[0].hand.length - h2;
  return { ok: d1 === 2 && d2 === 4, msg: `one Appropriate: drew ${d1} (want 2); two: drew ${d2} (want 4)` };
});

// ---- Armor Exe ----
report('Armor Exe: can\'t attack the turn it is Normal Summoned (control)', () => {
  const g = duel({ hand: ['Armor Exe'] }, {}); toIdle(g); E.act(g, [optKey(g, 'ns:', 'Armor Exe')]); run(g, g => g.prompt.type === 'choose' ? [g.prompt.opts[0].key] : null, idleOf(0));
  toBattle(g); const a = atkOpts(g); return { ok: !a.some(x => x.startsWith('Armor Exe')), msg: `attacks [${a}] (want none from Armor Exe)` };
});
report('Armor Exe: Summoned, Book of Moon, then Book of Taiyou, it CAN attack', () => {
  const g = duel({ hand: ['Armor Exe', 'Book of Moon', 'Book of Taiyou'] }, {}); toIdle(g); E.act(g, [optKey(g, 'ns:', 'Armor Exe')]); run(g, () => null, idleOf(0));
  activate(g, 0, 'Book of Moon', 'Armor Exe'); run(g, () => null, idleOf(0));
  activate(g, 0, 'Book of Taiyou', 'Armor Exe'); run(g, () => null, idleOf(0));
  toBattle(g); const a = atkOpts(g); return { ok: a.some(x => x.startsWith('Armor Exe')), msg: `attacks [${a}] (want Armor Exe)` };
});
report('Armor Exe: Summoned while Skill Drain is face-up, it CAN attack', () => {
  const g = duel({ hand: ['Armor Exe'], st: [{ n: 'Skill Drain', pos: 'up' }] }, {}); toIdle(g); E.act(g, [optKey(g, 'ns:', 'Armor Exe')]); run(g, () => null, idleOf(0));
  toBattle(g); const a = atkOpts(g); return { ok: a.some(x => x.startsWith('Armor Exe')), msg: `attacks [${a}] (want Armor Exe)` };
});

// ---- Atomic Firefly ----
report('Atomic Firefly: face-up when attacked and destroyed, attacker\'s controller takes 1000', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Atomic Firefly', pos: 'atk' }] });
  toBattle(g); declare(g, 'Vorse Raider', 'Atomic Firefly'); run(g, () => null, idleOf(0));
  return { ok: g.p[0].lp === 7000, msg: `A LP ${g.p[0].lp} (want 7000)` };
});
report('Atomic Firefly: face-down when attacked, no damage', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Atomic Firefly', pos: 'set' }] });
  toBattle(g); const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Vorse Raider'); E.act(g, [o.key]);
  if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  run(g, () => null, idleOf(0));
  return { ok: g.p[0].lp === 8000 && zone(g, 1, 'gy').includes('Atomic Firefly'), msg: `A LP ${g.p[0].lp} (want 8000); Firefly in GY ${zone(g, 1, 'gy').includes('Atomic Firefly')}` };
});

// ---- Berserk Gorilla ----
report('Berserk Gorilla: face-down, attacked and flipped to face-up Defense, destroyed after damage calculation', () => {
  const g = duel({ m: ['Sangan'] }, { m: [{ n: 'Berserk Gorilla', pos: 'set' }] });
  toBattle(g); const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Sangan'); E.act(g, [o.key]);
  if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  run(g, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Berserk Gorilla'), msg: `B field [${zone(g, 1, 'm')}], B GY [${zone(g, 1, 'gy')}] (want Gorilla in GY)` };
});

// ---- Big Bang Shot ----
report('Big Bang Shot: equipped monster flipped face-down (Book of Moon), BBS goes to GY and the monster is NOT banished', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Big Bang Shot', 'Book of Moon'] }, {});
  activate(g, 0, 'Big Bang Shot', 'Vorse Raider'); run(g, () => null, idleOf(0));
  if (!zone(g, 0, 'st').includes('Big Bang Shot')) return { ok: false, msg: 'BBS not equipped: ' + H.show(g) };
  activate(g, 0, 'Book of Moon', 'Vorse Raider'); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'm').includes('Vorse Raider') && zone(g, 0, 'gy').includes('Big Bang Shot'), msg: `A field [${zone(g, 0, 'm')}], GY [${zone(g, 0, 'gy')}], banished [${zone(g, 0, 'ban')}]` };
});

// ---- Black Tyranno ----
report('Black Tyranno: direct attack only when the opponent has only Defense Position monsters (face-down ok) and no Spell/Trap', () => {
  const t = (b) => { const g = duel({ m: ['Black Tyranno'] }, b); toBattle(g); return g.prompt.opts.some(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Black Tyranno' && /direct/i.test(o.label || '')); };
  const a = t({ m: [{ n: 'Sangan', pos: 'set' }] }), b = t({ m: [{ n: 'Sangan', pos: 'def' }], st: ['Mystical Space Typhoon'] }), c = t({ m: [{ n: 'Sangan', pos: 'atk' }] });
  return { ok: a && !b && !c, msg: `only face-down: ${a} (want true); +S/T: ${b} (want false); Attack Position: ${c} (want false)` };
});

// ---- Blade Knight ----
report('Blade Knight (only monster) destroys a Flip monster (Man-Eater Bug): its Flip Effect is negated', () => {
  const g = duel({ m: ['Blade Knight'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  toBattle(g); const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Blade Knight'); E.act(g, [o.key]);
  if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 1 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Blade Knight')?.key || g.prompt.opts[0].key] : (g.prompt.type === 'yesno' && g.prompt.p === 1 ? ['y'] : null), idleOf(0));
  return { ok: zone(g, 0, 'm').includes('Blade Knight'), msg: `A field [${zone(g, 0, 'm')}] (want Blade Knight to survive); B GY [${zone(g, 1, 'gy')}]` };
});
report('Two Blade Knights: neither negates, Man-Eater Bug\'s Flip Effect resolves (control)', () => {
  const g = duel({ m: ['Blade Knight', 'Blade Knight'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  toBattle(g); const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Blade Knight'); E.act(g, [o.key]);
  if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 1 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Blade Knight')?.key || g.prompt.opts[0].key] : (g.prompt.type === 'yesno' && g.prompt.p === 1 ? ['y'] : null), idleOf(0));
  const n = zone(g, 0, 'm').filter(x => x === 'Blade Knight').length;
  return { ok: n === 1, msg: `Blade Knights left ${n} (want 1)` };
});

// ---- Blindly Loyal Goblin ----
report('Blindly Loyal Goblin: Change of Heart can\'t take it; can take another monster (control)', () => {
  const g1 = duel({ hand: ['Change of Heart'] }, { m: ['Blindly Loyal Goblin'] }); toIdle(g1); const o1 = offered(g1, 0, 'Change of Heart');
  const g2 = duel({ hand: ['Change of Heart'] }, { m: ['Vorse Raider'] }); toIdle(g2); const o2 = offered(g2, 0, 'Change of Heart');
  return { ok: !o1 && o2, msg: `vs Goblin: ${o1} (want false); vs Vorse: ${o2} (want true)` };
});

// ---- Blast with Chain ----
report('Blast with Chain: chained to MST targeting it, it still equips and its destroy effect activates', () => {
  const g = duel({ m: ['Vorse Raider'], st: ['Blast with Chain'] }, { hand: ['Mystical Space Typhoon'], m: ['Sangan'] }, 1);
  activate(g, 1, 'Mystical Space Typhoon', 'Blast with Chain');
  let chained = false;
  for (let i = 0; i < 6 && g.prompt && !chained; i++) { if (g.prompt.p === 0 && offered(g, 0, 'Blast with Chain')) { E.act(g, [actKey(g, 'Blast with Chain')]); if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider'); chained = true; break; } E.act(g, dflt(g)); }
  if (!chained) return { ok: false, msg: 'A could not chain Blast with Chain: ' + H.show(g) };
  const seen = []; run(g, g => { if (g.prompt.p === 0) { seen.push(H.show(g).slice(0, 200)); if (g.prompt.type === 'yesno') return ['y']; if (g.prompt.type === 'pick' && g.prompt.opts.some(o => H.name(g, o.u) === 'Sangan')) return [g.prompt.opts.find(o => H.name(g, o.u) === 'Sangan').key]; } return null; }, idleOf(1));
  return { ok: zone(g, 1, 'gy').includes('Sangan'), msg: `B GY [${zone(g, 1, 'gy')}] (want Sangan destroyed by Blast with Chain); A GY [${zone(g, 0, 'gy')}]` };
});

// ---- Butterfly Dagger - Elma ----
const elmaBoard = () => ({ m: ['Vorse Raider'], hand: ['Butterfly Dagger - Elma', 'Pot of Greed'] });
const equipElma = g => { activate(g, 0, 'Butterfly Dagger - Elma', 'Vorse Raider'); run(g, () => null, idleOf(0)); if (!zone(g, 0, 'st').includes('Butterfly Dagger - Elma')) throw new Error('Elma not equipped: ' + H.show(g)); };
report('Butterfly Dagger - Elma: destroyed by MST on its own, it can return to hand (control)', () => {
  const g = duel(elmaBoard(), { st: ['Mystical Space Typhoon'] }); equipElma(g);
  endTurn(g, 0); toIdle(g, 1); E.act(g, [actKey(g, 'Mystical Space Typhoon')]); if (g.prompt.type === 'pick') pickName(g, 'Butterfly Dagger - Elma');
  const s = watch(g, 0, ['Butterfly Dagger - Elma'], idleOf(1)); return { ok: !!s['Butterfly Dagger - Elma'], msg: `Elma offered: ${!!s['Butterfly Dagger - Elma']} (want true)` };
});
report('Butterfly Dagger - Elma: destroyed by MST at Chain Link 2 (to Pot of Greed), it misses the timing', () => {
  const g = duel(elmaBoard(), { st: ['Mystical Space Typhoon'] }); equipElma(g);
  E.act(g, [actKey(g, 'Pot of Greed')]);
  let chained = false;
  for (let i = 0; i < 6 && g.prompt && !chained; i++) { if (g.prompt.p === 1 && offered(g, 1, 'Mystical Space Typhoon')) { E.act(g, [actKey(g, 'Mystical Space Typhoon')]); if (g.prompt.type === 'pick') pickName(g, 'Butterfly Dagger - Elma'); chained = true; break; } E.act(g, dflt(g)); }
  if (!chained) return { ok: false, msg: 'B could not chain MST: ' + H.show(g) };
  const s = watch(g, 0, ['Butterfly Dagger - Elma'], idleOf(0)); return { ok: !s['Butterfly Dagger - Elma'], msg: `Elma offered: ${!!s['Butterfly Dagger - Elma']} (want false)` };
});
report('Butterfly Dagger - Elma: equipped monster destroyed (Fissure), Elma can\'t return', () => {
  const g = duel(elmaBoard(), { hand: ['Fissure'] }); equipElma(g);
  endTurn(g, 0); toIdle(g, 1); E.act(g, [actKey(g, 'Fissure')]);
  const s = watch(g, 0, ['Butterfly Dagger - Elma'], idleOf(1)); return { ok: !s['Butterfly Dagger - Elma'] && zone(g, 0, 'gy').includes('Butterfly Dagger - Elma'), msg: `Elma offered: ${!!s['Butterfly Dagger - Elma']} (want false); A GY [${zone(g, 0, 'gy')}]` };
});

// ---- B.E.S. Crystal Core ----
report('B.E.S. Crystal Core with no counters attacks: destroyed at the end of the Damage Step', () => {
  const g = duel({ m: ['B.E.S. Crystal Core'] }, { m: ['Sangan'] });
  toBattle(g); declare(g, 'B.E.S. Crystal Core', 'Sangan'); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'gy').includes('B.E.S. Crystal Core'), msg: `A field [${zone(g, 0, 'm')}], GY [${zone(g, 0, 'gy')}]` };
});

// ---- Card of Safe Return ----
report('Card of Safe Return: opponent Monster Reborns a monster from your GY, you draw', () => {
  const g = duel({ st: [{ n: 'Card of Safe Return', pos: 'up' }], gy: ['Vorse Raider'] }, { hand: ['Monster Reborn'] }, 1);
  const h = g.p[0].hand.length; activate(g, 1, 'Monster Reborn', 'Vorse Raider');
  run(g, g => g.prompt.p === 0 && (g.prompt.type === 'yesno' || offered(g, 0, 'Card of Safe Return')) ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Card of Safe Return')]) : null, idleOf(1));
  return { ok: g.p[0].hand.length === h + 1 && zone(g, 1, 'm').includes('Vorse Raider'), msg: `A drew ${g.p[0].hand.length - h} (want 1); B field [${zone(g, 1, 'm')}]` };
});

// ---- Brain Golem ----
report('Brain Golem: a LIGHT monster\'s effect that activates in the GY (Shining Angel) is not negated', () => {
  const g = duel({ m: ['Brain Golem'] }, { m: [{ n: 'Shining Angel', pos: 'atk' }], deckTop: ['Shining Angel', ...filler] });
  toBattle(g); declare(g, 'Brain Golem', 'Shining Angel');
  const s = watch(g, 1, ['Shining Angel'], idleOf(0), { 'Shining Angel': 1 });
  return { ok: !!s['Shining Angel'], msg: `Shining Angel trigger offered: ${!!s['Shining Angel']} (want true); B field [${zone(g, 1, 'm')}]` };
});

console.log(`\n${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
