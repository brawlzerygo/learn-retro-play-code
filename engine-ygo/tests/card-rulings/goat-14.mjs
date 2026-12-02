// Goat card rulings batch 14 (play/.audit/goat-rules/batch-14.json, goatformat.com Individual Card Rulings, Smoke Grenade of the Thief to The Agent of Judgment - Saturn):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-14.mjs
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
const isDown = c => !!c && (c.pos === 'set' || c.facedown === true || c.faceup === false);
const mCard = (g, p, n) => g.p[p].m.find(c => c && E.name(c) === n);
const stCard = (g, p, n) => g.p[p].st.find(c => c && E.name(c) === n);
const passA = g => H.passUntil(g, p => p.type === 'idle');
const banNames = (g, p) => g.p[p].ban.map(c => E.name(c));

// ---- Smoke Grenade of the Thief: only when destroyed directly while equipped
// A equips it to Gemini Elf, then B (on its own turn) destroys it with Dust Tornado; B's hand holds Sangan plus its draw
const smokeThenB = (bSide, onB) => {
  const g = duel({ m: ['Gemini Elf'], hand: ['Smoke Grenade of the Thief'] }, { hand: ['Sangan'], ...bSide });
  passA(g); activate(g, 'Smoke Grenade of the Thief');
  const f = {}; run(g, idleA, g => (bSide.react ? respondWith(1, bSide.react, f)(g) : false) || pickIf(g, 0, 'Gemini Elf') || pickIf(g, 1, 'Smoke Grenade of the Thief'));
  if (onB) { endTurn(g); run(g, idleB); onB(g); }
  return { g, f };
};
const dtOnSmoke = g => { activate(g, 'Dust Tornado'); run(g, idleB, g => pickIf(g, 1, 'Smoke Grenade of the Thief') || pickYes(g, 0) || pickYes(g, 1)); };
report('Smoke Grenade of the Thief: destroyed directly by Dust Tornado while equipped, B discards a card (control)', () => {
  let h0; const { g } = smokeThenB({ st: ['Dust Tornado'] }, g => { h0 = g.p[1].hand.length; dtOnSmoke(g); });
  return { ok: gyNames(g, 0).includes('Smoke Grenade of the Thief') && g.p[1].hand.length === h0 - 1, msg: `B hand ${h0} -> ${g.p[1].hand.length} (want one fewer); B GY ${gyNames(g, 1)}` };
});
report('Smoke Grenade of the Thief: Mystical Space Typhoon chained to its activation, no discard', () => {
  const { g, f } = smokeThenB({ st: ['Mystical Space Typhoon'], react: 'Mystical Space Typhoon' });
  return { ok: f.used && handNames(g, 1).includes('Sangan') && gyNames(g, 0).includes('Smoke Grenade of the Thief'), msg: `MST used ${f.used}; B hand ${handNames(g, 1)}; A GY ${gyNames(g, 0)}` };
});
report('Smoke Grenade of the Thief: destroyed by Dust Tornado while Imperial Order is face-up, its effect does not activate', () => {
  let h0, io; const { g } = smokeThenB({ st: ['Imperial Order', 'Dust Tornado'] }, g => {
    activate(g, 'Imperial Order'); run(g, idleB); io = stNames(g, 1).includes('Imperial Order'); h0 = g.p[1].hand.length; dtOnSmoke(g);
  });
  return { ok: io && gyNames(g, 0).includes('Smoke Grenade of the Thief') && g.p[1].hand.length === h0, msg: `Imperial Order face-up ${io}; Smoke in A GY ${gyNames(g, 0).includes('Smoke Grenade of the Thief')}; B hand ${h0} -> ${g.p[1].hand.length} (want no discard); B GY ${gyNames(g, 1)}` };
});

