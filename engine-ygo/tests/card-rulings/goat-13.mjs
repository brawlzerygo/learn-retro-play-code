// Goat card rulings batch 13 (play/.audit/goat-rules/batch-13.json, goatformat.com Individual Card Rulings, Robbin' Goblin to Slate Warrior):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-13.mjs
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

// ---- Rocket Jumper / Shadowslayer: Rocket Jumper looks at the whole field, Shadowslayer only at the monsters
const directOffered = (atk, oppSide) => {
  const g = duel({ m: [atk] }, oppSide);
  H.passUntil(g, p => p.type === 'idle'); toBattle(g);
  return !!g.prompt.opts.find(o => o.key.startsWith('atk') && o.key.endsWith(':d') && H.name(g, o.u) === atk);
};
report('Rocket Jumper: can attack directly when the opponent has only Defense Position monsters (control)', () => {
  const r = directOffered('Rocket Jumper', { m: [{ n: 'Big Shield Gardna', pos: 'def' }] }); return { ok: r, msg: `direct attack offered ${r}` };
});
report('Rocket Jumper: cannot attack directly when the opponent also has a Set Spell/Trap', () => {
  const r = directOffered('Rocket Jumper', { m: [{ n: 'Big Shield Gardna', pos: 'def' }], st: ['Waboku'] }); return { ok: !r, msg: `direct attack offered ${r} (want false)` };
});
report('Shadowslayer: can attack directly with only Defense Position monsters even if the opponent has a Set Spell/Trap', () => {
  const r = directOffered('Shadowslayer', { m: [{ n: 'Big Shield Gardna', pos: 'def' }], st: ['Waboku'] }); return { ok: r, msg: `direct attack offered ${r} (want true)` };
});

