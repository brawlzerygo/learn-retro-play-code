// Edison card rulings, batch 27 (play/.audit/edison-rules/batch-27.json, edisonformat.com card rulings): Forbidden Chalice to Interdimensional Matter Transporter.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-27.mjs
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
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n); if (!o) throw new Error(`no act ${n}: ` + H.show(g)); return o.key; };
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const watch = (g, p, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };
// declare an attack with attacker a on target t (null = direct)
const attack = (g, a, t) => { E.act(g, [opt(g, 'atk', a).key]); if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { const o = t ? g.prompt.opts.find(o => nm(g, o.u) === t) : g.prompt.opts[0]; E.act(g, [o.key]); } };
const yes = g => g.prompt.type === 'yesno' ? ['y'] : null;

// ---------------------------------------------------------------- Forbidden Chalice
report('Forbidden Chalice #5-6: a Chalice-negated Sangan still activates in the GY', () => {
  const g = start(duel({ hand: ['Forbidden Chalice'], m: ['Vorse Raider'] }, { m: ['Sangan'], deckTop: ['Sangan', 'Mystic Tomato', ...filler] }));
  E.act(g, [actKey(g, 'Forbidden Chalice')]); run(g, pickPref(['Sangan']), idle0);
  toBattle(g); attack(g, 'Vorse Raider', 'Sangan');
  const saw = watch(g, 1, 'Sangan', null, idle0) || g.log.some(l => /B activated Sangan/.test(l));
  return { ok: saw && names(g, 1, 'hand').includes('Sangan'), msg: `Sangan's GY effect activated ${saw} (want true); B hand ${names(g, 1, 'hand')}` };
});

