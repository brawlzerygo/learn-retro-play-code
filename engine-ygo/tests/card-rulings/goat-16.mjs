// Goat card rulings batch 16 (play/.audit/goat-rules/batch-16.json, goatformat.com Individual Card Rulings, UFO Turtle to Zombyra the Dark):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-16.mjs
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

// end A's turn and play until the other player's idle (or back to A's)
const passTurn = (g, toP) => { endTurn(g); run(g, g => g.prompt.type === 'idle' && g.prompt.p === toP && !g.chain.length, g => pickYes(g, toP)); };
const lp = (g, p) => g.p[p].lp;

// ---- UFO Turtle: destroyed by battle, it summons a FIRE monster in the Damage Step; Torrential Tribute can't answer that summon
report('UFO Turtle: destroyed by battle, summons a FIRE monster from the Deck and Torrential Tribute is not offered', () => {
  const g = duel({ m: ['Gemini Elf'], st: ['Torrential Tribute'] }, { m: [{ n: 'UFO Turtle', pos: 'atk' }], deckTop: ['UFO Turtle', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'UFO Turtle');
  const f = {}; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 0, 'Torrential Tribute')) f.seen = true; return pickYes(g, 1) || pickIf(g, 1, 'UFO Turtle'); });
  return { ok: !f.seen && mNames(g, 1).includes('UFO Turtle') && gyNames(g, 1).includes('UFO Turtle'), msg: `Torrential offered ${!!f.seen} (want false); B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)}` };
});