// ---- Rod of the Mind's Eye: battle damage becomes 1000; Gravekeeper's Vassal's damage is effect damage, so Rod does not apply
report("Rod of the Mind's Eye: equipped Rocket Jumper (800) deals 1000 on a direct attack", () => {
  const g = duel({ m: ['Rocket Jumper'], hand: ["Rod of the Mind's Eye"] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, "Rod of the Mind's Eye"); run(g, idleA, g => pickIf(g, 0, 'Rocket Jumper'));
  attack(g, 'Rocket Jumper', null); run(g, idleA);
  return { ok: g.p[1].lp === 7000, msg: `B LP ${g.p[1].lp} (want 7000)` };
});
report("Rod of the Mind's Eye: Gravekeeper's Vassal (700) still deals 700 (effect damage)", () => {
  const g = duel({ m: ["Gravekeeper's Vassal"], hand: ["Rod of the Mind's Eye"] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, "Rod of the Mind's Eye"); run(g, idleA, g => pickIf(g, 0, "Gravekeeper's Vassal"));
  attack(g, "Gravekeeper's Vassal", null); run(g, idleA);
  return { ok: g.p[1].lp === 7300, msg: `B LP ${g.p[1].lp} (want 7300)` };
});
report("Rod of the Mind's Eye: Waboku reduces the 1000 to 0", () => {
  const g = duel({ m: ['Rocket Jumper'], hand: ["Rod of the Mind's Eye"] }, { st: ['Waboku'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, "Rod of the Mind's Eye"); run(g, idleA, g => pickIf(g, 0, 'Rocket Jumper'));
  attack(g, 'Rocket Jumper', null); const f = {}; run(g, idleA, respondWith(1, 'Waboku', f));
  return { ok: f.used && g.p[1].lp === 8000, msg: `Waboku used ${f.used}; B LP ${g.p[1].lp} (want 8000)` };
});

// ---- Roc from the Valley of Haze: discarded as a cost (Magic Jammer), it still goes back to the Deck
report('Roc from the Valley of Haze: discarded as the cost of Magic Jammer, it is shuffled into the Deck', () => {
  const g = duel({ hand: ['Pot of Greed'] }, { st: ['Magic Jammer'], hand: ['Roc from the Valley of Haze'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  const f = {}; run(g, idleA, g => respondWith(1, 'Magic Jammer', f)(g) || pickIf(g, 1, 'Roc from the Valley of Haze'));
  const inDeck = deckNames(g, 1).includes('Roc from the Valley of Haze');
  return { ok: f.used && inDeck && !gyNames(g, 1).includes('Roc from the Valley of Haze'), msg: `Jammer used ${f.used}; Roc in B Deck ${inDeck}; B GY ${gyNames(g, 1)}` };
});

// ---- Rope of Life: discarding the hand is a cost of at least 1 card
const ropeOffered = hand => {
  const g = duel({ m: [{ n: 'Gemini Elf', pos: 'atk' }] }, { m: [{ n: 'Big Shield Gardna', pos: 'atk' }], st: ['Rope of Life'], hand });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Big Shield Gardna');
  const f = {}; run(g, idleA, sawOffer(1, 'Rope of Life', f)); return { seen: !!f.seen, gy: gyNames(g, 1) };
};
report('Rope of Life: offered when a monster is destroyed by battle and you have a card in hand (control)', () => {
  const r = ropeOffered(['Pot of Greed']); return { ok: r.seen, msg: `offered ${r.seen}; B GY ${r.gy}` };
});
report('Rope of Life: not offered with an empty hand', () => {
  const r = ropeOffered([]); return { ok: !r.seen, msg: `offered ${r.seen} (want false)` };
});

// ---- Royal Command: chained to a Flip effect from a Flip Summon it negates it; not in the Damage Step
report('Royal Command: chained to Magician of Faith flipped by Flip Summon, the effect is negated', () => {
  const g = duel({ m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] }, { st: ['Royal Command'] }, 0);
  g.p[0].m.filter(Boolean).forEach(c => { c.turnSet = -1; });
  H.passUntil(g, p => p.type === 'idle');
  const fs = g.prompt.opts.find(o => /flip/i.test(o.label) || o.key.startsWith('pos'));
  if (!fs) throw new Error('no flip summon: ' + H.show(g)); E.act(g, [fs.key]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Royal Command', f)(g) || pickIf(g, 0, 'Pot of Greed'));
  return { ok: f.used && !handNames(g, 0).includes('Pot of Greed'), msg: `Royal Command used ${f.used}; A hand ${handNames(g, 0)} (want no Pot of Greed)` };
});

const flipSummon = (g, n) => { const fs = g.prompt.opts.find(o => (/flip/i.test(o.label) || o.key.startsWith('pos')) && H.name(g, o.u) === n); if (!fs) throw new Error('no flip summon: ' + H.show(g)); E.act(g, [fs.key]); };
report('Royal Command: control, Magician of Faith Flip Summoned without Royal Command returns Pot of Greed', () => {
  const g = duel({ m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] }, { st: ['Waboku'] });
  H.passUntil(g, p => p.type === 'idle'); flipSummon(g, 'Magician of Faith');
  run(g, idleA, g => pickIf(g, 0, 'Pot of Greed') || pickYes(g, 0));
  return { ok: handNames(g, 0).includes('Pot of Greed'), msg: `A hand ${handNames(g, 0)}` };
});
report('Royal Command: cannot be chained when a face-down Magician of Faith is flipped by an attack (Damage Step)', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'], st: ['Royal Command'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Magician of Faith');
  let seenInDS = false; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 1, 'Royal Command') && g.chain.length) seenInDS = true; return pickIf(g, 1, 'Pot of Greed') || pickYes(g, 1); });
  return { ok: !seenInDS && handNames(g, 1).includes('Pot of Greed'), msg: `Royal Command offered on the chain ${seenInDS} (want false); B hand ${handNames(g, 1)} (want Pot of Greed back)` };
});