// ---------------------------------------------------------------- Fusion Sword Murasame Blade
report('Fusion Sword Murasame Blade #5: an equipped Murasame survives Mystical Space Typhoon', () => {
  const g = start(duel({ hand: ['Fusion Sword Murasame Blade'], m: ['Marauding Captain'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Fusion Sword Murasame Blade')]); run(g, pickPref(['Marauding Captain']), idle0);
  // end the turn; B activates MST in its own Main Phase on the Blade
  let used = false;
  run(g, g => { const p = g.prompt; if (p.p === 1 && offered(g, 1, 'Mystical Space Typhoon') && !used) { used = true; return [actKey(g, 'Mystical Space Typhoon')]; } if (p.type === 'pick' && p.p === 1) return pickPref(['Fusion Sword Murasame Blade'])(g); if (p.type === 'idle' && p.p === 0) return [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key]; return null; }, g => used && g.prompt.type === 'idle' && g.prompt.p === 1, 120);
  const st = names(g, 0, 'st');
  return { ok: used && st.includes('Fusion Sword Murasame Blade'), msg: `MST used ${used}; A S/T ${st} (want Blade still there)` };
});

// ---------------------------------------------------------------- Gale Dogra
report('Gale Dogra #1: a monster it sends from the Extra Deck can’t be revived by Monster Reborn', () => {
  const g = start(duel({ m: ['Gale Dogra'], extra: ['Stardust Dragon'], hand: ['Monster Reborn'] }, {}));
  E.act(g, [actKey(g, 'Gale Dogra')]); run(g, pickPref(['Stardust Dragon']), idle0);
  const inGy = names(g, 0, 'gy').includes('Stardust Dragon');
  const o = offered(g, 0, 'Monster Reborn');
  return { ok: inGy && !o, msg: `Stardust in GY ${inGy}; Monster Reborn offered ${o} (want false)` };
});
report('Gale Dogra control: Monster Reborn revives a properly Summoned Synchro that was destroyed', () => {
  const g = start(duel({ hand: ['Monster Reborn', 'Dark Hole'], m: ['Stardust Dragon'] }, {}));
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, null, idle0);
  const o = offered(g, 0, 'Monster Reborn');
  return { ok: o, msg: `Stardust in GY ${names(g, 0, 'gy').includes('Stardust Dragon')}; Monster Reborn offered ${o} (want true)` };
});

// ---------------------------------------------------------------- Giant Kozaky
report('Giant Kozaky #3: a face-down Giant Kozaky destroyed by Dark Hole deals no damage', () => {
  const g = start(duel({ hand: ['Dark Hole'] }, { m: [{ n: 'Giant Kozaky', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, null, idle0);
  return { ok: names(g, 1, 'gy').includes('Giant Kozaky') && g.p[1].lp === 8000, msg: `B GY ${names(g, 1, 'gy')}; B LP ${g.p[1].lp} (want 8000)` };
});
report('Giant Kozaky control: a face-up Giant Kozaky destroyed by Dark Hole deals 2500 (its original ATK) to its controller', () => {
  const g = start(duel({ hand: ['Dark Hole'], m: ['Kozaky'] }, { m: ['Giant Kozaky'] }));
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, null, idle0);
  return { ok: g.p[1].lp === 5500, msg: `B LP ${g.p[1].lp} (want 5500)` };
});
report('Giant Kozaky #4: a face-down Giant Kozaky attacked and destroyed deals no damage', () => {
  // the attacker must beat Kozaky's 2400 DEF so the battle destroys it (Cyber Dragon's 2100 didn't; Zack OK'd the fix 2026-12-01)
  const g = start(duel({ m: ['Blue-Eyes White Dragon'] }, { m: [{ n: 'Giant Kozaky', pos: 'set' }] }));
  toBattle(g); attack(g, 'Blue-Eyes White Dragon', 'Giant Kozaky'); run(g, null, idle0);
  return { ok: names(g, 1, 'gy').includes('Giant Kozaky') && g.p[1].lp === 8000, msg: `B GY ${names(g, 1, 'gy')}; B LP ${g.p[1].lp} (want 8000)` };
});
report('Giant Kozaky #4: a face-down Giant Kozaky attacked and not destroyed (no Kozaky) is then destroyed and deals 2500', () => {
  const g = start(duel({ m: ['Mystic Tomato'] }, { m: [{ n: 'Giant Kozaky', pos: 'set' }] }));
  toBattle(g); attack(g, 'Mystic Tomato', 'Giant Kozaky'); run(g, null, idle0);
  return { ok: names(g, 1, 'gy').includes('Giant Kozaky') && g.p[1].lp === 5500, msg: `B GY ${names(g, 1, 'gy')}; B LP ${g.p[1].lp} (want 5500)` };
});

// ---------------------------------------------------------------- Granadora
report('Granadora #2: a face-down Granadora destroyed costs its owner 2000', () => {
  const g = start(duel({ hand: ['Dark Hole'] }, { m: [{ n: 'Granadora', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, null, idle0);
  return { ok: g.p[1].lp === 6000, msg: `B LP ${g.p[1].lp} (want 6000)` };
});

// ---------------------------------------------------------------- Ground Spider
report('Ground Spider #3-5: when the opponent Normal Summons, it can switch that monster to Defense Position', () => {
  const g = start(duel({ hand: ['Vorse Raider'] }, { m: [{ n: 'Ground Spider', pos: 'def' }] }));
  E.act(g, [opt(g, 'ns:', 'Vorse Raider').key]);
  const saw = watch(g, 1, 'Ground Spider', g => offered(g, 1, 'Ground Spider') ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Ground Spider')]) : null, idle0);
  const v = H.find(g, 0, 'm', 'Vorse Raider');
  return { ok: saw && v && /def|fd|DEF/i.test(String(v.pos)), msg: `B offered Ground Spider ${saw}; Vorse pos ${v && v.pos} (want defense)` };
});

// ---------------------------------------------------------------- Gyroid
report('Gyroid #1: the first battle doesn’t destroy it, the second in the same turn does', () => {
  const g = start(duel({ m: ['Vorse Raider', 'Cyber Dragon'] }, { m: ['Gyroid'] }));
  toBattle(g); attack(g, 'Vorse Raider', 'Gyroid'); run(g, null, idle0);
  const after1 = names(g, 1, 'm').includes('Gyroid');
  attack(g, 'Cyber Dragon', 'Gyroid'); run(g, null, idle0);
  const after2 = names(g, 1, 'gy').includes('Gyroid');
  return { ok: after1 && after2, msg: `after 1st attack on field ${after1}; after 2nd in GY ${after2} (want both true)` };
});

// ---------------------------------------------------------------- Gorgon's Eye
report('Gorgon’s Eye #5: a Defense Position Flip monster attacked has its Flip effect negated', () => {
  const g = start(duel({ m: ['Vorse Raider'], st: [{ n: "Gorgon's Eye", pos: 'set' }] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] }));
  E.act(g, [actKey(g, "Gorgon's Eye")]); run(g, null, idle0);
  toBattle(g); attack(g, 'Vorse Raider', 'Man-Eater Bug');
  run(g, g => g.prompt.p === 1 && g.prompt.type === 'yesno' ? ['y'] : pickPref(['Vorse Raider'])(g), idle0);
  return { ok: names(g, 0, 'm').includes('Vorse Raider'), msg: `A field ${names(g, 0, 'm')}; A GY ${names(g, 0, 'gy')} (want Vorse alive)` };
});
report('Gorgon’s Eye control: without it, the attacked Man-Eater Bug destroys Vorse Raider', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] }));
  toBattle(g); attack(g, 'Vorse Raider', 'Man-Eater Bug');
  run(g, g => g.prompt.p === 1 && g.prompt.type === 'yesno' ? ['y'] : pickPref(['Vorse Raider'])(g), idle0);
  return { ok: names(g, 0, 'gy').includes('Vorse Raider'), msg: `A GY ${names(g, 0, 'gy')} (want Vorse)` };
});
report('Gorgon’s Eye #1: Sangan destroyed in Defense Position still activates in the GY', () => {
  const g = start(duel({ m: ['Vorse Raider'], st: [{ n: "Gorgon's Eye", pos: 'set' }] }, { m: [{ n: 'Sangan', pos: 'def' }], deckTop: ['Sangan', ...filler] }));
  E.act(g, [actKey(g, "Gorgon's Eye")]); run(g, null, idle0);
  toBattle(g); attack(g, 'Vorse Raider', 'Sangan');
  const saw = watch(g, 1, 'Sangan', null, idle0) || g.log.some(l => /B activated Sangan/.test(l));
  return { ok: saw && names(g, 1, 'hand').includes('Sangan'), msg: `Sangan's GY effect activated ${saw} (want true); B hand ${names(g, 1, 'hand')}` };
});

// ---------------------------------------------------------------- Hand Destruction
report('Hand Destruction control: offered with 2 other cards in hand and 2+ in each Deck', () => {
  const g = start(duel({ hand: ['Hand Destruction', 'Mystic Tomato', 'Sangan'] }, { hand: ['Sangan', 'Sangan'] }));
  return { ok: offered(g, 0, 'Hand Destruction'), msg: `offered ${offered(g, 0, 'Hand Destruction')} (want true)` };
});
report('Hand Destruction #9: can’t be activated when the opponent has fewer than 2 cards in Deck', () => {
  const g = start(duel({ hand: ['Hand Destruction', 'Mystic Tomato', 'Sangan'] }, { hand: ['Sangan', 'Sangan'], deckTop: ['Mystic Tomato'] }));
  const o = offered(g, 0, 'Hand Destruction');
  return { ok: !o, msg: `offered with B at 1 card in Deck ${o} (want false)` };
});
report('Hand Destruction #11: can’t be activated with only 1 other card in hand', () => {
  const g = start(duel({ hand: ['Hand Destruction', 'Mystic Tomato'] }, { hand: ['Sangan', 'Sangan'] }));
  const o = offered(g, 0, 'Hand Destruction');
  return { ok: !o, msg: `offered with 1 other card in hand ${o} (want false)` };
});
// Decided (Zack, 2026-12-01): one archive line allows activating it with the opponent at 1 card (it then does nothing); the archive's
// own "can't activate" list doesn't mention it, so the engine stays strict: not offered. Either way nothing is sent or drawn.
report('Hand Destruction #7 (decided: kept strict): not offered when the opponent has under 2 cards in hand', () => {
  const g = start(duel({ hand: ['Hand Destruction', 'Mystic Tomato', 'Sangan'] }, { hand: ['Sangan'] }));
  const o = offered(g, 0, 'Hand Destruction');
  return { ok: !o, msg: `offered ${!!o} with B at 1 card in hand (want false)` };
});

// ---------------------------------------------------------------- Herald of Creation
report('Herald of Creation #5: can’t activate with no Level 7+ in the GY, even if you could discard one', () => {
  const g = start(duel({ m: ['Herald of Creation'], hand: ['Dark Armed Dragon'] }, {}));
  const o = offered(g, 0, 'Herald of Creation');
  return { ok: !o, msg: `offered ${o} (want false)` };
});
report('Herald of Creation control: offered with a Level 7 in the GY', () => {
  const g = start(duel({ m: ['Herald of Creation'], hand: ['Mystic Tomato'], gy: ['Dark Armed Dragon'] }, {}));
  return { ok: offered(g, 0, 'Herald of Creation'), msg: `offered ${offered(g, 0, 'Herald of Creation')} (want true)` };
});

// ---------------------------------------------------------------- Hero Barrier
report('Hero Barrier #2: can be activated against an attack with no Elemental HERO (does nothing)', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { st: [{ n: 'Hero Barrier', pos: 'set' }] }));
  toBattle(g); attack(g, 'Vorse Raider', null);
  const saw = watch(g, 1, 'Hero Barrier', null, idle0);
  return { ok: saw, msg: `B offered Hero Barrier with no HERO ${saw} (want true, ruling #2); B LP ${g.p[1].lp}` };
});
report('Hero Barrier control: with a face-up Elemental HERO it negates the attack', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Elemental HERO Stratos', pos: 'def' }], st: [{ n: 'Hero Barrier', pos: 'set' }] }));
  toBattle(g); attack(g, 'Vorse Raider', 'Elemental HERO Stratos');
  const saw = watch(g, 1, 'Hero Barrier', g => offered(g, 1, 'Hero Barrier') ? [actKey(g, 'Hero Barrier')] : null, idle0);
  return { ok: saw && names(g, 1, 'm').includes('Elemental HERO Stratos'), msg: `offered ${saw}; Stratos alive ${names(g, 1, 'm').includes('Elemental HERO Stratos')}` };
});
report('Hero Barrier #1: activated in the opponent’s Main Phase, it negates their first attack', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Elemental HERO Stratos', pos: 'def' }], st: [{ n: 'Hero Barrier', pos: 'set' }] }));
  // A enters the Battle Phase: B gets a window at the start of the Battle Phase (before any attack)
  H.pick(g, /Battle/, 0);
  let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Hero Barrier')) { used = true; return [actKey(g, 'Hero Barrier')]; } return null; }, idle0);
  if (!used) return { ok: false, msg: 'B never offered Hero Barrier before an attack (ruling #1 lets it be activated before attacks)' };
  if (!opt(g, 'atk', 'Vorse Raider') && opt(g, 'bp')) { H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); }
  if (!opt(g, 'atk', 'Vorse Raider')) return { ok: false, msg: 'no attack offered after Hero Barrier resolved: ' + H.show(g) + ' | ' + g.log.slice(-5).join(' / ') };
  attack(g, 'Vorse Raider', 'Elemental HERO Stratos'); run(g, null, idle0);
  return { ok: names(g, 1, 'm').includes('Elemental HERO Stratos'), msg: `Stratos alive after the first attack ${names(g, 1, 'm').includes('Elemental HERO Stratos')} (want true)` };
});

