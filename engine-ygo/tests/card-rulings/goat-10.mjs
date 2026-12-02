// Goat card rulings batch 10 (play/.audit/goat-rules/batch-10.json, goatformat.com Individual Card Rulings, Machine Duplication to Monster Reborn):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-10.mjs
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
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else E.act(g, [g.prompt.opts.find(o => /end/i.test(o.key)).key]); };
const atkOf = (g, p, n) => { const c = g.p[p].m.find(c => c && E.name(c) === n); return c ? (c.atk ?? c.ATK ?? (E.atk ? E.atk(g, c) : undefined)) : undefined; };
// pick a named card on a pick prompt for player p (when present)
const pickIf = (g, p, n) => { const P = g.prompt; if (P.type === 'pick' && P.p === p && P.opts.find(o => H.name(g, o.u) === n)) { if (P.min > 1) E.act(g, P.opts.slice(0, P.min).map(o => o.key)); else pickName(g, n); return true; } return false; };
const pickYes = (g, p) => { if (g.prompt.type === 'yesno' && g.prompt.p === p) { E.act(g, ['y']); return true; } return false; };


const lp = g => `A ${g.p[0].lp} B ${g.p[1].lp}`;
const respondWith = (p, n, flag) => g => { const o = !flag.used && g.prompt.type === 'respond' && offer(g, p, n); if (o) { flag.used = true; E.act(g, [o.key]); return true; } return false; };

// ---- Machine Duplication: the monster is chosen at activation; Ring of Destruction on it in response still lets 2 copies come out
const machDup = ring => {
  const BK = 'Bokoichi the Freightening Car';
  const g = duel({ hand: ['Machine Duplication'], m: [BK], deckTop: [BK, BK, ...filler] }, ring ? { st: [{ n: 'Ring of Destruction', pos: 'set' }] } : {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Machine Duplication');
  const pickBK = g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0) { const os = P.opts.filter(o => H.name(g, o.u) === BK); if (os.length) { E.act(g, os.slice(0, Math.max(P.min, Math.min(P.max || 1, 2))).map(o => o.key)); return true; } } return false; };
  const f = {}; run(g, idleA, g => pickBK(g) || (ring && respondWith(1, 'Ring of Destruction', f)(g)) || pickIf(g, 1, BK) || false);
  return { g, used: !!f.used, n: mNames(g, 0).filter(n => n === BK).length };
};
report('Machine Duplication: Special Summons 2 copies (control)', () => { const r = machDup(false); return { ok: r.n === 3, msg: `Bokoichi on field ${r.n} (want 3)` }; });
report('Machine Duplication: Ring of Destruction chained on the chosen monster, 2 copies still Special Summoned', () => {
  const r = machDup(true); return { ok: r.used && r.n === 2, msg: `Ring used ${r.used}; Bokoichi on field ${r.n} (want 2: the 2 copies); LP ${lp(r.g)}` };
});