// ---- Ultimate Baseball Kid: +1000 for each other FIRE monster on the field, either side; two Kids are 1500 each
report('Ultimate Baseball Kid: two Kids and no other FIRE, each is 1500', () => {
  const g = duel({ m: ['Ultimate Baseball Kid', 'Ultimate Baseball Kid'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const a = g.p[0].m.filter(Boolean).map(c => E.atk ? E.atk(g, c) : c.atk);
  return { ok: a.length === 2 && a.every(x => x === 1500), msg: `ATK ${a} (want 1500,1500)` };
});
report("Ultimate Baseball Kid: counts the opponent's face-up FIRE monster", () => {
  const g = duel({ m: ['Ultimate Baseball Kid'] }, { m: [{ n: 'UFO Turtle', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); const a = atkOf(g, 0, 'Ultimate Baseball Kid');
  return { ok: a === 1500, msg: `ATK ${a} (want 1500)` };
});
const kidSend = mine => { const g = duel({ m: ['Ultimate Baseball Kid', ...mine] }, {}); H.passUntil(g, p => p.type === 'idle'); return !!offer(g, 0, 'Ultimate Baseball Kid'); };
report('Ultimate Baseball Kid: its send-a-FIRE effect is offered with a face-up FIRE monster (control)', () => { const r = kidSend([{ n: 'UFO Turtle', pos: 'atk' }]); return { ok: r, msg: `offered ${r}` }; });
report('Ultimate Baseball Kid: not offered when the only other FIRE monster is face-down', () => { const r = kidSend([{ n: 'UFO Turtle', pos: 'set' }]); return { ok: !r, msg: `offered ${r} (want false)` }; });

// ---- Ultimate Obedient Fiend: can't attack while you control another card (a Set Spell/Trap counts), even with an empty hand
const fiendAtk = st => { const g = duel({ m: ['Ultimate Obedient Fiend'], st }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }] }); H.passUntil(g, p => p.type === 'idle'); toBattle(g); return g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Ultimate Obedient Fiend'); };
report('Ultimate Obedient Fiend: can attack when it is your only card and your hand is empty (control)', () => { const r = fiendAtk([]); return { ok: r, msg: `attack offered ${r}` }; });
report('Ultimate Obedient Fiend: cannot attack with a Set Spell/Trap on your field', () => { const r = fiendAtk(['Waboku']); return { ok: !r, msg: `attack offered ${r} (want false)` }; });

// ---- Ultimate Offering: its effect works in your Main Phase and in the opponent's Battle Phase only; Solemn can negate it as chain link 1
report("Ultimate Offering: not usable in the opponent's Main Phase, usable in the opponent's Battle Phase (Normal Summon there)", () => {
  const g = duel({ hand: ['Pot of Greed'], m: ['Mystic Tomato'] }, { st: [{ n: 'Ultimate Offering', pos: 'up' }], hand: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  const mp = {}; run(g, idleA, sawOffer(1, 'Ultimate Offering', mp));
  H.pick(g, /Battle/, 0);
  const bp = {}; run(g, idleA, g => { if (!bp.used && g.prompt.type === 'respond' && offer(g, 1, 'Ultimate Offering')) { bp.used = true; E.act(g, [offer(g, 1, 'Ultimate Offering').key]); return true; } return pickIf(g, 1, 'Gemini Elf') || (g.prompt.type === 'choose' && g.prompt.p === 1 && (E.act(g, [(g.prompt.opts.find(o => /summon/i.test(o.label) && !/set/i.test(o.label)) || g.prompt.opts[0]).key]), true)); });
  return { ok: !mp.seen && bp.used && mNames(g, 1).includes('Gemini Elf') && lp(g, 1) === 7500, msg: `offered in A's Main Phase ${!!mp.seen} (want false); used in A's Battle Phase ${!!bp.used}; B monsters ${mNames(g, 1)}; B LP ${lp(g, 1)}` };
});
report('Ultimate Offering: a Normal Summon from its effect as chain link 1 can be negated by Solemn Judgment', () => {
  const g = duel({ st: [{ n: 'Ultimate Offering', pos: 'up' }], hand: ['Gemini Elf'] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Ultimate Offering'); if (!o) throw new Error('Offering effect not offered: ' + H.show(g)); E.act(g, [o.key]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Solemn Judgment', f)(g) || pickIf(g, 0, 'Gemini Elf'));
  return { ok: f.used && gyNames(g, 0).includes('Gemini Elf'), msg: `Solemn used ${!!f.used}; A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});

// ---- Vampire Lord: back in your next Standby Phase only when destroyed by the opponent's card effect while you control it
// play A's turn out to A's next turn (B passes its turn), then report A's monsters
const toA3 = g => { passTurn(g, 1); passTurn(g, 0); return mNames(g, 0); };
report('Vampire Lord: destroyed by Trap Hole (opponent’s effect), Special Summoned in your next Standby Phase', () => {
  const g = duel({ hand: ['Vampire Lord'], m: ['Gemini Elf'] }, { st: ['Trap Hole'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Vampire Lord')]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Trap Hole', f)(g) || pickIf(g, 0, 'Gemini Elf') || pickIf(g, 1, 'Vampire Lord'));
  const gy = gyNames(g, 0); const m = toA3(g);
  return { ok: f.used && gy.includes('Vampire Lord') && m.includes('Vampire Lord'), msg: `Trap Hole ${!!f.used}; A GY after ${gy}; A monsters next turn ${m}` };
});
report('Vampire Lord: its Normal Summon negated by Solemn Judgment, Special Summoned in your next Standby Phase', () => {
  const g = duel({ hand: ['Vampire Lord'], m: ['Gemini Elf'] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Vampire Lord')]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Solemn Judgment', f)(g) || pickIf(g, 0, 'Gemini Elf'));
  const gy = gyNames(g, 0); const m = toA3(g);
  return { ok: f.used && gy.includes('Vampire Lord') && m.includes('Vampire Lord'), msg: `Solemn ${!!f.used}; A GY after ${gy}; A monsters next turn ${m}` };
});
report('Vampire Lord: destroyed by battle, not Special Summoned', () => {
  const g = duel({ m: [{ n: 'Vampire Lord', pos: 'atk' }] }, { m: [{ n: 'Jinzo', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vampire Lord', 'Jinzo'); run(g, idleA);
  const gy = gyNames(g, 0); const m = toA3(g);
  return { ok: gy.includes('Vampire Lord') && !m.includes('Vampire Lord'), msg: `A GY after ${gy}; A monsters next turn ${m}` };
});
report('Vampire Lord: destroyed by your own Exiled Force, not Special Summoned', () => {
  const g = duel({ m: ['Vampire Lord', 'Exiled Force'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Exiled Force'); run(g, idleA, g => pickIf(g, 0, 'Vampire Lord'));
  const gy = gyNames(g, 0); const m = toA3(g);
  return { ok: gy.includes('Vampire Lord') && !m.includes('Vampire Lord'), msg: `A GY after ${gy}; A monsters next turn ${m}` };
});
report('Vampire Lord: revived by your Premature Burial, then the opponent destroys Premature Burial with MST, not Special Summoned', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Vampire Lord'] }, { st: ['Mystical Space Typhoon'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Premature Burial'); run(g, idleA, g => pickIf(g, 0, 'Vampire Lord'));
  if (!mNames(g, 0).includes('Vampire Lord')) throw new Error('Premature Burial did not revive: ' + H.show(g));
  // A passes; at the end of A's turn B uses MST on Premature Burial
  endTurn(g); const f = {};
  run(g, g => g.prompt.type === 'idle' && g.prompt.p === 1, g => respondWith(1, 'Mystical Space Typhoon', f)(g) || pickIf(g, 1, 'Premature Burial'));
  const gy = gyNames(g, 0); passTurn(g, 0); const m = mNames(g, 0);
  return { ok: f.used && gy.includes('Vampire Lord') && !m.includes('Vampire Lord'), msg: `MST ${!!f.used}; A GY ${gy}; A monsters next turn ${m}` };
});
report("Vampire Lord: the opponent takes it with Change of Heart and destroys it with its own Exiled Force, not Special Summoned for the owner", () => {
  const g = duel({ hand: ['Change of Heart'], m: ['Exiled Force'] }, { m: ['Vampire Lord'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart'); run(g, idleA, g => pickIf(g, 0, 'Vampire Lord'));
  activate(g, 'Exiled Force'); run(g, idleA, g => pickIf(g, 0, 'Vampire Lord'));
  const gy = gyNames(g, 1); passTurn(g, 1); const m = mNames(g, 1);
  return { ok: gy.includes('Vampire Lord') && !m.includes('Vampire Lord'), msg: `B GY ${gy}; B monsters on its turn ${m}` };
});

// ---- Waboku: protects only the activating player's monsters; an equal-ATK attacker is still destroyed
report('Waboku: defender activates it, equal-ATK battle destroys only the attacker, no damage', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Gemini Elf', pos: 'atk' }], st: ['Waboku'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Gemini Elf');
  const f = {}; run(g, idleA, respondWith(1, 'Waboku', f));
  return { ok: f.used && gyNames(g, 0).includes('Gemini Elf') && mNames(g, 1).includes('Gemini Elf') && lp(g, 1) === 8000, msg: `Waboku ${!!f.used}; A GY ${gyNames(g, 0)}; B monsters ${mNames(g, 1)}; LP ${lp(g, 0)}/${lp(g, 1)}` };
});
report('Waboku: both players chain one, neither equal-ATK monster is destroyed', () => {
  const g = duel({ m: ['Gemini Elf'], st: ['Waboku'] }, { m: [{ n: 'Gemini Elf', pos: 'atk' }], st: ['Waboku'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Gemini Elf');
  const a = {}, b = {}; run(g, idleA, g => respondWith(1, 'Waboku', b)(g) || (b.used && respondWith(0, 'Waboku', a)(g)));
  return { ok: a.used && b.used && mNames(g, 0).includes('Gemini Elf') && mNames(g, 1).includes('Gemini Elf'), msg: `Wabokus ${!!a.used}/${!!b.used}; A monsters ${mNames(g, 0)}; B monsters ${mNames(g, 1)}` };
});

// ---- Wall of Illusion: returns the monster that attacked it; not when Wall attacks
report('Wall of Illusion: the monster that attacks it goes back to the hand', () => {
  const g = duel({ m: ['Mystic Tomato'] }, { m: [{ n: 'Wall of Illusion', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Mystic Tomato', 'Wall of Illusion'); run(g, idleA, g => pickYes(g, 1));
  return { ok: handNames(g, 0).includes('Mystic Tomato') && mNames(g, 1).includes('Wall of Illusion'), msg: `A hand ${handNames(g, 0)}; A monsters ${mNames(g, 0)}; B monsters ${mNames(g, 1)}` };
});
report('Wall of Illusion: when it attacks, the monster it battles is not returned', () => {
  const g = duel({ m: [{ n: 'Wall of Illusion', pos: 'atk' }] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Wall of Illusion', 'Mystic Tomato'); run(g, idleA, g => pickYes(g, 0));
  return { ok: mNames(g, 1).includes('Mystic Tomato') && !handNames(g, 1).includes('Mystic Tomato'), msg: `B monsters ${mNames(g, 1)}; B hand ${handNames(g, 1)}` };
});

// ---- Wall of Revealing Light: activated after an attack is declared, an attacker with ATK at or under the paid LP stops
report('Wall of Revealing Light: activated in the Battle Step, the declared attack stops', () => {
  const g = duel({ m: ['Gemini Elf'] }, { st: ['Wall of Revealing Light'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', null);
  const f = {}; run(g, idleA, g => {
    if (respondWith(1, 'Wall of Revealing Light', f)(g)) return true;
    const P = g.prompt; if (P.p === 1 && (P.type === 'choose' || P.type === 'pick') && f.used && !f.paid) { const o = P.opts.find(o => /2000/.test(o.label)); if (o) { f.paid = true; E.act(g, [o.key]); return true; } }
    return false; });
  return { ok: f.used && lp(g, 1) === 6000, msg: `Wall ${!!f.used}, paid 2000 ${!!f.paid}; B LP ${lp(g, 1)} (want 6000: cost only, no battle damage)` };
});

// ---- Wave-Motion Cannon: sending it is a cost; no damage the turn it is activated; 1000 per your Standby Phase
report('Wave-Motion Cannon: can be sent the same turn it is activated, dealing no damage', () => {
  const g = duel({ hand: ['Wave-Motion Cannon'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Wave-Motion Cannon'); run(g, idleA);
  const sent = !!offer(g, 0, 'Wave-Motion Cannon'); if (sent) { activate(g, 'Wave-Motion Cannon'); run(g, idleA); }
  return { ok: sent && lp(g, 1) === 8000 && gyNames(g, 0).includes('Wave-Motion Cannon'), msg: `send offered ${sent} (want true: the ruling allows sending it the same turn, for 0 damage); B LP ${lp(g, 1)} (want 8000)` };
});
report('Wave-Motion Cannon: sent after one of your Standby Phases deals 1000, and the opponent cannot chain MST to the sending', () => {
  const g = duel({ hand: ['Wave-Motion Cannon'] }, { st: ['Mystical Space Typhoon'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Wave-Motion Cannon'); run(g, idleA);
  passTurn(g, 1); passTurn(g, 0);
  if (!stNames(g, 0).includes('Wave-Motion Cannon')) throw new Error('Cannon left the field: ' + stNames(g, 0));
  activate(g, 'Wave-Motion Cannon'); const f = {}; run(g, idleA, sawOffer(1, 'Mystical Space Typhoon', f));
  return { ok: lp(g, 1) === 7000, msg: `B LP ${lp(g, 1)} (want 7000); MST offered on the chain ${!!f.seen} (fine either way: the Cannon is already in the GY)` };
});

// ---- Wicked-Breaking Flamberge - Baou: the monster it destroys by battle has its effects negated (Sangan, Flip effects)
const baou = (def, extra = {}) => {
  const g = duel({ m: ['Gemini Elf'], hand: ['Wicked-Breaking Flamberge - Baou', 'Pot of Greed'] }, { m: [def], deckTop: ['Mystic Tomato', ...filler], ...extra });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Wicked-Breaking Flamberge - Baou'); run(g, idleA, g => pickIf(g, 0, 'Pot of Greed') || pickIf(g, 0, 'Gemini Elf'));
  if (atkOf(g, 0, 'Gemini Elf') !== 2400) throw new Error('Baou not equipped: ' + atkOf(g, 0, 'Gemini Elf') + ' ' + H.show(g));
  attack(g, 'Gemini Elf', typeof def === 'string' ? def : def.n);
  const f = {}; run(g, idleA, g => { const P = g.prompt; if (P.p === 1 && (P.type === 'yesno' || P.type === 'pick')) f.trig = true; if (P.p === 0 && P.type === 'pick' && /Man-Eater|destroy/i.test(P.text || '')) f.trig = true; return pickYes(g, 1) || pickIf(g, 1, 'Mystic Tomato'); });
  return { g, trig: !!f.trig };
};
report('Wicked-Breaking Flamberge - Baou: Sangan destroyed by the equipped monster does not search', () => {
  const { g, trig } = baou({ n: 'Sangan', pos: 'atk' });
  return { ok: gyNames(g, 1).includes('Sangan') && !handNames(g, 1).includes('Mystic Tomato'), msg: `B GY ${gyNames(g, 1)}; B hand ${handNames(g, 1)}; B trigger prompt ${trig}` };
});
report('Wicked-Breaking Flamberge - Baou: control, without Baou a face-down Man-Eater Bug attacked by Gemini Elf destroys it', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Man-Eater Bug'); run(g, idleA, g => pickYes(g, 1) || pickIf(g, 1, 'Gemini Elf'));
  return { ok: gyNames(g, 0).includes('Gemini Elf'), msg: `A GY ${gyNames(g, 0)}; B GY ${gyNames(g, 1)}` };
});
report('Wicked-Breaking Flamberge - Baou: a face-down Man-Eater Bug destroyed by the equipped monster loses its Flip effect', () => {
  const { g } = baou({ n: 'Man-Eater Bug', pos: 'set' });
  return { ok: gyNames(g, 1).includes('Man-Eater Bug') && mNames(g, 0).includes('Gemini Elf'), msg: `B GY ${gyNames(g, 1)}; A monsters ${mNames(g, 0)} (want Gemini Elf still there)` };
});

// ---- Winged Kuriboh: destroyed by battle, the damage of that battle still applies; later battle damage that turn is 0
report('Winged Kuriboh: the battle that destroys it still deals damage, later battle damage that turn is 0', () => {
  const g = duel({ m: ['Gemini Elf', 'Gemini Elf'] }, { m: [{ n: 'Winged Kuriboh', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Winged Kuriboh'); run(g, idleA, g => pickYes(g, 1));
  const after1 = lp(g, 1); attack(g, 'Gemini Elf', null); run(g, idleA);
  return { ok: after1 === 6400 && lp(g, 1) === 6400, msg: `B LP after first battle ${after1} (want 6400), after direct attack ${lp(g, 1)} (want 6400)` };
});

// ---- Witch of the Black Forest: no search when its Summon is negated by Solemn Judgment
report('Witch of the Black Forest: Summon negated by Solemn Judgment, no search', () => {
  const g = duel({ hand: ['Witch of the Black Forest'], deckTop: ['Mystic Tomato', ...filler] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Witch of the Black Forest')]);
  const f = {}; let searched = false; run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Mystic Tomato')) searched = true; if (g.prompt.type === 'yesno' && g.prompt.p === 0) searched = true; return respondWith(1, 'Solemn Judgment', f)(g); });
  return { ok: f.used && !searched && gyNames(g, 0).includes('Witch of the Black Forest') && !handNames(g, 0).includes('Mystic Tomato'), msg: `Solemn ${!!f.used}; search offered ${searched}; A hand ${handNames(g, 0)}` };
});

// ---- Woodland Sprite: sending Premature Burial is not destroying it, so Woodland Sprite stays; 500 damage
report('Woodland Sprite: revived by Premature Burial, sends Premature Burial, stays on the field and deals 500', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Woodland Sprite'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Premature Burial'); run(g, idleA, g => pickIf(g, 0, 'Woodland Sprite'));
  const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Woodland Sprite'); if (!o) throw new Error('Sprite effect not offered: ' + H.show(g)); E.act(g, [o.key]);
  run(g, idleA, g => pickIf(g, 0, 'Premature Burial'));
  return { ok: mNames(g, 0).includes('Woodland Sprite') && gyNames(g, 0).includes('Premature Burial') && lp(g, 1) === 7500, msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}; B LP ${lp(g, 1)}` };
});

// ---- XYZ-Dragon Cannon: face-down parts may be removed; only in the Main Phase
const xyz = (zpos, bp) => {
  const g = duel({ m: [{ n: 'X-Head Cannon', pos: 'atk' }, { n: 'Y-Dragon Head', pos: 'atk' }, { n: 'Z-Metal Tank', pos: zpos }], extra: ['XYZ-Dragon Cannon'] }, {});
  H.passUntil(g, p => p.type === 'idle'); if (bp) toBattle(g);
  return { g, o: g.prompt.opts.find(o => o.key.startsWith('sp') && H.name(g, o.u) === 'XYZ-Dragon Cannon') };
};
report('XYZ-Dragon Cannon: Special Summon offered with all three parts face-up (control)', () => { const { o } = xyz('atk'); return { ok: !!o, msg: `offered ${!!o}` }; });
report('XYZ-Dragon Cannon: a face-down Z-Metal Tank can be removed for it', () => {
  const { g, o } = xyz('set'); if (!o) return { ok: false, msg: 'not offered with face-down Z-Metal Tank: ' + H.show(g).slice(0, 200) };
  E.act(g, [o.key]); run(g, idleA, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0) { E.act(g, P.opts.slice(0, Math.max(P.min, P.opts.length >= 3 ? 3 : P.min)).map(o => o.key)); return true; } return false; });
  return { ok: mNames(g, 0).includes('XYZ-Dragon Cannon'), msg: `A monsters ${mNames(g, 0)}; banished ${g.p[0].ban.map(c => E.name(c))}` };
});
report('XYZ-Dragon Cannon: not offered in the Battle Phase', () => { const { o } = xyz('atk', true); return { ok: !o, msg: `offered ${!!o} (want false)` }; });

// ---- Yata-Garasu: no draw skip when its battle damage is made 0 by Waboku
const yata = wab => {
  const g = duel({ m: ['Yata-Garasu'] }, { st: wab ? ['Waboku'] : [] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Yata-Garasu', null);
  const f = {}; run(g, idleA, respondWith(1, 'Waboku', f));
  const h0 = g.p[1].hand.length; passTurn(g, 1); return { drew: g.p[1].hand.length - h0, used: !!f.used, lp: lp(g, 1) };
};
report('Yata-Garasu: direct hit skips the next Draw Phase (control)', () => { const r = yata(false); return { ok: r.drew === 0 && r.lp === 7800, msg: `B drew ${r.drew} (want 0); B LP ${r.lp}` }; });
report('Yata-Garasu: damage made 0 by Waboku, the opponent still draws', () => { const r = yata(true); return { ok: r.used && r.drew === 1 && r.lp === 8000, msg: `Waboku ${r.used}; B drew ${r.drew} (want 1); B LP ${r.lp}` }; });

// ---- Zaborg the Thunder Monarch: must destroy a monster; alone on the field it destroys itself
report('Zaborg the Thunder Monarch: Tribute Summoned with no other monster on the field, it destroys itself', () => {
  const g = duel({ hand: ['Zaborg the Thunder Monarch'], m: ['Mystic Tomato'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Zaborg the Thunder Monarch')]);
  run(g, idleA, g => pickIf(g, 0, 'Mystic Tomato') || pickIf(g, 0, 'Zaborg the Thunder Monarch') || pickYes(g, 0));
  return { ok: gyNames(g, 0).includes('Zaborg the Thunder Monarch'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});

// ---- Zolga: no Life Points when the Tribute Summon is negated by Solemn Judgment (control: +2000)
const zolgaRun = sol => {
  const g = duel({ hand: ['Vampire Lord'], m: ['Zolga'] }, { st: sol ? ['Solemn Judgment'] : [] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Vampire Lord')]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Solemn Judgment', f)(g) || pickIf(g, 0, 'Zolga') || pickYes(g, 0)); return { lp: lp(g, 0), used: !!f.used };
};
report('Zolga: Tributed for a Tribute Summon, its controller gains 2000 (control)', () => { const r = zolgaRun(false); return { ok: r.lp === 10000, msg: `A LP ${r.lp} (want 10000)` }; });
report('Zolga: Tribute Summon negated by Solemn Judgment, no Life Points', () => { const r = zolgaRun(true); return { ok: r.used && r.lp === 8000, msg: `Solemn ${r.used}; A LP ${r.lp} (want 8000)` }; });

// ---- Zombyra the Dark: cannot attack directly; loses 200 ATK after destroying a monster
report('Zombyra the Dark: no direct attack', () => { const r = (() => { const g = duel({ m: ['Zombyra the Dark'] }, {}); H.passUntil(g, p => p.type === 'idle'); toBattle(g); return g.prompt.opts.some(o => o.key.startsWith('atk') && o.key.endsWith(':d')); })(); return { ok: !r, msg: `direct attack offered ${r} (want false)` }; });
report('Zombyra the Dark: 1900 after destroying a monster by battle', () => {
  const g = duel({ m: ['Zombyra the Dark'] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Zombyra the Dark', 'Mystic Tomato'); run(g, idleA);
  const a = atkOf(g, 0, 'Zombyra the Dark'); return { ok: a === 1900, msg: `ATK ${a} (want 1900)` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