// ---------------------------------------------------------------- Hysteric Fairy
report('Hysteric Fairy #1: it can Tribute itself as part of the cost', () => {
  const g = start(duel({ m: ['Hysteric Fairy', 'Mystic Tomato'] }, {}));
  E.act(g, [actKey(g, 'Hysteric Fairy')]); run(g, pickPref(['Hysteric Fairy', 'Mystic Tomato']), idle0);
  return { ok: g.p[0].lp === 9000 && names(g, 0, 'gy').includes('Hysteric Fairy'), msg: `A LP ${g.p[0].lp}; A GY ${names(g, 0, 'gy')} (want 9000, Fairy in GY)` };
});

// ---------------------------------------------------------------- Imperial Order
report('Imperial Order #5: Spell Cards can still be activated, but their effects are negated', () => {
  const g = start(duel({ hand: ['Pot of Greed'] }, { st: [{ n: 'Imperial Order', pos: 'up' }] }));
  const o = offered(g, 0, 'Pot of Greed');
  if (!o) return { ok: false, msg: 'Pot of Greed not offered under Imperial Order' };
  E.act(g, [actKey(g, 'Pot of Greed')]); run(g, null, idle0);
  return { ok: g.p[0].hand.length === 0 && names(g, 0, 'gy').includes('Pot of Greed'), msg: `A hand ${names(g, 0, 'hand')} (want empty, no draw)` };
});