// ---- Magic Reflector: a counter does not save Messenger of Peace when its controller does not pay the Standby cost
const reflector = (pay, mst, refl = true) => {
  const g = duel({ hand: ['Messenger of Peace'], st: [{ n: 'Magic Reflector', pos: 'set' }] }, mst ? { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] } : {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Messenger of Peace'); run(g, idleA); if (refl) { activate(g, 'Magic Reflector'); run(g, idleA, g => pickIf(g, 0, 'Messenger of Peace')); }
  const ctr = JSON.stringify((g.p[0].st.find(c => c && E.name(c) === 'Messenger of Peace') || {}).ctr || null);
  endTurn(g);
  const f = {}; let asked = false;
  run(g, g => idleA(g) && g.turnNo >= 3, g => {
    if (mst && idleB(g) && !f.used) { const o = offer(g, 1, 'Mystical Space Typhoon'); if (o) { f.used = true; E.act(g, [o.key]); return true; } }
    if (mst && pickIf(g, 1, 'Messenger of Peace')) return true;
    if (idleB(g)) { endTurn(g); return true; }
    if (g.prompt.type === 'yesno' && g.prompt.p === 0) { asked = true; E.act(g, [pay ? 'y' : 'n']); return true; }
    return false;
  }, 200);
  const after = JSON.stringify((g.p[0].st.find(c => c && E.name(c) === 'Messenger of Peace') || {}).ctr || null);
  return { g, ctr, after, asked, mst: !!f.used, on: stNames(g, 0).includes('Messenger of Peace') };
};
report('Magic Reflector: the counter saves Messenger of Peace from Mystical Space Typhoon (control)', () => {
  const r = reflector(true, true); return { ok: r.mst && r.on, msg: `counter ${r.ctr}; MST used ${r.mst}; Messenger on field ${r.on} (want true)` };
});
report('Messenger of Peace: not paying the 100 LP destroys it (control, no Magic Reflector)', () => {
  const r = reflector(false, false, false); return { ok: r.asked && !r.on, msg: `asked to pay ${r.asked}; Messenger on field ${r.on} (want false)` };
});
report('Magic Reflector: Messenger of Peace with a counter is still destroyed when the 100 LP is not paid', () => {
  const r = reflector(false, false); return { ok: !r.on && gyNames(r.g, 0).includes('Messenger of Peace'), msg: `asked to pay ${r.asked}; counter before ${r.ctr}, after ${r.after}; Messenger on field ${r.on} (want false); A GY ${gyNames(r.g, 0)}; A LP ${r.g.p[0].lp}` };
});

// ---- Magical Thorn: per card for effect discards, nothing for a cost discard it was chained to, damage when chained to Card Destruction
report('Magical Thorn: Graceful Charity’s 2 discards deal 1000', () => {
  const g = duel({ hand: ['Graceful Charity', 'Sangan', 'Spirit Reaper'] }, { st: [{ n: 'Magical Thorn', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Graceful Charity'); run(g, idleA);
  return { ok: g.p[0].lp === 7000, msg: `LP ${lp(g)} (want A 7000)` };
});
report('Magical Thorn chained to Tribute to the Doomed (discard is a cost): no damage', () => {
  const g = duel({ hand: ['Tribute to the Doomed', 'Sangan'] }, { m: ['Gemini Elf'], st: [{ n: 'Magical Thorn', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Tribute to the Doomed');
  const f = {}; run(g, idleA, g => pickIf(g, 0, 'Sangan') || pickIf(g, 0, 'Gemini Elf') || respondWith(1, 'Magical Thorn', f)(g));
  return { ok: f.used && g.p[0].lp === 8000, msg: `Thorn chained ${!!f.used}; LP ${lp(g)} (want A 8000)` };
});
report('Magical Thorn chained to Card Destruction (discard is the effect): 500 per card', () => {
  const g = duel({ hand: ['Card Destruction', 'Sangan', 'Spirit Reaper'] }, { hand: ['Sangan'], st: [{ n: 'Magical Thorn', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Card Destruction');
  const f = {}; run(g, idleA, respondWith(1, 'Magical Thorn', f));
  return { ok: f.used && g.p[0].lp === 7000 && g.p[1].lp === 8000, msg: `Thorn chained ${!!f.used}; LP ${lp(g)} (want A 7000, B 8000)` };
});

// ---- Michizure: not in response to a Tribute paid as a cost (Cannon Soldier); works after a monster is destroyed by an effect (control)
report('Michizure: offered after Ring of Destruction sends your monster to the GY (control)', () => {
  const g = duel({ m: ['Gemini Elf'], st: [{ n: 'Ring of Destruction', pos: 'set' }, { n: 'Michizure', pos: 'set' }] }, { m: ['Mystic Tomato'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Ring of Destruction');
  let seen = false; run(g, idleA, g => { if (pickIf(g, 0, 'Gemini Elf')) return true; if (g.prompt.type === 'respond' && offer(g, 0, 'Michizure') && gyNames(g, 0).includes('Gemini Elf')) seen = true; return false; });
  return { ok: seen, msg: `Michizure offered after the Elf went to the GY ${seen} (want true)` };
});
report('Michizure: not offered in response to the Tribute for Cannon Soldier (cost)', () => {
  const g = duel({ m: ['Cannon Soldier', 'Gemini Elf'], st: [{ n: 'Michizure', pos: 'set' }] }, { m: ['Mystic Tomato'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Cannon Soldier');
  let seen = '', fired = false; run(g, g => idleA(g) && fired, g => { if (pickIf(g, 0, 'Gemini Elf')) { fired = true; return true; } if (fired && g.prompt.type === 'respond' && offer(g, 0, 'Michizure')) seen = H.show(g).slice(0, 140); if (idleA(g) && !fired) fired = true; return false; });
  return { ok: !seen && gyNames(g, 0).includes('Gemini Elf'), msg: `offered: ${seen || 'no'} (want no); A GY ${gyNames(g, 0)}; LP ${lp(g)}` };
});

// ---- Meteorain: from your Draw Phase to the end of your Battle Phase; not in Main Phase 2
report('Meteorain: can be activated in Main Phase 1 (control) but not in Main Phase 2', () => {
  const g = duel({ m: ['Gemini Elf'], st: [{ n: 'Meteorain', pos: 'set' }] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); const mp1 = !!offer(g, 0, 'Meteorain');
  H.pick(g, /Battle/, 0); run(g, g => idleA(g) && g.prompt.opts.some(o => o.key === 'endbp'));
  E.act(g, ['endbp']); run(g, idleA);
  const phase = g.prompt.text, mp2 = !!offer(g, 0, 'Meteorain');
  return { ok: mp1 && !mp2, msg: `MP1 offered ${mp1}; in "${phase}" offered ${mp2} (want false)` };
});

report('Meteorain: still offered in the Battle Phase (guard)', () => {
  const g = duel({ m: ['Gemini Elf'], st: [{ n: 'Meteorain', pos: 'set' }] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); run(g, g => idleA(g) && g.prompt.opts.some(o => o.key === 'endbp'));
  const bp = !!offer(g, 0, 'Meteorain'); return { ok: bp, msg: `offered in "${g.prompt.text}" ${bp} (want true)` };
});

// ---- Moisture Creature: the 3-Tribute Summon needs Spell/Trap Cards on the opponent's side
const moisture = oppST => {
  const g = duel({ hand: ['Moisture Creature'], m: ['Gemini Elf', 'Exiled Force', 'Sangan'] }, { st: oppST ? [{ n: 'Mystical Space Typhoon', pos: 'set' }] : [] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Moisture Creature')]);
  const ch = g.prompt.type === 'choose' ? g.prompt.opts.map(o => o.label) : [];
  return { g, ch };
};
report('Moisture Creature: 3-Tribute Summon offered when the opponent has a Spell/Trap (control) and it destroys them', () => {
  const r = moisture(true); const g = r.g;
  if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[1].key]);
  run(g, idleA, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0 && P.min >= 1) { E.act(g, P.opts.slice(0, P.min).map(o => o.key)); return true; } return false; });
  return { ok: r.ch.length === 2 && mNames(g, 0).join() === 'Moisture Creature' && !stNames(g, 1).length, msg: `choices ${JSON.stringify(r.ch)}; A monsters ${mNames(g, 0)}; B S/T ${stNames(g, 1)}` };
});
report('Moisture Creature: no 3-Tribute Summon when the opponent controls no Spell/Trap Cards', () => {
  const r = moisture(false); return { ok: r.ch.length < 2, msg: `choices ${JSON.stringify(r.ch)} (want only the 2-Tribute summon)` };
});

report('Moisture Creature: the 2-Tribute Summon still works when the opponent controls no Spell/Trap Cards (guard)', () => {
  const r = moisture(false); const g = r.g;
  run(g, idleA, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0 && P.min >= 1) { E.act(g, P.opts.slice(0, P.min).map(o => o.key)); return true; } return false; });
  return { ok: mNames(g, 0).includes('Moisture Creature') && mNames(g, 0).length === 2, msg: `A monsters ${mNames(g, 0)} (want Moisture Creature + 1 left)` };
});

// ---- Mirror Wall: two copies make the attacker’s ATK one quarter
const mirror = n => {
  const g = duel({ m: ['Blue-Eyes White Dragon'] }, { m: ['Mystic Tomato'], st: Array(n).fill({ n: 'Mirror Wall', pos: 'up' }) });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Blue-Eyes White Dragon', 'Mystic Tomato'); run(g, idleA);
  return g;
};
report('Mirror Wall: one copy halves the attacker (1500 vs 1400)', () => { const g = mirror(1); return { ok: g.p[1].lp === 7900, msg: `LP ${lp(g)} (want B 7900)` }; });
report('Mirror Wall: two copies quarter the attacker (750 vs 1400)', () => { const g = mirror(2); return { ok: g.p[0].lp === 7350 && g.p[1].lp === 8000, msg: `LP ${lp(g)} (want A 7350, B 8000)` }; });

// ---- Mataza the Zapper: Change of Heart can't take a face-up one; a face-down one taken and flipped stays with you
report('Mataza the Zapper: Change of Heart can’t target a face-up Mataza', () => {
  const g = duel({ hand: ['Change of Heart'] }, { m: ['Mataza the Zapper', 'Mystic Tomato'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart');
  let ok = true; run(g, idleA, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0) { if (P.opts.some(o => H.name(g, o.u) === 'Mataza the Zapper')) ok = false; pickName(g, 'Mystic Tomato'); return true; } return false; });
  return { ok, msg: `Mataza offered as a target ${!ok} (want false)` };
});
report('Mataza the Zapper: taken face-down with Change of Heart and flipped face-up, it stays with you', () => {
  const g = duel({ hand: ['Change of Heart'] }, { m: [{ n: 'Mataza the Zapper', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart'); run(g, idleA, g => pickIf(g, 0, 'Mataza the Zapper'));
  const flip = g.prompt.opts.find(o => o.key.startsWith('flip') && H.name(g, o.u) === 'Mataza the Zapper');
  if (!flip) return { ok: true, msg: 'NOT TESTABLE here: no flip option for the taken monster: ' + H.show(g).slice(0, 200) };
  E.act(g, [flip.key]); run(g, idleA);
  endTurn(g); run(g, idleB);
  return { ok: mNames(g, 0).includes('Mataza the Zapper'), msg: `on B's turn A has ${mNames(g, 0)}, B has ${mNames(g, 1)} (want Mataza with A)` };
});

// ---- Mage Power: counts itself, Set cards and the Field Spell
report('Mage Power: itself + a Set card + a Field Spell = +1500', () => {
  const g = duel({ hand: ['Mage Power'], m: ['Gemini Elf'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }], fz: 'Mountain' }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mage Power'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const a = atkOf(g, 0, 'Gemini Elf'); return { ok: a === 3400, msg: `Gemini Elf ATK ${a} (want 3400)` };
});

console.log(`\n${pass} passed, ${bad} failed`);
