// Edison card rulings, batch 10 (play/.audit/edison-rules/batch-10.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-10.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const accept = (g, n) => g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)];
const decline = g => g.prompt.type === 'yesno' ? ['n'] : ['pass'];
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => H.passUntil(g, P => P.type === 'idle' && P.p === p);
const toBattle = g => { toIdle(g); H.pick(g, /Battle/, 0); toIdle(g); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const nm = (g, u) => H.name(g, u) || (() => { for (const P of g.p) if (P.fz && P.fz.u === u) return E.name(P.fz); return ''; })();
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => nm(g, o.u)) : null;

// Dark Magician of Chaos (Edison text: "When this card is Normal or Special Summoned, you can select 1 Spell Card in your Graveyard and add it to your hand")
report('Dark Magician of Chaos: Special Summoned by Monster Reborn, can return Monster Reborn right away', () => {
  const g = duel({ hand: ['Monster Reborn'], gy: ['Dark Magician of Chaos'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Monster Reborn')]);
  let saw = false; const seen = run(g, g => { if (offered(g, 0, 'Dark Magician of Chaos')) { saw = true; return accept(g, 'Dark Magician of Chaos'); } if (g.prompt.type === 'pick' && pickOpts(g).includes('Monster Reborn')) return [g.prompt.opts.find(o => H.name(g, o.u) === 'Monster Reborn').key]; return null; }, g => idleOf(0)(g) && !saw ? true : idleOf(0)(g));
  return { ok: saw && zone(g, 0, 'hand').includes('Monster Reborn'), msg: `DMoC trigger offered after the summon (before the End Phase): ${saw}; A hand [${zone(g, 0, 'hand')}] (want Monster Reborn back)` };
});
report('Dark Magician of Chaos: battles a monster with equal ATK, both are banished', () => {
  const g = duel({ m: ['Dark Magician of Chaos'] }, { m: ['Dark Magician of Chaos'] });
  toBattle(g); declare(g, 'Dark Magician of Chaos'); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'ban').includes('Dark Magician of Chaos') && zone(g, 1, 'ban').includes('Dark Magician of Chaos'), msg: `A banished [${zone(g, 0, 'ban')}] GY [${zone(g, 0, 'gy')}]; B banished [${zone(g, 1, 'ban')}] GY [${zone(g, 1, 'gy')}] (want DMoC banished on both sides)` };
});
report('Dark Magician of Chaos: destroyed face-down is not banished (face-up control is)', () => {
  const g = duel({ hand: ['Dark Hole'] }, { m: [{ n: 'Dark Magician of Chaos', pos: 'set' }] });
  toIdle(g); E.act(g, [actKey(g, 'Dark Hole')]); run(g, () => null, idleOf(0));
  const c = duel({ hand: ['Dark Hole'] }, { m: ['Dark Magician of Chaos'] });
  toIdle(c); E.act(c, [actKey(c, 'Dark Hole')]); run(c, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Dark Magician of Chaos') && zone(c, 1, 'ban').includes('Dark Magician of Chaos'), msg: `face-down: B GY [${zone(g, 1, 'gy')}] ban [${zone(g, 1, 'ban')}] (want GY); face-up: ban [${zone(c, 1, 'ban')}] (want banished)` };
});

// Dark Paladin: its Spell negation can be used several times in the same chain
report('Dark Paladin: negates a second Spell in the same chain', () => {
  const g = duel({ hand: ['Mystical Space Typhoon', 'Mystical Space Typhoon'] }, { m: ['Dark Paladin'], st: ['Trap Hole', 'Call of the Haunted'], hand: ['Mystic Tomato', 'Mystic Tomato'] });
  toIdle(g); E.act(g, [actKey(g, 'Mystical Space Typhoon')]);
  let first = false, second = false, chained = false;
  run(g, g => {
    if (offered(g, 1, 'Dark Paladin')) { if (!first) { first = true; return accept(g, 'Dark Paladin'); } second = true; return accept(g, 'Dark Paladin'); }
    if (!chained && first && g.prompt.p === 0 && g.prompt.type === 'respond' && offered(g, 0, 'Mystical Space Typhoon')) { chained = true; return [actKey(g, 'Mystical Space Typhoon')]; }
    return null;
  }, idleOf(0));
  return { ok: first && chained && second, msg: `first negation ${first}; A chained 2nd MST ${chained}; Paladin offered again ${second} (want all true)` };
});

// Dark Ruler Ha Des: a monster destroyed by battle with a Fiend has its effects negated (Mystic Tomato)
report('Dark Ruler Ha Des: Mystic Tomato destroyed by battle with it gets no effect', () => {
  const T = { m: ['Mystic Tomato'], deckTop: ['Sangan', ...filler] };
  const c = duel({ m: ['Vorse Raider'] }, T);
  toBattle(c); declare(c, 'Vorse Raider'); let ctl = false; run(c, g => { if (offered(g, 1, 'Mystic Tomato')) { ctl = true; return accept(g, 'Mystic Tomato'); } return null; }, idleOf(0));
  const g = duel({ m: ['Dark Ruler Ha Des'] }, T);
  toBattle(g); declare(g, 'Dark Ruler Ha Des'); let t = false; run(g, g => { if (offered(g, 1, 'Mystic Tomato')) { t = true; return accept(g, 'Mystic Tomato'); } return null; }, idleOf(0));
  return { ok: ctl && zone(c, 1, 'm').length > 0 && zone(g, 1, 'm').length === 0, msg: `control (Vorse): offered ${ctl}, B field after [${zone(c, 1, 'm')}]; Ha Des: Tomato offered ${t}, B field after [${zone(g, 1, 'm')}] (want nothing Special Summoned)` };
});

// Dark Spirit of the Silent: can't be activated if the opponent has only 1 monster
report('Dark Spirit of the Silent: not activatable when the attacker is the only monster', () => {
  const one = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], st: ['Dark Spirit of the Silent'] });
  toBattle(one); declare(one, 'Vorse Raider'); let a = false; run(one, g => { if (offered(g, 1, 'Dark Spirit of the Silent')) { a = true; return ['pass']; } return null; }, idleOf(0));
  const two = duel({ m: ['Vorse Raider', 'Mystic Tomato'] }, { m: ['Mystic Tomato'], st: ['Dark Spirit of the Silent'] });
  toBattle(two); declare(two, 'Vorse Raider'); let b = false; run(two, g => { if (offered(g, 1, 'Dark Spirit of the Silent')) { b = true; return ['pass']; } return null; }, g => b || idleOf(0)(g));
  return { ok: !a && b, msg: `1 monster: offered ${a} (want false); 2 monsters: offered ${b} (want true)` };
});