// ---------------------------------------------------------------- Imprisoned Queen Archfiend
report('Imprisoned Queen Archfiend #2: at exactly 1000 LP the maintenance can’t be paid, so it is destroyed', () => {
  const g = start(duel({ m: ['Imprisoned Queen Archfiend'], lp: 1000 }, {}));
  run(g, g => g.prompt.type === 'idle' ? [g.prompt.opts.find(o => o.key === 'end') ? 'end' : g.prompt.opts[0].key] : (g.prompt.type === 'yesno' ? ['y'] : null), g => g.turnNo >= 3 && idle0(g), 80);
  return { ok: names(g, 0, 'gy').includes('Imprisoned Queen Archfiend') && g.p[0].lp === 1000, msg: `turn ${g.turnNo}; A field ${names(g, 0, 'm')}; A LP ${g.p[0].lp} (want destroyed, LP 1000)` };
});

// ---------------------------------------------------------------- Infernal Incinerator
report('Infernal Incinerator #2: can’t be Normal Summoned with no other card to discard', () => {
  const g = start(duel({ hand: ['Infernal Incinerator'], m: ['Cyber Dragon'] }, {}));
  const o = opt(g, 'ns:', 'Infernal Incinerator') || opt(g, 'set:', 'Infernal Incinerator');
  return { ok: !o, msg: `Summon/Set offered ${!!o} (want false)` };
});
report('Infernal Incinerator control: Normal Summon offered with another card in hand', () => {
  const g = start(duel({ hand: ['Infernal Incinerator', 'Mystic Tomato'], m: ['Cyber Dragon'] }, {}));
  const o = opt(g, 'ns:', 'Infernal Incinerator');
  return { ok: !!o, msg: `Summon offered ${!!o} (want true)` };
});

console.log(bad ? `${bad} FAIL` : 'all ok');