// ---- Royal Oppression: negates Monster Reborn when chained; not in the Damage Step (Mystic Tomato)
report('Royal Oppression: chained to Monster Reborn, no monster is Special Summoned', () => {
  const g = duel({ hand: ['Monster Reborn'], gy: ['Jinzo'] }, { st: [{ n: 'Royal Oppression', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Monster Reborn');
  const f = {}; run(g, idleA, g => respondWith(1, 'Royal Oppression', f)(g) || pickIf(g, 0, 'Jinzo'));
  return { ok: f.used && !mNames(g, 0).includes('Jinzo') && g.p[1].lp === 7200, msg: `Oppression used ${f.used}; A monsters ${mNames(g, 0)}; B LP ${g.p[1].lp}` };
});
report('Royal Oppression: cannot be used on Mystic Tomato’s Special Summon in the Damage Step', () => {
  const g = duel({ m: ['Gemini Elf'], st: [{ n: 'Royal Oppression', pos: 'up' }] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }], deckTop: ['Mystic Tomato', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Mystic Tomato');
  const f = {}; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 0, 'Royal Oppression')) f.seen = true; return pickYes(g, 1) || pickIf(g, 1, 'Mystic Tomato'); });
  return { ok: !f.seen && mNames(g, 1).includes('Mystic Tomato'), msg: `Oppression offered ${!!f.seen} (want false); B monsters ${mNames(g, 1)}` };
});

// ---- Sakuretsu Armor: Book of Moon chained by the attacker flips the attacker face-down, so it is not destroyed
report('Sakuretsu Armor: turn player chains Book of Moon to flip the attacker face-down, it survives', () => {
  const g = duel({ m: ['Gemini Elf'], st: ['Book of Moon'] }, { st: ['Sakuretsu Armor'] });
  H.passUntil(g, p => p.type === 'idle'); toBattle(g);
  E.act(g, [g.prompt.opts.find(o => o.key.startsWith('atk') && o.key.endsWith(':d')).key]);
  const s = {}, b = {}; run(g, idleA, g => respondWith(1, 'Sakuretsu Armor', s)(g) || (s.used && respondWith(0, 'Book of Moon', b)(g)) || pickIf(g, 0, 'Gemini Elf'));
  return { ok: s.used && b.used && mNames(g, 0).includes('Gemini Elf'), msg: `Sakuretsu ${s.used}, Book ${b.used}; A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});

// ---- Sangan
report('Sangan: summon negated by Solemn Judgment, no search', () => {
  const g = duel({ hand: ['Sangan'] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Sangan')]);
  const f = {}; let searched = false; run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && /hand|Add/i.test(g.prompt.text || '')) searched = true; return respondWith(1, 'Solemn Judgment', f)(g); });
  return { ok: f.used && !searched && handNames(g, 0).length === 0 && gyNames(g, 0).includes('Sangan'), msg: `Solemn ${f.used}; search prompt ${searched}; A hand ${handNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});
report('Sangan: your Sangan taken with Change of Heart and destroyed, you (the owner) search', () => {
  const g = duel({ hand: ['Change of Heart'], m: ['Exiled Force'] }, { m: ['Sangan'], deckTop: ['Mystic Tomato', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart'); run(g, idleA, g => pickIf(g, 0, 'Sangan'));
  // tribute Exiled Force to destroy the borrowed Sangan
  activate(g, 'Exiled Force'); run(g, idleA, g => pickIf(g, 0, 'Sangan') || pickIf(g, 1, 'Mystic Tomato'));
  return { ok: gyNames(g, 1).includes('Sangan') && handNames(g, 1).includes('Mystic Tomato'), msg: `B GY ${gyNames(g, 1)}; B hand ${handNames(g, 1)}; A hand ${handNames(g, 0)}` };
});

// ---- Sasuke Samurai: destroys a face-down monster at the start of the Damage Step, not flipped, not "by battle"
const sasuke = (def, deckB = filler) => {
  const g = duel({ m: ['Sasuke Samurai'] }, { m: [{ n: def, pos: 'set' }], deckTop: deckB });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Sasuke Samurai', def);
  const f = {}; run(g, idleA, g => { if (g.prompt.p === 1 && (g.prompt.type === 'yesno' || g.prompt.type === 'pick')) f.trig = (f.trig || '') + `[${g.prompt.text}]`; return pickYes(g, 1) || pickIf(g, 1, 'Mystic Tomato') || pickIf(g, 1, 'Giant Rat'); });
  return { g, trig: f.trig || '' };
};
report('Sasuke Samurai: face-down Mystic Tomato is destroyed by the effect, so it does not Special Summon', () => {
  const { g } = sasuke('Mystic Tomato', ['Mystic Tomato', ...filler]);
  return { ok: gyNames(g, 1).includes('Mystic Tomato') && mNames(g, 1).length === 0 && g.p[1].lp === 8000, msg: `B GY ${gyNames(g, 1)}; B monsters ${mNames(g, 1)}; B LP ${g.p[1].lp}` };
});
report('Sasuke Samurai: face-down Sangan destroyed by the effect still searches', () => {
  const { g } = sasuke('Sangan', ['Mystic Tomato', ...filler]);
  return { ok: gyNames(g, 1).includes('Sangan') && handNames(g, 1).includes('Mystic Tomato'), msg: `B GY ${gyNames(g, 1)}; B hand ${handNames(g, 1)}` };
});
report('Sasuke Samurai: face-down Magician of Faith is not flipped, no Flip effect', () => {
  const g = duel({ m: ['Sasuke Samurai'] }, { m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Sasuke Samurai', 'Magician of Faith');
  run(g, idleA, g => pickIf(g, 1, 'Pot of Greed') || pickYes(g, 1));
  return { ok: gyNames(g, 1).includes('Magician of Faith') && !handNames(g, 1).includes('Pot of Greed'), msg: `B GY ${gyNames(g, 1)}; B hand ${handNames(g, 1)}` };
});

// ---- Scapegoat: no Summons that turn, but you can Set
report('Scapegoat: after it resolves you cannot Normal Summon but can Set', () => {
  const g = duel({ hand: ['Scapegoat', 'Gemini Elf'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Scapegoat'); run(g, idleA);
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns') && H.name(g, o.u) === 'Gemini Elf'), set = g.prompt.opts.some(o => o.key.startsWith('set') && H.name(g, o.u) === 'Gemini Elf');
  return { ok: mNames(g, 0).length === 4 && !ns && set, msg: `tokens ${mNames(g, 0).length}; Normal Summon offered ${ns} (want false); Set offered ${set} (want true)` };
});
report('Scapegoat: not offered after you Normal Summoned this turn', () => {
  const g = duel({ hand: ['Gemini Elf'], st: ['Scapegoat'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const before = !!offer(g, 0, 'Scapegoat');
  E.act(g, [optKey(g, 'ns', 'Gemini Elf')]); run(g, idleA);
  const after = !!offer(g, 0, 'Scapegoat'); return { ok: before && !after, msg: `offered before ${before} (want true), after Summon ${after} (want false)` };
});

// ---- Skill Drain
report('Skill Drain: Sangan destroyed while Skill Drain is active still searches (Graveyard effect)', () => {
  const g = duel({ m: ['Exiled Force'] }, { m: ['Sangan'], st: [{ n: 'Skill Drain', pos: 'up' }], deckTop: ['Mystic Tomato', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Exiled Force'); run(g, idleA, g => pickIf(g, 0, 'Sangan') || pickIf(g, 1, 'Mystic Tomato'));
  return { ok: gyNames(g, 1).includes('Sangan') && handNames(g, 1).includes('Mystic Tomato'), msg: `B GY ${gyNames(g, 1)}; B hand ${handNames(g, 1)}` };
});
const skillDrainOffered = mB => {
  const g = duel({ hand: ['Pot of Greed'] }, { m: mB, st: ['Skill Drain'] });
  H.passUntil(g, p => p.type === 'idle'); const f = {}; activate(g, 'Pot of Greed'); run(g, idleA, sawOffer(1, 'Skill Drain', f)); return !!f.seen;
};
report('Skill Drain: can be activated with no Jinzo (control)', () => { const r = skillDrainOffered(['Gemini Elf']); return { ok: r, msg: `offered ${r}` }; });
report('Skill Drain: cannot be activated while Jinzo is face-up', () => { const r = skillDrainOffered(['Jinzo']); return { ok: !r, msg: `offered ${r} (want false)` }; });
report('Skill Drain: chained to a Flip Summoned Magician of Faith’s effect, it negates it', () => {
  const g = duel({ m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] }, { st: ['Skill Drain'] });
  H.passUntil(g, p => p.type === 'idle'); flipSummon(g, 'Magician of Faith');
  const f = {}; run(g, idleA, g => respondWith(1, 'Skill Drain', f)(g) || pickIf(g, 0, 'Pot of Greed'));
  return { ok: f.used && !handNames(g, 0).includes('Pot of Greed'), msg: `Skill Drain used ${f.used}; A hand ${handNames(g, 0)} (want no Pot of Greed)` };
});

// ---- Slate Warrior: its "destroyed by battle" effect activates in the Graveyard, so Skill Drain does not stop it
report('Slate Warrior: Defense Position Slate destroyed by battle under Skill Drain still lowers the attacker by 500', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Slate Warrior', pos: 'def' }], st: [{ n: 'Skill Drain', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Slate Warrior'); run(g, idleA);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Gemini Elf'); const atk = E.atk ? E.atk(g, c) : c.atk;
  return { ok: gyNames(g, 1).includes('Slate Warrior') && atk === 1400, msg: `B GY ${gyNames(g, 1)}; Gemini Elf ATK ${atk} (want 1400)` };
});
report('Slate Warrior: control, without Skill Drain the attacker loses 500', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Slate Warrior', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Slate Warrior'); run(g, idleA);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Gemini Elf'); const atk = E.atk ? E.atk(g, c) : c.atk;
  return { ok: atk === 1400, msg: `Gemini Elf ATK ${atk} (want 1400)` };
});
report('Slate Warrior: Blade Knight that destroys it is not lowered (Blade Knight negates it)', () => {
  const g = duel({ m: ['Blade Knight'] }, { m: [{ n: 'Slate Warrior', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Blade Knight', 'Slate Warrior'); run(g, idleA);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Blade Knight'); const atk = E.atk ? E.atk(g, c) : c.atk;
  return { ok: gyNames(g, 1).includes('Slate Warrior') && atk === 2000, msg: `B GY ${gyNames(g, 1)}; Blade Knight ATK ${atk} (want 2000: 1600 + 400, no -500)` };
});
report('Slate Warrior: Gorgon’s Eye does not stop a Defense Position Slate’s -500 (it activates in the Graveyard)', () => {
  const g = duel({ m: ['Gemini Elf'], st: ["Gorgon's Eye"] }, { m: [{ n: 'Slate Warrior', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, "Gorgon's Eye"); run(g, idleA);
  attack(g, 'Gemini Elf', 'Slate Warrior'); run(g, idleA);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Gemini Elf'); const atk = E.atk ? E.atk(g, c) : c.atk;
  return { ok: gyNames(g, 1).includes('Slate Warrior') && atk === 1400, msg: `B GY ${gyNames(g, 1)}; Gemini Elf ATK ${atk} (want 1400)` };
});

report('Slate Warrior: with Grave Protector it is shuffled into the Deck and the attacker still loses 500', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Slate Warrior', pos: 'def' }, { n: 'Grave Protector', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Slate Warrior'); run(g, idleA);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Gemini Elf'); const atk = E.atk ? E.atk(g, c) : c.atk;
  const inDeck = g.p[1].deck.some(c => E.name(c) === 'Slate Warrior');
  return { ok: inDeck && !gyNames(g, 1).includes('Slate Warrior') && atk === 1400, msg: `Slate in B Deck ${inDeck}; B GY ${gyNames(g, 1)}; Gemini Elf ATK ${atk} (want 1400)` };
});

// ---- Royal Keeper: flipped face-up by an attack, the +300 applies after damage calculation
report('Royal Keeper: attacked face-down by Gemini Elf (1900), it is destroyed (DEF 1700, the +300 comes after damage calculation)', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Royal Keeper', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Royal Keeper'); run(g, idleA);
  return { ok: gyNames(g, 1).includes('Royal Keeper') && g.p[0].lp === 8000, msg: `B GY ${gyNames(g, 1)}; A LP ${g.p[0].lp}` };
});

// ---- Sanga of the Thunder: usable even when it was face-down when attacked
report('Sanga of the Thunder: attacked face-down by Jinzo, its effect can still be used', () => {
  const g = duel({ m: ['Jinzo'] }, { m: [{ n: 'Sanga of the Thunder', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Jinzo', 'Sanga of the Thunder');
  const f = {}; run(g, idleA, g => respondWith(1, 'Sanga of the Thunder', f)(g) || pickIf(g, 1, 'Jinzo'));
  return { ok: f.used && mNames(g, 1).includes('Sanga of the Thunder') && mNames(g, 0).includes('Jinzo'), msg: `Sanga used ${f.used}; B monsters ${mNames(g, 1)}; A monsters ${mNames(g, 0)}` };
});

// ---- Shining Angel: the summoned monster can attack; Torrential Tribute can't answer a Damage Step summon
report('Shining Angel: destroyed by battle, Torrential Tribute is not offered on its Damage Step summon', () => {
  const g = duel({ m: ['Gemini Elf'], st: ['Torrential Tribute'] }, { m: [{ n: 'Shining Angel', pos: 'atk' }], deckTop: ['Shining Angel', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Shining Angel');
  const f = {}; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 0, 'Torrential Tribute')) f.seen = true; return pickYes(g, 1) || pickIf(g, 1, 'Shining Angel'); });
  return { ok: !f.seen && mNames(g, 1).includes('Shining Angel'), msg: `Torrential offered ${!!f.seen} (want false); B monsters ${mNames(g, 1)}` };
});
report('Shining Angel: the monster it summons in your Battle Phase can still attack', () => {
  const g = duel({ m: [{ n: 'Shining Angel', pos: 'atk' }], deckTop: ['Shining Angel', ...filler] }, { m: [{ n: 'Gemini Elf', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Shining Angel', 'Gemini Elf');
  run(g, g => idleA(g) && g.phase !== undefined && g.chain.length === 0 && mNames(g, 0).includes('Shining Angel') && !!g.prompt.opts.find(o => o.key === 'endbp' || o.key.startsWith('atk')), g => pickYes(g, 0) || pickIf(g, 0, 'Shining Angel'));
  const can = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Shining Angel');
  return { ok: can, msg: `new Shining Angel can attack ${can}; A monsters ${mNames(g, 0)}; ` + H.show(g).slice(0, 200) };
});

// ---- Skilled Dark Magician: a counter only when the Spell resolves (Magic Jammer: none; Imperial Order: still one)
const sdmCtr = g => { const c = g.p[0].m.find(c => c && E.name(c) === 'Skilled Dark Magician'); const k = c && c.ctr; return k ? Object.values(k).reduce((a, b) => a + (typeof b === 'number' ? b : (b.count || 0)), 0) : 0; };
report('Skilled Dark Magician: control, Pot of Greed resolving gives 1 Spell Counter', () => {
  const g = duel({ m: ['Skilled Dark Magician'], hand: ['Pot of Greed'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed'); run(g, idleA);
  return { ok: sdmCtr(g) === 1, msg: `counters ${sdmCtr(g)} (want 1); raw ${JSON.stringify(g.p[0].m.find(c => c && E.name(c) === 'Skilled Dark Magician').ctr)}` };
});
report('Skilled Dark Magician: no counter when Magic Jammer negates the Spell', () => {
  const g = duel({ m: ['Skilled Dark Magician'], hand: ['Pot of Greed'] }, { st: ['Magic Jammer'], hand: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  const f = {}; run(g, idleA, g => respondWith(1, 'Magic Jammer', f)(g) || pickIf(g, 1, 'Gemini Elf'));
  return { ok: f.used && sdmCtr(g) === 0, msg: `Jammer used ${f.used}; counters ${sdmCtr(g)} (want 0)` };
});
report('Skilled Dark Magician: Imperial Order chained to the Spell, it still gets a counter', () => {
  const g = duel({ m: ['Skilled Dark Magician'], hand: ['Pot of Greed'] }, { st: ['Imperial Order'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  const f = {}; run(g, idleA, respondWith(1, 'Imperial Order', f));
  return { ok: f.used && sdmCtr(g) === 1 && handNames(g, 0).length === 0, msg: `Imperial Order used ${f.used}; counters ${sdmCtr(g)} (want 1); A hand ${handNames(g, 0)} (want none drawn)` };
});

// ---- Secret Barrel: a card the opponent chains is still counted
report('Secret Barrel: opponent chains Mystical Space Typhoon (their only card), still 200 damage', () => {
  const g = duel({ st: ['Secret Barrel', 'Waboku'] }, { st: ['Mystical Space Typhoon'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Secret Barrel');
  const f = {}; run(g, idleA, g => respondWith(1, 'Mystical Space Typhoon', f)(g) || pickIf(g, 1, 'Waboku'));
  return { ok: f.used && g.p[1].lp === 7800, msg: `MST used ${f.used}; B LP ${g.p[1].lp} (want 7800)` };
});

// ---- Skull Knight #2: no Special Summon when the Fiend's Tribute Summon is negated
report('Skull Knight #2: control, Tributed for Summoned Skull, another Skull Knight #2 comes from the Deck', () => {
  const g = duel({ m: ['Skull Knight #2'], hand: ['Summoned Skull'], deckTop: ['Skull Knight #2', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Summoned Skull')]); run(g, idleA, g => pickIf(g, 0, 'Skull Knight #2') || pickYes(g, 0));
  return { ok: mNames(g, 0).includes('Skull Knight #2') && mNames(g, 0).includes('Summoned Skull'), msg: `A monsters ${mNames(g, 0)}` };
});
report('Skull Knight #2: Summoned Skull’s Tribute Summon negated by Solemn Judgment, no Special Summon', () => {
  const g = duel({ m: ['Skull Knight #2'], hand: ['Summoned Skull'], deckTop: ['Skull Knight #2', ...filler] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Summoned Skull')]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Solemn Judgment', f)(g) || pickIf(g, 0, 'Skull Knight #2') || pickYes(g, 0));
  return { ok: f.used && !mNames(g, 0).includes('Skull Knight #2'), msg: `Solemn ${f.used}; A monsters ${mNames(g, 0)} (want none)` };
});

// ---- Ryu Senshi: a Spell that targets it is negated and destroyed; Dark Hole (no target) is not; Netrep: only Normal Traps
report('Ryu Senshi: Book of Moon targeting it is negated', () => {
  const g = duel({ hand: ['Book of Moon'] }, { m: ['Ryu Senshi'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Book of Moon'); run(g, idleA, g => pickIf(g, 0, 'Ryu Senshi'));
  const c = g.p[1].m.find(c => c && E.name(c) === 'Ryu Senshi');
  return { ok: c && c.pos !== 'set' && gyNames(g, 0).includes('Book of Moon'), msg: `Ryu Senshi pos ${c && c.pos}; A GY ${gyNames(g, 0)}` };
});
report('Ryu Senshi: cannot negate a Continuous Trap (Call of the Haunted)', () => {
  const g = duel({ st: ['Call of the Haunted'], gy: ['Jinzo'] }, { m: ['Ryu Senshi'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Call of the Haunted');
  const f = {}; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 1, 'Ryu Senshi')) f.seen = true; return pickIf(g, 0, 'Jinzo'); });
  return { ok: !f.seen && mNames(g, 0).includes('Jinzo'), msg: `Ryu Senshi offered ${!!f.seen} (want false); A monsters ${mNames(g, 0)}` };
});
report('Ryu Senshi: can negate a Normal Trap (Waboku) (control)', () => {
  const g = duel({ st: ['Waboku'] }, { m: ['Ryu Senshi'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Waboku');
  const f = {}; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 1, 'Ryu Senshi')) f.seen = true; return false; });
  return { ok: !!f.seen, msg: `Ryu Senshi offered ${!!f.seen}` };
});

// ---- Royal Decree (Netrep): Skill Drain was up when Jinzo was summoned; Royal Decree later negates Skill Drain, then Jinzo negates both
report('Royal Decree: with Skill Drain and Jinzo face-up, after Royal Decree resolves Jinzo stops Traps (a Set Waboku cannot be activated)', () => {
  const g = duel({ m: ['Gemini Elf'], hand: ['Jinzo'], st: [{ n: 'Skill Drain', pos: 'up' }, 'Royal Decree', 'Waboku'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Jinzo')]); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  if (!mNames(g, 0).includes('Jinzo')) throw new Error('Jinzo not summoned: ' + mNames(g, 0));
  const wab0 = !!offer(g, 0, 'Waboku');
  activate(g, 'Royal Decree'); run(g, idleA);
  const decree = stNames(g, 0).includes('Royal Decree'), wab = !!offer(g, 0, 'Waboku');
  return { ok: wab0 && decree && !wab, msg: `Waboku offered before Decree ${wab0} (want true: Skill Drain negates Jinzo); Royal Decree on field ${decree}; Waboku offered after ${wab} (want false); A S/T ${stNames(g, 0)}` };
});

// ---- Silent Swordsman LV5: Fissure picks it (lowest ATK) but it is unaffected, so nothing is destroyed
report('Silent Swordsman LV5: Fissure with Blue-Eyes and LV5 face-up destroys nothing', () => {
  const g = duel({ hand: ['Fissure'] }, { m: ['Blue-Eyes White Dragon', 'Silent Swordsman LV5'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Fissure'); run(g, idleA, g => pickIf(g, 0, 'Silent Swordsman LV5'));
  return { ok: mNames(g, 1).length === 2, msg: `B monsters ${mNames(g, 1)} (want both); B GY ${gyNames(g, 1)}` };
});

// ---- Ryu Kokki vs Dark Magician of Chaos: both are removed from play
report('Ryu Kokki: Dark Magician of Chaos attacks it, both end up removed from play', () => {
  const g = duel({ m: ['Dark Magician of Chaos'] }, { m: [{ n: 'Ryu Kokki', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Dark Magician of Chaos', 'Ryu Kokki'); run(g, idleA);
  const ba = g.p[0].ban.map(c => E.name(c)), bb = g.p[1].ban.map(c => E.name(c));
  return { ok: ba.includes('Dark Magician of Chaos') && bb.includes('Ryu Kokki'), msg: `A banished ${ba}; B banished ${bb}; A GY ${gyNames(g, 0)}; A monsters ${mNames(g, 0)}` };
});

// ---- Shifting Shadows: needs 2 or more face-down Defense Position monsters
report('Shifting Shadows: not offered with only 1 face-down monster', () => {
  const g = duel({ m: [{ n: 'Sangan', pos: 'set' }], st: [{ n: 'Shifting Shadows', pos: 'up' }] }, {});
  H.passUntil(g, p => p.type === 'idle'); const one = !!offer(g, 0, 'Shifting Shadows');
  const g2 = duel({ m: [{ n: 'Sangan', pos: 'set' }, { n: 'Gemini Elf', pos: 'set' }], st: [{ n: 'Shifting Shadows', pos: 'up' }] }, {});
  H.passUntil(g2, p => p.type === 'idle'); const two = !!offer(g2, 0, 'Shifting Shadows');
  return { ok: !one && two, msg: `offered with 1 ${one} (want false), with 2 ${two} (want true)` };
});

// ---- Serial Spell: discarding the hand is a cost, so it can't be used with an empty hand
const serialOffered = hand => {
  const g = duel({ hand: ['Pot of Greed', ...hand], st: ['Serial Spell'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed'); const f = {}; run(g, idleA, sawOffer(0, 'Serial Spell', f)); return !!f.seen;
};
report('Serial Spell: offered on your Pot of Greed with another card in hand (control)', () => { const r = serialOffered(['Gemini Elf']); return { ok: r, msg: `offered ${r}` }; });
report('Serial Spell: not offered when it is Set and your hand is empty', () => { const r = serialOffered([]); return { ok: !r, msg: `offered ${r} (want false)` }; });

// ---- Sacred Phoenix of Nephthys: a Summon negated by Solemn Judgment counts as destroyed by a card effect, so it comes back next Standby Phase
report('Sacred Phoenix of Nephthys: Tribute Summon negated by Solemn Judgment, it is Special Summoned in your next Standby Phase', () => {
  const g = duel({ m: ['Gemini Elf', 'Sangan'], hand: ['Sacred Phoenix of Nephthys'] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns', 'Sacred Phoenix of Nephthys')]);
  const f = {}; run(g, idleA, g => respondWith(1, 'Solemn Judgment', f)(g) || pickIf(g, 0, 'Gemini Elf') || pickIf(g, 0, 'Sangan'));
  const inGy = gyNames(g, 0).includes('Sacred Phoenix of Nephthys');
  endTurn(g); run(g, idleB); endTurn(g); run(g, idleA, g => pickYes(g, 0));
  return { ok: f.used && inGy && mNames(g, 0).includes('Sacred Phoenix of Nephthys'), msg: `Solemn ${f.used}; in GY after ${inGy}; A monsters turn 3 ${mNames(g, 0)}` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