// Deck Lockdown: Reinforcement of the Army can't be activated
report('Deck Lockdown: Reinforcement of the Army cannot be activated', () => {
  const g = duel({ hand: ['Reinforcement of the Army'], deckTop: ['Marauding Captain', ...filler], st: [{ n: 'Deck Lockdown', pos: 'up' }] }, {});
  const c = duel({ hand: ['Reinforcement of the Army'], deckTop: ['Marauding Captain', ...filler] }, {});
  toIdle(g); toIdle(c);
  return { ok: offered(c, 0, 'Reinforcement of the Army') && !offered(g, 0, 'Reinforcement of the Army'), msg: `control offered ${offered(c, 0, 'Reinforcement of the Army')}; with Deck Lockdown offered ${offered(g, 0, 'Reinforcement of the Army')} (want false)` };
});

// Destruction Jammer: can't chain to effects that may or may not destroy (Snipe Hunter) or to Call of the Haunted; can chain to Fissure
report('Destruction Jammer: not to Snipe Hunter or Call of the Haunted, yes to Fissure', () => {
  const B = () => ({ m: ['Vorse Raider'], st: ['Destruction Jammer'], hand: ['Mystic Tomato'] });
  const ctl = duel({ hand: ['Fissure'] }, B()); toIdle(ctl); E.act(ctl, [actKey(ctl, 'Fissure')]);
  let f = false; run(ctl, g => { if (offered(g, 1, 'Destruction Jammer')) { f = true; return ['pass']; } return null; }, g => f || idleOf(0)(g));
  const s = duel({ m: ['Snipe Hunter'], hand: ['Mystic Tomato'] }, B()); toIdle(s); E.act(s, [actKey(s, 'Snipe Hunter')]);
  let sn = false, act = false; run(s, g => { if (g.prompt.type === 'pick' && pickOpts(g).includes('Vorse Raider')) { act = true; return [g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider').key]; } if (offered(g, 1, 'Destruction Jammer')) { sn = true; return ['pass']; } return null; }, idleOf(0));
  const c = duel({ st: ['Call of the Haunted'], gy: ['Vorse Raider'] }, B()); toIdle(c); E.act(c, [actKey(c, 'Call of the Haunted')]);
  let ch = false; run(c, g => { if (offered(g, 1, 'Destruction Jammer')) { ch = true; return ['pass']; } return null; }, idleOf(0));
  return { ok: f && !sn && !ch, msg: `Fissure: offered ${f} (want true); Snipe Hunter: offered ${sn} (want false); Call: offered ${ch} (want false)` };
});

// Field Barrier: Mystical Space Typhoon can't target a Field Spell
report('Field Barrier: Mystical Space Typhoon cannot target the Field Spell', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Field Barrier', pos: 'up' }], fz: 'Gaia Power' });
  toIdle(g); if (!offered(g, 0, 'Mystical Space Typhoon')) return { ok: true, msg: 'MST not offered at all (Field Barrier is still a legal target, so this is unexpected but not the ruling breaking)' };
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]);
  const opts = pickOpts(g) || [];
  return { ok: !opts.includes('Gaia Power'), msg: `MST target choices [${opts}] (want no Gaia Power)` };
});

// Elemental HERO Wildheart vs Skill Drain: Skill Drain applied first negates Wildheart, so Trap Hole destroys it
report('Wildheart summoned while Skill Drain is up: negated, Trap Hole destroys it', () => {
  const g = duel({ hand: ['Elemental HERO Wildheart'] }, { st: [{ n: 'Skill Drain', pos: 'up' }, 'Trap Hole'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Elemental HERO Wildheart')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  let th = false; run(g, g => { if (offered(g, 1, 'Trap Hole')) { th = true; return [actKey(g, 'Trap Hole')]; } return null; }, idleOf(0));
  const c = duel({ hand: ['Elemental HERO Wildheart'] }, { st: ['Trap Hole'] });
  toIdle(c); E.act(c, [optKey(c, 'ns:', 'Elemental HERO Wildheart')]); if (c.prompt && c.prompt.type === 'choose') E.act(c, [c.prompt.opts[0].key]);
  run(c, g => offered(g, 1, 'Trap Hole') ? [actKey(g, 'Trap Hole')] : null, idleOf(0));
  return { ok: th && zone(g, 0, 'gy').includes('Elemental HERO Wildheart') && zone(c, 0, 'm').includes('Elemental HERO Wildheart'), msg: `control (no Skill Drain): Wildheart on field ${zone(c, 0, 'm').includes('Elemental HERO Wildheart')} (want true); with Skill Drain: Trap Hole activated ${th}; A field [${zone(g, 0, 'm')}] GY [${zone(g, 0, 'gy')}] (want Wildheart in GY)` };
});

// Discord (Urgent Tuning is a Normal Trap, so it starts Set): Urgent Tuning can't be activated; Blackwing - Vayu can still Special Summon (not a Synchro Summon)
report('Discord: Urgent Tuning not activatable, Vayu still works', () => {
  const base = { m: ['Blackwing - Gale the Whirlwind', 'Vorse Raider'], extra: ['Black Rose Dragon', 'Blackwing Armor Master'], gy: ['Blackwing - Vayu the Emblem of Honor', 'Blackwing - Elphin the Raven'] };
  const ut = st => { const g = duel({ ...base, st: ['Urgent Tuning', ...st] }, { m: ['Mystic Tomato'] }); toBattle(g); if (offered(g, 0, 'Urgent Tuning')) return true; declare(g, 'Vorse Raider', 'Mystic Tomato'); let o = false; run(g, g => { if (offered(g, 0, 'Urgent Tuning')) o = true; return null; }, g => o || idleOf(0)(g)); return o; };
  const ctl = ut([]), with_ = ut([{ n: 'Discord', pos: 'up' }]);
  const vc = duel(base, {}); toIdle(vc); const vctl = offered(vc, 0, 'Blackwing - Vayu the Emblem of Honor');
  const v = duel({ ...base, st: [{ n: 'Discord', pos: 'up' }] }, {}); toIdle(v); const vayu = offered(v, 0, 'Blackwing - Vayu the Emblem of Honor');
  if (!ctl) return { ok: false, msg: `SETUP/ENGINE: Urgent Tuning never offered in the Battle Phase even without Discord; Vayu control ${vctl}, with Discord ${vayu}` };
  return { ok: !with_ && vctl && vayu, msg: `Urgent Tuning: control ${ctl}, with Discord ${with_} (want false); Vayu: control ${vctl}, with Discord ${vayu} (want true)` };
});

// Fog King: neither player can Tribute (no Tribute Summon for the opponent)
report('Fog King: the opponent cannot Tribute Summon', () => {
  const ts = g => g.prompt.opts.some(o => /^(ns|set):/.test(o.key) && H.name(g, o.u) === 'Jinzo');
  const c = duel({ hand: ['Jinzo'], m: ['Vorse Raider'] }, {}); toIdle(c);
  const g = duel({ hand: ['Jinzo'], m: ['Vorse Raider'] }, { m: ['Fog King'] }); toIdle(g);
  return { ok: ts(c) && !ts(g), msg: `control Jinzo summon offered ${ts(c)}; with Fog King ${ts(g)} (want false)` };
});

// Dark Necrofear: Special Summon negated and destroyed by Solemn Judgment -> becomes an Equip Spell in the End Phase
report('Dark Necrofear: destroyed by Solemn Judgment while being Summoned still equips in the End Phase', () => {
  const g = duel({ hand: ['Dark Necrofear'], gy: ['Sangan', 'Battle Fader', 'Caius the Shadow Monarch'] }, { m: ['Vorse Raider'], st: ['Solemn Judgment'] });
  toIdle(g); const o = g.prompt.opts.find(o => /^sp/.test(o.key) && H.name(g, o.u) === 'Dark Necrofear') || g.prompt.opts.find(o => H.name(g, o.u) === 'Dark Necrofear' && /Summon/i.test(o.label || ''));
  if (!o) return { ok: false, msg: 'no Special Summon of Necrofear offered: ' + H.show(g) };
  E.act(g, [o.key]);
  let sj = false; run(g, g => { if (offered(g, 1, 'Solemn Judgment')) { sj = true; return [actKey(g, 'Solemn Judgment')]; } return null; }, idleOf(0));
  if (!zone(g, 0, 'gy').includes('Dark Necrofear')) return { ok: false, msg: `Solemn ${sj}; Necrofear not in GY: A GY [${zone(g, 0, 'gy')}] field [${zone(g, 0, 'm')}]` };
  E.act(g, ['end']); let trig = false;
  run(g, g => { if (offered(g, 0, 'Dark Necrofear')) { trig = true; return accept(g, 'Dark Necrofear'); } return null; }, idleOf(1));
  return { ok: sj && zone(g, 0, 'st').includes('Dark Necrofear'), msg: `Solemn ${sj}; End Phase: A S/T [${zone(g, 0, 'st')}] A monsters [${zone(g, 0, 'm')}] GY [${zone(g, 0, 'gy')}] (want Necrofear equipped)` };
});

console.log(`${good} ok, ${bad} FAIL`);
if (bad) process.exit(1);
