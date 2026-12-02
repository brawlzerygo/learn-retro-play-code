// Goat card rulings batch 15 (play/.audit/goat-rules/batch-15.json, goatformat.com Individual Card Rulings, The Agent of Wisdom - Mercury to Tyrant Dragon):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-15.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
// answer every prompt until stop(g); hook(g) may act on a prompt (return true) or leave it to the default
const run = (g, stop, hook = () => false, n = 80) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (!hook(g)) dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const idleB = g => g.prompt.type === 'idle' && g.prompt.p === 1;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const stNames = (g, p) => g.p[p].st.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const toBattle = g => { if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) { H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); } };
const attack = (g, n, tgt) => {
  toBattle(g);
  if (!tgt) { const d = g.prompt.opts.find(o => o.key.startsWith('atk') && o.key.endsWith(':d') && H.name(g, o.u) === n); if (!d) throw new Error('no direct attack: ' + H.show(g)); E.act(g, [d.key]); return; }
  const o = g.prompt.opts.find(o => o.key.startsWith('atk') && !o.key.endsWith(':d') && H.name(g, o.u) === n); if (!o) throw new Error('no attack: ' + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) pickName(g, tgt);
};
const endTurn = g => { if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else E.act(g, [g.prompt.opts.find(o => /end/i.test(o.key)).key]); };
const atkOf = (g, p, n) => { const c = g.p[p].m.find(c => c && E.name(c) === n); return c ? (c.atk ?? c.ATK ?? (E.atk ? E.atk(g, c) : undefined)) : undefined; };
// pick a named card on a pick prompt for player p (when present)
const pickIf = (g, p, n) => { const P = g.prompt; if (P.type === 'pick' && P.p === p && P.opts.find(o => H.name(g, o.u) === n)) { if (P.min > 1) E.act(g, P.opts.slice(0, P.min).map(o => o.key)); else pickName(g, n); return true; } return false; };
const pickYes = (g, p) => { if (g.prompt.type === 'yesno' && g.prompt.p === p) { E.act(g, ['y']); return true; } return false; };

const respondWith = (p, n, flag) => g => { if (!flag.used && g.prompt.type === 'respond') { const o = offer(g, p, n); if (o) { flag.used = true; E.act(g, [o.key]); return true; } } return false; };
const sawOffer = (p, n, flag) => g => { if (offer(g, p, n)) flag.seen = true; return false; };
const handNames = (g, p) => g.p[p].hand.map(c => E.name(c));
const deckNames = (g, p) => g.p[p].deck.map(c => E.name(c));
const offerAny = (g, n) => g.prompt && (g.prompt.type === 'idle' || g.prompt.type === 'respond') && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n);
const banNames = (g, p) => g.p[p].ban.map(c => E.name(c));