// ---- Snatch Steal
report('Snatch Steal: Ojama Trio chained fills the zones, the targeted monster is destroyed', () => {
  const g = duel({ m: ['Sangan', 'Mystic Tomato'], hand: ['Snatch Steal'] }, { m: ['Gemini Elf'], st: ['Ojama Trio'] });
  passA(g); activate(g, 'Snatch Steal'); const f = {};
  run(g, idleA, g => respondWith(1, 'Ojama Trio', f)(g) || pickIf(g, 0, 'Gemini Elf'));
  return { ok: f.used && gyNames(g, 1).includes('Gemini Elf'), msg: `Ojama used ${f.used}; A monsters ${mNames(g, 0)}; B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)} (want Gemini Elf destroyed)` };
});
report('Snatch Steal: the stolen monster turned face-down (Book of Moon) stays with the Snatch Steal player', () => {
  const g = duel({ hand: ['Snatch Steal', 'Book of Moon'] }, { m: ['Gemini Elf'] });
  passA(g); activate(g, 'Snatch Steal'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const stolen = mNames(g, 0).includes('Gemini Elf');
  activate(g, 'Book of Moon'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  return { ok: stolen && mNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('Snatch Steal'), msg: `stolen ${stolen}; A monsters ${mNames(g, 0)}; B monsters ${mNames(g, 1)}; A GY ${gyNames(g, 0)}` };
});
report('Snatch Steal: when Snatch Steal leaves the field, the monster goes back (control)', () => {
  const g = duel({ hand: ['Snatch Steal', 'Mystical Space Typhoon'] }, { m: ['Gemini Elf'] });
  passA(g); activate(g, 'Snatch Steal'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  activate(g, 'Mystical Space Typhoon'); run(g, idleA, g => pickIf(g, 0, 'Snatch Steal'));
  return { ok: mNames(g, 1).includes('Gemini Elf'), msg: `A monsters ${mNames(g, 0)}; B monsters ${mNames(g, 1)}` };
});

// ---- Solar Flare Dragon / Soul-Absorbing Bone Tower: two of them -> no attack possible
const attackOffered = (atk, bm) => { const g = duel({ m: [atk] }, { m: bm }); passA(g); toBattle(g); return g.prompt.opts.filter(o => o.key.startsWith('atk') && H.name(g, o.u) === atk).length; };
report('Solar Flare Dragon: with 2 of them the opponent cannot attack', () => {
  const one = attackOffered('Gemini Elf', ['Solar Flare Dragon']), two = attackOffered('Gemini Elf', ['Solar Flare Dragon', 'Solar Flare Dragon']);
  return { ok: one > 0 && two === 0, msg: `attack options with 1: ${one} (control), with 2: ${two} (want 0)` };
});
report('Soul-Absorbing Bone Tower: with 2 of them and nothing else the opponent cannot attack', () => {
  const one = attackOffered('Gemini Elf', ['Soul-Absorbing Bone Tower']), two = attackOffered('Gemini Elf', ['Soul-Absorbing Bone Tower', 'Soul-Absorbing Bone Tower']);
  return { ok: one > 0 && two === 0, msg: `attack options with 1: ${one} (control), with 2: ${two} (want 0)` };
});

// ---- Spirit Reaper (Goat script 504700038)
report('Spirit Reaper: Special Summoned with Monster Reborn, it is not destroyed', () => {
  const g = duel({ hand: ['Monster Reborn'], gy: ['Spirit Reaper'] }, {});
  passA(g); activate(g, 'Monster Reborn'); run(g, idleA, g => pickIf(g, 0, 'Spirit Reaper'));
  return { ok: mNames(g, 0).includes('Spirit Reaper'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});
report('Spirit Reaper: Special Summoned with Call of the Haunted, it is destroyed (ruling)', () => {
  const g = duel({ st: ['Call of the Haunted'], gy: ['Spirit Reaper'] }, {});
  passA(g); activate(g, 'Call of the Haunted'); run(g, idleA, g => pickIf(g, 0, 'Spirit Reaper'));
  return { ok: !mNames(g, 0).includes('Spirit Reaper') && gyNames(g, 0).includes('Spirit Reaper'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)} (want Reaper destroyed)` };
});
report('Spirit Reaper: targeted by Snatch Steal with Mystical Space Typhoon chained, it survives', () => {
  const g = duel({ hand: ['Snatch Steal'] }, { m: ['Spirit Reaper'], st: ['Mystical Space Typhoon'] });
  passA(g); activate(g, 'Snatch Steal'); const f = {};
  run(g, idleA, g => respondWith(1, 'Mystical Space Typhoon', f)(g) || pickIf(g, 0, 'Spirit Reaper') || pickIf(g, 1, 'Snatch Steal'));
  return { ok: f.used && mNames(g, 1).includes('Spirit Reaper'), msg: `MST used ${f.used}; B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)}` };
});
report('Spirit Reaper: targeted by Book of Moon (turned face-down), it is not destroyed', () => {
  const g = duel({ hand: ['Book of Moon'] }, { m: ['Spirit Reaper'] });
  passA(g); activate(g, 'Book of Moon'); run(g, idleA, g => pickIf(g, 0, 'Spirit Reaper'));
  return { ok: mNames(g, 1).includes('Spirit Reaper'), msg: `B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)}` };
});
report('Spirit Reaper: Book of Moon targeting it is negated by Magic Jammer, it is not destroyed', () => {
  const g = duel({ hand: ['Book of Moon'] }, { m: ['Spirit Reaper'], st: ['Magic Jammer'], hand: ['Sangan'] });
  passA(g); activate(g, 'Book of Moon'); const f = {};
  run(g, idleA, g => respondWith(1, 'Magic Jammer', f)(g) || pickIf(g, 0, 'Spirit Reaper') || pickIf(g, 1, 'Sangan'));
  return { ok: f.used && mNames(g, 1).includes('Spirit Reaper'), msg: `Jammer used ${f.used}; B monsters ${mNames(g, 1)}` };
});
report('Spirit Reaper / Soul Exchange: targeted by Soul Exchange, it is destroyed', () => {
  const g = duel({ hand: ['Soul Exchange'] }, { m: ['Spirit Reaper'] });
  passA(g); activate(g, 'Soul Exchange'); run(g, idleA, g => pickIf(g, 0, 'Spirit Reaper'));
  return { ok: gyNames(g, 1).includes('Spirit Reaper'), msg: `B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)}` };
});
report('Spirit Reaper: direct attack reduced to 0 by Waboku, no discard', () => {
  const g = duel({ m: ['Spirit Reaper'] }, { st: ['Waboku'], hand: ['Sangan'] });
  passA(g); attack(g, 'Spirit Reaper', null); const f = {}; run(g, idleA, respondWith(1, 'Waboku', f));
  return { ok: f.used && handNames(g, 1).includes('Sangan'), msg: `Waboku used ${f.used}; B hand ${handNames(g, 1)}; B LP ${g.p[1].lp}` };
});

// ---- Spear Dragon: changes to Defense even when the damage is 0 (Waboku)
report('Spear Dragon: changes to Defense Position after attacking even with Waboku', () => {
  const g = duel({ m: ['Spear Dragon'] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }], st: ['Waboku'] });
  passA(g); attack(g, 'Spear Dragon', 'Mystic Tomato'); const f = {}; run(g, idleA, g => respondWith(1, 'Waboku', f)(g) || pickYes(g, 1) || pickIf(g, 1, 'Mystic Tomato'));
  const c = mCard(g, 0, 'Spear Dragon');
  return { ok: f.used && c && c.pos === 'def', msg: `Waboku ${f.used}; Spear Dragon pos ${c && c.pos}; B LP ${g.p[1].lp}` };
});

// ---- Spell Absorption: LP gained when the Spell is activated, not after it resolves; nothing if the activation is negated
// Zack, 2026-12-01: the ruling wins over our card text. The 500 come at activation, before anyone responds; a negated activation
// (Magic Jammer) has them taken back, so it ends with no gain.
report('Spell Absorption: the 500 are already gained when the opponent gets to respond to the Spell', () => {
  const g = duel({ st: [{ n: 'Spell Absorption', pos: 'up' }], hand: ['Pot of Greed'] }, { st: ['Mystical Space Typhoon'] });
  passA(g); activate(g, 'Pot of Greed'); let lp = null;
  run(g, idleA, g => { if (lp == null && g.prompt.p === 1 && g.prompt.type === 'respond') lp = g.p[0].lp; return false; });
  return { ok: lp === 8500 && g.p[0].lp === 8500, msg: `A LP in B's response window ${lp} (want 8500); after ${g.p[0].lp} (want 8500)` };
});
report('Spell Absorption: control, activating Pot of Greed gains 500', () => {
  const g = duel({ st: [{ n: 'Spell Absorption', pos: 'up' }], hand: ['Pot of Greed'] }, {});
  passA(g); activate(g, 'Pot of Greed'); run(g, idleA);
  return { ok: g.p[0].lp === 8500, msg: `A LP ${g.p[0].lp} (want 8500)` };
});
report('Spell Absorption: Life Points are owed at activation, so Mystical Space Typhoon chained on it still gives 500 for each Spell', () => {
  const g = duel({ st: [{ n: 'Spell Absorption', pos: 'up' }], hand: ['Pot of Greed'] }, { st: ['Mystical Space Typhoon'] });
  passA(g); activate(g, 'Pot of Greed'); const f = {}; run(g, idleA, g => respondWith(1, 'Mystical Space Typhoon', f)(g) || pickIf(g, 1, 'Spell Absorption'));
  return { ok: f.used && gyNames(g, 0).includes('Spell Absorption') && g.p[0].lp === 9000, msg: `MST used ${f.used}; Absorption in A GY ${gyNames(g, 0).includes('Spell Absorption')}; A LP ${g.p[0].lp} (want 9000: 500 for Pot of Greed and 500 for MST, both activated while it was face-up)` };
});
report('Spell Absorption: the activation negated by Magic Jammer, no Life Points', () => {
  const g = duel({ st: [{ n: 'Spell Absorption', pos: 'up' }], hand: ['Pot of Greed'] }, { st: ['Magic Jammer'], hand: ['Sangan'] });
  passA(g); activate(g, 'Pot of Greed'); const f = {}; run(g, idleA, g => respondWith(1, 'Magic Jammer', f)(g) || pickIf(g, 1, 'Sangan'));
  return { ok: f.used && g.p[0].lp === 8000, msg: `Jammer ${f.used}; A LP ${g.p[0].lp} (want 8000)` };
});