// ---- The Last Warrior from Another Planet: Set allowed, Normal Summon not, but it can be Tributed for a Tribute Summon
report('Last Warrior: monsters can still be Set, not Normal Summoned (control)', () => {
  const g = duel({ m: ['The Last Warrior from Another Planet'], hand: ['Gemini Elf'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const ns = g.prompt.opts.find(o => o.key.startsWith('ns:')), set = g.prompt.opts.find(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Gemini Elf');
  return { ok: !ns && !!set, msg: `Normal Summon offered ${!!ns} (want false), Set offered ${!!set} (want true)` };
});
report('Last Warrior: can be Tributed to Tribute Summon a Level 5+ monster', () => {
  const g = duel({ m: ['The Last Warrior from Another Planet'], hand: ['Thestalos the Firestorm Monarch'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const ns = g.prompt.opts.find(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Thestalos the Firestorm Monarch');
  const set = g.prompt.opts.find(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Thestalos the Firestorm Monarch');
  return { ok: !!ns, msg: `Tribute Summon of Thestalos offered ${!!ns} (want true); Tribute Set offered ${!!set}` };
});

// guards for the Goat Last Warrior script (fix-f): the Tribute Summon really happens and Tributes the Last Warrior; other Summons stay blocked
report('Last Warrior: Tribute Summon of Summoned Skull Tributes the Last Warrior', () => {
  const g = duel({ m: ['The Last Warrior from Another Planet', 'Gemini Elf'], hand: ['Summoned Skull', 'Blade Knight'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const nsBK = g.prompt.opts.find(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Blade Knight');
  E.act(g, [optKey(g, 'ns:', 'Summoned Skull')]); run(g, idleA, g => pickIf(g, 0, 'The Last Warrior from Another Planet'));
  return { ok: !nsBK && mNames(g, 0).includes('Summoned Skull') && mNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('The Last Warrior from Another Planet'), msg: `Level 4 Normal Summon offered ${!!nsBK} (want false); A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});
report('Last Warrior: a Level 7+ monster Tributes the Last Warrior plus one more', () => {
  const g = duel({ m: ['The Last Warrior from Another Planet', 'Gemini Elf'], hand: ['Tyrant Dragon'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Tyrant Dragon')]); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  return { ok: mNames(g, 0).join() === 'Tyrant Dragon' && gyNames(g, 0).includes('The Last Warrior from Another Planet') && gyNames(g, 0).includes('Gemini Elf'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});
report('Last Warrior: the opponent still cannot Tribute Summon while it is face-up', () => {
  const g = duel({ m: ['The Last Warrior from Another Planet'] }, { m: ['Gemini Elf'], hand: ['Summoned Skull'] }, 1);
  H.passUntil(g, p => p.type === 'idle' && p.p === 1);
  const ns = g.prompt.opts.find(o => o.key.startsWith('ns:'));
  return { ok: !ns, msg: `B Normal Summon offered ${!!ns} (want false)` };
});

// ---- Throwstone Unit: can Tribute itself
report('Throwstone Unit: effect offered with another Warrior to Tribute (control)', () => {
  const g = duel({ m: ['Throwstone Unit', 'Blade Knight'] }, { m: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle');
  return { ok: !!offer(g, 0, 'Throwstone Unit'), msg: `offered ${!!offer(g, 0, 'Throwstone Unit')} (want true)` };
});
report('Throwstone Unit: can Tribute itself for its own effect', () => {
  const g = duel({ m: ['Throwstone Unit'] }, { m: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Throwstone Unit');
  if (!o) return { ok: false, msg: 'effect not offered with Throwstone Unit as the only Warrior (want offered)' };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'Throwstone Unit') || pickIf(g, 0, 'Sangan'));
  return { ok: gyNames(g, 1).includes('Sangan'), msg: `B GY ${gyNames(g, 1)} (want Sangan destroyed)` };
});

// ---- Thestalos: no damage when the discarded monster is banished by Banisher of the Light
const thestalos = banisher => {
  const g = duel({ hand: ['Thestalos the Firestorm Monarch'], m: ['Gemini Elf'] }, { hand: ['Sangan'], m: banisher ? ['Banisher of the Light'] : [] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Thestalos the Firestorm Monarch')]);
  run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  return g;
};
report('Thestalos: discarding a Level 3 monster inflicts 300 (control)', () => {
  const g = thestalos(false);
  return { ok: g.p[1].lp === 7700 && gyNames(g, 1).includes('Sangan'), msg: `B LP ${g.p[1].lp} (want 7700), B GY ${gyNames(g, 1)}` };
});
report('Thestalos: no damage with Banisher of the Light face-up (card not discarded to the GY)', () => {
  const g = thestalos(true);
  return { ok: g.p[1].lp === 8000 && banNames(g, 1).includes('Sangan'), msg: `B LP ${g.p[1].lp} (want 8000), B banished ${banNames(g, 1)}` };
});

report('Thestalos: a discarded Regenerating Mummy still reaches the GY first, so damage is dealt', () => {
  const g = duel({ hand: ['Thestalos the Firestorm Monarch'], m: ['Gemini Elf'] }, { hand: ['Regenerating Mummy'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Thestalos the Firestorm Monarch')]);
  run(g, idleA, g => pickIf(g, 0, 'Gemini Elf') || pickYes(g, 1));
  return { ok: g.p[1].lp === 7600, msg: `B LP ${g.p[1].lp} (want 7600); B hand ${handNames(g, 1)}; B GY ${gyNames(g, 1)}` };
});

// ---- Timeater: still applies when it and the opponent's monster destroy each other
const timeater = vs => {
  const g = duel({ m: ['Timeater'] }, { m: [vs] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Timeater', vs); run(g, idleA);
  const log0 = g.log.length; endTurn(g); run(g, idleB, () => false, 60);
  return { g, phase: g.phase, log: g.log.slice(log0).join(' | ') };
};
report('Timeater: opponent skips Main Phase 1 after a battle win (control)', () => {
  const r = timeater('Sangan');
  return { ok: r.phase !== 'main1', msg: `B's first free action is in phase ${r.phase} (want not main1); Timeater on field ${mNames(r.g, 0).includes('Timeater')}` };
});
report('Timeater: effect still applies when both monsters are destroyed by battle', () => {
  const r = timeater('Gemini Elf');
  return { ok: !mNames(r.g, 0).includes('Timeater') && r.phase !== 'main1', msg: `Timeater destroyed ${!mNames(r.g, 0).includes('Timeater')}; B's first free action is in phase ${r.phase} (want not main1)` };
});

// ---- Tyrant Dragon: the second attack comes right after the first, no other monster in between
report('Tyrant Dragon: second attack offered right after the first while the opponent has a monster (control)', () => {
  const g = duel({ m: ['Tyrant Dragon', 'Gemini Elf'] }, { m: [{ n: 'Kuriboh', pos: 'def' }, { n: 'Big Shield Gardna', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Tyrant Dragon', 'Kuriboh'); run(g, idleA);
  const again = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Tyrant Dragon');
  return { ok: again, msg: `Tyrant can attack again ${again} (want true)` };
});
report('Tyrant Dragon: no second attack after another monster attacked in between', () => {
  const g = duel({ m: ['Tyrant Dragon', 'Gemini Elf'] }, { m: [{ n: 'Kuriboh', pos: 'def' }, { n: 'Big Shield Gardna', pos: 'def' }, { n: 'Sangan', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Tyrant Dragon', 'Kuriboh'); run(g, idleA);
  attack(g, 'Gemini Elf', 'Sangan'); run(g, idleA, g => pickIf(g, 1, 'Mystic Tomato'));
  const again = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Tyrant Dragon');
  return { ok: !again, msg: `Tyrant offered another attack after Gemini Elf attacked: ${again} (want false); B ${mNames(g, 1)} :: ${g.log.slice(-8).join(" | ")}` };
});
// guards for the Goat Tyrant Dragon script (fix-f)
report('Tyrant Dragon: another monster may attack before its first attack; it still attacks twice', () => {
  const g = duel({ m: ['Tyrant Dragon', 'Gemini Elf'] }, { m: [{ n: 'Kuriboh', pos: 'def' }, { n: 'Big Shield Gardna', pos: 'def' }, { n: 'Sangan', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Sangan'); run(g, idleA, g => pickIf(g, 1, 'Mystic Tomato'));
  attack(g, 'Tyrant Dragon', 'Kuriboh'); run(g, idleA);
  const again = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Tyrant Dragon');
  return { ok: again, msg: `Tyrant can attack again ${again} (want true) :: ${g.log.slice(-6).join(' | ')}` };
});
report('Tyrant Dragon: a replay by Scapegoat does not count as an attack in between', () => {
  const g = duel({ m: ['Tyrant Dragon', 'Gemini Elf'] }, { m: [{ n: 'Kuriboh', pos: 'def' }], st: [{ n: 'Scapegoat', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Tyrant Dragon', 'Kuriboh'); run(g, idleA);
  const used = { used: false };
  attack(g, 'Gemini Elf'); run(g, idleA, g => respondWith(1, 'Scapegoat', used)(g) || (g.prompt.type === 'yesno' && g.prompt.p === 0 ? (E.act(g, ['n']), true) : false));
  const tyr = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Tyrant Dragon');
  const gem = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Gemini Elf');
  return { ok: used.used && tyr, msg: `Scapegoat used ${used.used}; Tyrant offered its second attack ${tyr} (want true); Gemini Elf can still attack ${gem}; B ${mNames(g, 1)} :: ${g.log.slice(-6).join(' | ')}` };
});
report('Tyrant Dragon: Trap Hole targeting it is negated and destroyed', () => {
  const g = duel({ hand: ['Tyrant Dragon'], m: ['Gemini Elf', 'Blade Knight'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Tyrant Dragon')]);
  const used = { used: false };
  run(g, idleA, g => pickIf(g, 0, 'Gemini Elf') || respondWith(1, 'Trap Hole', used)(g) || pickIf(g, 1, 'Tyrant Dragon'));
  return { ok: used.used && mNames(g, 0).includes('Tyrant Dragon') && gyNames(g, 1).includes('Trap Hole'), msg: `Trap Hole used ${used.used}; A ${mNames(g, 0)}; B GY ${gyNames(g, 1)} (want Tyrant stays, Trap Hole in GY)` };
});

// ---- The End of Anubis: negates Sangan's Graveyard effect
const anubis = on => {
  const g = duel({ m: on ? ['The End of Anubis', 'Gemini Elf'] : ['Gemini Elf'] }, { m: ['Sangan'], deckTop: ['Kuriboh', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Sangan');
  run(g, idleA, g => { const p = g.prompt; if (p.p === 1 && p.type === 'yesno') { E.act(g, ['y']); return true; } if (p.p === 1 && p.type === 'respond') { const s = offer(g, 1, 'Sangan'); if (s) { E.act(g, [s.key]); return true; } } return pickIf(g, 1, 'Kuriboh'); });
  return g;
};
report('The End of Anubis: Sangan searches without it (control)', () => {
  const g = anubis(false); return { ok: handNames(g, 1).includes('Kuriboh'), msg: `B hand ${handNames(g, 1)} (want Kuriboh)` };
});
report('The End of Anubis: Sangan\'s effect in the Graveyard is negated', () => {
  const g = anubis(true); return { ok: !handNames(g, 1).includes('Kuriboh'), msg: `B hand ${handNames(g, 1)} (want no Kuriboh)` };
});

// ---- The Creator: the hand card is sent as part of the effect, so Disappear on the target means no card is sent
report('The Creator: target banished by Disappear in a chain, no card sent from the hand', () => {
  const g = duel({ m: ['The Creator'], hand: ['Kuriboh'], gy: ['Gemini Elf'] }, { st: [{ n: 'Disappear', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'The Creator');
  const used = { used: false };
  run(g, idleA, g => pickIf(g, 0, 'Gemini Elf') || respondWith(1, 'Disappear', used)(g) || pickIf(g, 1, 'Gemini Elf') || pickIf(g, 0, 'Kuriboh'));
  return { ok: used.used && banNames(g, 0).includes('Gemini Elf') && handNames(g, 0).includes('Kuriboh'), msg: `Disappear used ${used.used}; A banished ${banNames(g, 0)}; A hand ${handNames(g, 0)}; A GY ${gyNames(g, 0)} (want Kuriboh still in hand)` };
});

report('The Creator: control, with the target still there the hand card is sent and the target Special Summoned', () => {
  const g = duel({ m: ['The Creator'], hand: ['Kuriboh'], gy: ['Gemini Elf'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'The Creator');
  run(g, idleA, g => pickIf(g, 0, 'Gemini Elf') || pickIf(g, 0, 'Kuriboh'));
  return { ok: mNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('Kuriboh'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});

// ---- Theinen the Great Sphinx: only 1 copy can be Special Summoned at a time (fix-f)
report('Theinen the Great Sphinx: with 2 in hand, one copy is Special Summoned, never both', () => {
  const g = duel({ m: ['Andro Sphinx', 'Sphinx Teleia'], hand: ['Dark Hole', 'Theinen the Great Sphinx', 'Theinen the Great Sphinx'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Dark Hole');
  let offers = 0;
  run(g, g => idleA(g) && g.log.some(l => /Special Summoned Theinen/.test(l)), g => { const o = g.prompt.p === 0 && (g.prompt.type === 'respond' || g.prompt.type === 'idle') && offer(g, 0, 'Theinen the Great Sphinx'); if (o) { offers++; E.act(g, [o.key]); return true; } return pickYes(g, 0); });
  const n = mNames(g, 0).filter(x => x === 'Theinen the Great Sphinx').length;
  return { ok: n === 1 && g.p[0].lp >= 7000, msg: `Theinen on the field ${n} (want 1); activations ${offers}; A LP ${g.p[0].lp} (want 7000 or more)` };
});

// ---- Trap Jammer: usable in the Damage Step
report('Trap Jammer: can negate a Trap activated in the Damage Step', () => {
  const g = duel({ m: ['Gemini Elf'], st: [{ n: 'Trap Jammer', pos: 'set' }] }, { m: ['Blade Knight'], st: [{ n: 'Reinforcements', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Blade Knight');
  const r = { used: false }; let tj = false, where = '';
  run(g, idleA, g => {
    if (!r.used && g.inDmg && g.prompt.type === 'respond' && offer(g, 1, 'Reinforcements')) { r.used = true; E.act(g, [offer(g, 1, 'Reinforcements').key]); if (g.prompt.type === 'pick') pickIf(g, 1, 'Blade Knight'); return true; }
    if (r.used && offer(g, 0, 'Trap Jammer')) { tj = true; where = g.inDmg ? 'damage step' : 'other'; E.act(g, [offer(g, 0, 'Trap Jammer').key]); return true; }
    return pickIf(g, 1, 'Blade Knight');
  });
  return { ok: r.used && tj, msg: `Reinforcements used in Damage Step ${r.used}; Trap Jammer offered ${tj} ${where} (want true); B ${mNames(g, 1)} GY ${gyNames(g, 1)}` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