// ---- Spell Canceller via Premature Burial: Premature destroyed (by B's Dust Tornado next turn), Canceller stays
report('Spell Canceller: Special Summoned by Premature Burial, stays when Premature Burial is destroyed', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Spell Canceller'] }, { st: ['Dust Tornado'] });
  passA(g); activate(g, 'Premature Burial'); run(g, idleA, g => pickIf(g, 0, 'Spell Canceller'));
  const up = mNames(g, 0).includes('Spell Canceller'), pb = stNames(g, 0).includes('Premature Burial');
  endTurn(g); run(g, idleB); activate(g, 'Dust Tornado'); run(g, idleB, g => pickIf(g, 1, 'Premature Burial'));
  return { ok: up && pb && mNames(g, 0).includes('Spell Canceller') && gyNames(g, 0).includes('Premature Burial'), msg: `summoned ${up}, Premature on field ${pb}; A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});

report('Spell Canceller: control, a Gemini Elf Special Summoned by Premature Burial is destroyed with it', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Gemini Elf'] }, { st: ['Dust Tornado'] });
  passA(g); activate(g, 'Premature Burial'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const up = mNames(g, 0).includes('Gemini Elf');
  endTurn(g); run(g, idleB); activate(g, 'Dust Tornado'); run(g, idleB, g => pickIf(g, 1, 'Premature Burial'));
  return { ok: up && !mNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('Gemini Elf'), msg: `summoned ${up}; A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)} (want Gemini Elf destroyed)` };
});

// ---- Statue of the Wicked: destroyed by its own controller's Heavy Storm the turn it was Set
report('Statue of the Wicked: destroyed by your own Heavy Storm, you get a Wicked Token', () => {
  const g = duel({ st: ['Statue of the Wicked'], hand: ['Heavy Storm'] }, {});
  passA(g); activate(g, 'Heavy Storm'); run(g, idleA, g => pickYes(g, 0));
  return { ok: mNames(g, 0).some(n => /Wicked Token/.test(n)), msg: `A monsters ${mNames(g, 0)}` };
});

// ---- Stone Statue of the Aztecs / Susa Soldier
report('Stone Statue of the Aztecs: Gemini Elf (1900) into its 2000 DEF takes 200', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Stone Statue of the Aztecs', pos: 'def' }] });
  passA(g); attack(g, 'Gemini Elf', 'Stone Statue of the Aztecs'); run(g, idleA);
  return { ok: g.p[0].lp === 7800, msg: `A LP ${g.p[0].lp} (want 7800)` };
});
report('Susa Soldier: 2000 into Gemini Elf 1900 deals 50', () => {
  const g = duel({ m: ['Susa Soldier'] }, { m: ['Gemini Elf'] });
  passA(g); attack(g, 'Susa Soldier', 'Gemini Elf'); run(g, idleA);
  return { ok: g.p[1].lp === 7950, msg: `B LP ${g.p[1].lp} (want 7950)` };
});

// ---- Strike Ninja: cost is 2 DARK monsters in the Graveyard (Goat text), not on the field
const ninjaOffered = side => { const g = duel({ m: ['Strike Ninja', ...(side.m || [])], gy: side.gy || [] }, {}); passA(g); return !!offer(g, 0, 'Strike Ninja'); };
report('Strike Ninja: offered with 2 DARK monsters in the Graveyard (control)', () => { const r = ninjaOffered({ gy: ['Sangan', 'Spirit Reaper'] }); return { ok: r, msg: `offered ${r}` }; });
report('Strike Ninja: not offered when the only 2 DARK monsters are face-up on the field', () => { const r = ninjaOffered({ m: ['Sangan', 'Spirit Reaper'] }); return { ok: !r, msg: `offered ${r} (want false)` }; });

// ---- Stumbling: Summoned monster goes to face-up Defense Position
report('Stumbling: a Normal Summoned monster becomes face-up Defense Position', () => {
  const g = duel({ hand: ['Gemini Elf'] }, { st: [{ n: 'Stumbling', pos: 'up' }] });
  passA(g); E.act(g, [optKey(g, 'ns:', 'Gemini Elf')]); run(g, idleA, g => pickYes(g, 0) || pickYes(g, 1));
  const c = mCard(g, 0, 'Gemini Elf'); return { ok: c && c.pos === 'def', msg: `pos ${c && c.pos}` };
});

// ---- Tactical Espionage Expert: no Trap Hole on its Normal Summon
const thOffered = n => { const g = duel({ hand: [n] }, { st: ['Trap Hole'] }); passA(g); E.act(g, [optKey(g, 'ns:', n)]); const f = {}; run(g, idleA, sawOffer(1, 'Trap Hole', f)); return !!f.seen; };
report('Tactical Espionage Expert: Trap Hole offered on a Gemini Elf Normal Summon (control)', () => { const r = thOffered('Gemini Elf'); return { ok: r, msg: `offered ${r}` }; });
report('Tactical Espionage Expert: Trap Hole not offered on its Normal Summon', () => { const r = thOffered('Tactical Espionage Expert'); return { ok: !r, msg: `offered ${r} (want false)` }; });

// ---- Swords of Concealing Light: Mystical Space Typhoon chained to its activation -> nothing flips
report('Swords of Concealing Light: destroyed by a chained Mystical Space Typhoon, no monster is turned face-down', () => {
  const g = duel({ hand: ['Swords of Concealing Light'] }, { m: ['Gemini Elf'], st: ['Mystical Space Typhoon'] });
  passA(g); activate(g, 'Swords of Concealing Light'); const f = {}; run(g, idleA, g => respondWith(1, 'Mystical Space Typhoon', f)(g) || pickIf(g, 1, 'Swords of Concealing Light'));
  const c = mCard(g, 1, 'Gemini Elf'); return { ok: f.used && c && !isDown(c), msg: `MST ${f.used}; Gemini pos ${c && c.pos}` };
});
report('Swords of Revealing Light: destroyed by a chained Mystical Space Typhoon, still flips face-down monsters (Netrep)', () => {
  const g = duel({ hand: ['Swords of Revealing Light'] }, { m: [{ n: 'Gemini Elf', pos: 'set' }], st: ['Mystical Space Typhoon'] });
  passA(g); activate(g, 'Swords of Revealing Light'); const f = {}; run(g, idleA, g => respondWith(1, 'Mystical Space Typhoon', f)(g) || pickIf(g, 1, 'Swords of Revealing Light'));
  const c = mCard(g, 1, 'Gemini Elf'); return { ok: f.used && c && !isDown(c), msg: `MST ${f.used}; Gemini pos ${c && c.pos}` };
});

// ---- Spatial Collapse: no Scapegoat with 1 other card already on the field
const goatOffered = st => { const g = duel({ st, m: ['Sangan'], hand: ['Scapegoat'] }, {}); passA(g); return !!offer(g, 0, 'Scapegoat'); };
report('Spatial Collapse: Scapegoat offered without it (control)', () => { const r = goatOffered([]); return { ok: r, msg: `offered ${r}` }; });
report('Spatial Collapse: Scapegoat not offered while it is face-up and you control another card', () => { const r = goatOffered([{ n: 'Spatial Collapse', pos: 'up' }]); return { ok: !r, msg: `offered ${r} (want false)` }; });

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
