// Goat card rulings batch 12 (play/.audit/goat-rules/batch-12.json, goatformat.com Individual Card Rulings, Pharaoh's Treasure to Rivalry of Warlords):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-12.mjs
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
const handNames = (g, p) => g.p[p].hand.map(c => E.name(c));
const respondWith = (g, p, n) => { const o = g.prompt.type === 'respond' && offer(g, p, n); if (o) { E.act(g, [o.key]); return true; } return false; };

// ---- Pharaoh's Treasure: drawn face-up by Pot of Greed it works; drawn by Graceful Charity it misses the timing (the discard comes last)
const treasure = drawCard => {
  const g = duel({ hand: [drawCard], st: ['Pharaoh\'s Treasure'], gy: ['Gemini Elf'], deckTop: ['Mystic Tomato', 'Mystic Tomato'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pharaoh\'s Treasure'); run(g, idleA);
  const inDeck = g.p[0].deck.some(c => E.name(c) === 'Pharaoh\'s Treasure');
  activate(g, drawCard);
  let fired = false;
  run(g, idleA, g => { if (g.chain && g.chain.some(l => E.name(l.c) === 'Pharaoh\'s Treasure')) fired = true; const P = g.prompt; if (P.type === 'pick' && P.p === 0 && /discard/i.test(P.text || '')) { const keep = P.opts.filter(o => H.name(g, o.u) !== 'Pharaoh\'s Treasure'); E.act(g, keep.slice(0, P.min).map(o => o.key)); return true; } return pickIf(g, 0, 'Gemini Elf'); });
  return { g, inDeck, fired, log: g.log.slice(-8).join(' / ') };
};
report('Pharaoh’s Treasure: drawn face-up by Pot of Greed, it goes to the GY and returns a card (control)', () => {
  const r = treasure('Pot of Greed'); const g = r.g;
  return { ok: r.inDeck && handNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('Pharaoh\'s Treasure'), msg: `in Deck ${r.inDeck}; hand ${handNames(g, 0)}; GY ${gyNames(g, 0)}` };
});
report('Pharaoh’s Treasure: drawn face-up by Graceful Charity, the discard comes last so its effect misses the timing', () => {
  const r = treasure('Graceful Charity'); const g = r.g;
  return { ok: r.inDeck && !r.fired && handNames(g, 0).includes('Pharaoh\'s Treasure') && !handNames(g, 0).includes('Gemini Elf'), msg: `in Deck ${r.inDeck}; Treasure effect activated ${r.fired} (want false); hand ${handNames(g, 0)}; GY ${gyNames(g, 0)}` };
});

// ---- Pinch Hopper: "when ... you can" misses the timing when Tributed for a Tribute Summon
report('Pinch Hopper: sent to the GY by Dark Hole, its effect is offered (control)', () => {
  const g = duel({ hand: ['Dark Hole', 'Insect Queen', 'Pinch Hopper'], m: ['Pinch Hopper'] }, { m: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Dark Hole');
  let off = false; run(g, idleA, g => { if (offer(g, 0, 'Pinch Hopper') || (g.prompt.type === 'yesno' && g.prompt.p === 0 && /Pinch/.test(g.prompt.text))) off = true; return false; });
  return { ok: off, msg: `Pinch Hopper offered ${off} (want true)` };
});
report('Pinch Hopper: Tributed for a Tribute Summon, its effect misses the timing', () => {
  const g = duel({ hand: ['Summoned Skull', 'Pinch Hopper'], m: ['Pinch Hopper'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Summoned Skull')]);
  let off = false; run(g, idleA, g => { if (offer(g, 0, 'Pinch Hopper') || (g.prompt.type === 'yesno' && g.prompt.p === 0 && /Pinch/.test(g.prompt.text))) { off = true; } return pickIf(g, 0, 'Pinch Hopper'); });
  return { ok: mNames(g, 0).includes('Summoned Skull') && !off, msg: `field ${mNames(g, 0)}; Pinch Hopper offered ${off} (want false)` };
});

// ---- Pineapple Blast: not when the Summoner uses Marauding Captain's Special Summon effect (control: plain Normal Summon)
const pineapple = hand => {
  const g = duel({ hand, st: ['Pineapple Blast'] }, { m: ['Gemini Elf', 'Mystic Tomato', 'Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', hand[0])]);
  let off = false;
  run(g, idleA, g => { if (offer(g, 0, 'Pineapple Blast') && (hand[0] !== 'Marauding Captain' || (g.chain || []).some(l => E.name(l.c) === 'Marauding Captain'))) off = true; if (g.prompt.p === 0 && g.prompt.type === 'respond') { const o = offer(g, 0, 'Marauding Captain'); if (o) { E.act(g, [o.key]); return true; } return false; } if (g.prompt.type === 'yesno' && g.prompt.p === 0 && /Captain/.test(g.prompt.text)) { E.act(g, ['y']); return true; } return pickIf(g, 0, 'Exiled Force'); });
  return { off, f: mNames(g, 0) };
};
report('Pineapple Blast: offered after a plain Normal Summon when the opponent has more monsters (control)', () => {
  const r = pineapple(['Gemini Elf']); return { ok: r.off, msg: `offered ${r.off} (want true)` };
});
// guard (fix-d): Marauding Captain Normal Summoned without using its effect, Pineapple Blast is still offered
report('Pineapple Blast: offered after Marauding Captain is Normal Summoned and its effect is not used', () => {
  const g = duel({ hand: ['Marauding Captain', 'Exiled Force'], st: ['Pineapple Blast'] }, { m: ['Gemini Elf', 'Mystic Tomato', 'Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Marauding Captain')]);
  let off = false; run(g, idleA, g => { if (offer(g, 0, 'Pineapple Blast')) off = true; return false; });
  return { ok: off && !mNames(g, 0).includes('Exiled Force'), msg: `offered ${off} (want true); A field ${mNames(g, 0)}` };
});
report('Pineapple Blast: not offered when the Summoner uses Marauding Captain’s effect', () => {
  const r = pineapple(['Marauding Captain', 'Exiled Force']); return { ok: r.f.includes('Exiled Force') && !r.off, msg: `A field ${r.f}; offered ${r.off} (want false)` };
});

// ---- Premature Burial: the 800 LP is a cost (paid even when Imperial Order negates it); flipped face-down, Burial goes but the monster stays
report('Premature Burial: Imperial Order chained to it, no Special Summon but the 800 LP is still paid', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Gemini Elf'] }, { st: ['Imperial Order'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Premature Burial');
  run(g, idleA, g => respondWith(g, 1, 'Imperial Order') || pickIf(g, 0, 'Gemini Elf'));
  return { ok: g.p[0].lp === 7200 && !mNames(g, 0).includes('Gemini Elf'), msg: `A LP ${g.p[0].lp} (want 7200); A field ${mNames(g, 0)}; IO on field ${stNames(g, 1)}` };
});
report('Premature Burial: equipped monster flipped face-down by Book of Moon, Burial is destroyed but the monster stays', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Gemini Elf'] }, { st: ['Book of Moon'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Premature Burial');
  run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  if (!mNames(g, 0).includes('Gemini Elf')) return { ok: false, msg: 'not summoned: ' + H.show(g) };
  E.act(g, ['bp']); let used = false;
  run(g, g => used && idleA(g) || g.phase === 'end', g => { if (!used && respondWith(g, 1, 'Book of Moon')) { used = true; return true; } return pickIf(g, 1, 'Gemini Elf'); }, 40);
  return { ok: used && mNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('Premature Burial'), msg: `Book used ${used}; A field ${mNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});

// ---- Protector of the Sanctuary: Card Destruction can't be activated, even by Protector's controller
report('Protector of the Sanctuary: its controller can activate Card Destruction without it (control)', () => {
  const g = duel({ hand: ['Card Destruction', 'Sangan'] }, { hand: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); const o = offer(g, 0, 'Card Destruction'); return { ok: !!o, msg: `offered ${!!o}` };
});
report('Protector of the Sanctuary: its controller cannot activate Card Destruction (the opponent would draw)', () => {
  const g = duel({ hand: ['Card Destruction', 'Sangan'], m: ['Protector of the Sanctuary'] }, { hand: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); const o = offer(g, 0, 'Card Destruction'); return { ok: !o, msg: `offered ${!!o} (want false)` };
});
report('Protector of the Sanctuary: the opponent cannot activate Graceful Charity outside the Draw Phase', () => {
  const g = duel({ m: ['Protector of the Sanctuary'] }, { hand: ['Graceful Charity', 'Pot of Greed'] });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g); run(g, idleB);
  const o1 = offer(g, 1, 'Graceful Charity'), o2 = offer(g, 1, 'Pot of Greed'); return { ok: !o1 && !o2, msg: `Graceful offered ${!!o1}, Pot offered ${!!o2} (want false, false); phase ${g.phase}` };
});

// ---- Prohibition: a declared monster can still be Special Summoned (Monster Reborn), but can't attack
const prohibition = name => {
  const g = duel({ hand: ['Prohibition', 'Monster Reborn'], gy: ['Gemini Elf'] }, { m: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Prohibition');
  let declared = false, seen = '';
  run(g, idleA, g => { const P = g.prompt; if (P.p === 0 && P.type !== 'respond' && P.type !== 'idle') { seen = H.show(g).slice(0, 300); const o = P.opts.find(o => o.label === name || H.name(g, o.u) === name); if (o) { declared = true; E.act(g, [o.key]); return true; } } return false; });
  return { g, declared, seen, reborn: !!offer(g, 0, 'Monster Reborn') };
};
report('Prohibition: declaring another card, Monster Reborn on Gemini Elf is offered (control)', () => {
  const r = prohibition('Sangan'); return { ok: r.declared && r.reborn, msg: `declared ${r.declared}; Reborn offered ${r.reborn}; ${r.declared ? '' : r.seen}` };
});
report('Prohibition: a declared monster can still be Special Summoned with Monster Reborn', () => {
  const r = prohibition('Gemini Elf'); return { ok: r.declared && r.reborn, msg: `declared ${r.declared}; Reborn offered ${r.reborn} (want true); ${r.declared ? '' : r.seen}` };
});

// guard (fix-d): the Special Summoned declared monster is on the field but can't attack; a declared monster in hand still can't be Normal Summoned
const prohibElf = name => {
  const g = duel({ hand: ['Prohibition', 'Monster Reborn', 'Gemini Elf'], gy: ['Gemini Elf'] }, { m: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Prohibition');
  run(g, idleA, g => { const P = g.prompt; if (P.p === 0 && P.type !== 'respond' && P.type !== 'idle') { const o = P.opts.find(o => o.label === name || H.name(g, o.u) === name); if (o) { E.act(g, [o.key]); return true; } } return false; });
  const ns = g.prompt.opts.some(o => /^(ns|set)/.test(o.key) && H.name(g, o.u) === 'Gemini Elf');
  activate(g, 'Monster Reborn'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const onField = mNames(g, 0).includes('Gemini Elf');
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  const atk = !!g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Gemini Elf');
  return { ns, onField, atk };
};
report('Prohibition: declaring Sangan, the hand Gemini Elf can be Normal Summoned and the revived one can attack (control)', () => {
  const r = prohibElf('Sangan'); return { ok: r.ns && r.onField && r.atk, msg: `Normal Summon/Set offered ${r.ns}; on field ${r.onField}; can attack ${r.atk} (want all true)` };
});
report('Prohibition: a declared Gemini Elf revived by Monster Reborn can\'t attack, and one in hand can\'t be Normal Summoned or Set', () => {
  const r = prohibElf('Gemini Elf'); return { ok: !r.ns && r.onField && !r.atk, msg: `Normal Summon/Set offered ${r.ns} (want false); on field ${r.onField} (want true); can attack ${r.atk} (want false)` };
});

// ---- Raging Flame Sprite: the ATK gain is a Continuous Effect, not a chain link
report('Raging Flame Sprite: gains 1000 ATK after a direct attack without starting a chain', () => {
  const g = duel({ m: ['Raging Flame Sprite'] }, {});
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Raging Flame Sprite');
  let chained = false; run(g, idleA, g => { if (g.chain && g.chain.some(l => E.name(l.c) === 'Raging Flame Sprite')) chained = true; return false; });
  if (g.log.some(l => /activated Raging Flame Sprite/.test(l))) chained = true;
  const c = g.p[0].m.find(c => c && E.name(c) === 'Raging Flame Sprite'); const atk = E.atk(g, c);
  return { ok: atk === 1100 && !chained, msg: `ATK ${atk} (want 1100); went on a chain ${chained} (want false); B LP ${g.p[1].lp}` };
});

// ---- Reflect Bounder: effect damage, then damage calculation, then it destroys itself (even against a weaker attacker); Waboku doesn't stop the effect damage
report('Reflect Bounder: attacked by a weaker monster, the attacker takes its ATK as effect damage plus battle damage, and Bounder destroys itself', () => {
  const g = duel({ m: ['Mystic Tomato'] }, { m: ['Reflect Bounder'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Mystic Tomato', 'Reflect Bounder'); run(g, idleA, g => false);
  return { ok: g.p[0].lp === 8000 - 1400 - 300 && gyNames(g, 1).includes('Reflect Bounder') && gyNames(g, 0).includes('Mystic Tomato'), msg: `A LP ${g.p[0].lp} (want 6300); B GY ${gyNames(g, 1)}; A GY ${gyNames(g, 0)}` };
});
report('Reflect Bounder: Waboku does not stop its effect damage', () => {
  const g = duel({ m: ['Gemini Elf'], st: ['Waboku'] }, { m: ['Reflect Bounder'] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Reflect Bounder');
  let used = false; run(g, idleA, g => { if (!used && respondWith(g, 0, 'Waboku')) { used = true; return true; } return false; });
  return { ok: used && g.p[0].lp === 8000 - 1900, msg: `Waboku used ${used}; A LP ${g.p[0].lp} (want 6100); B LP ${g.p[1].lp}` };
});

// ---- Relinquished: needs a free Spell & Trap Zone; destroyed by battle -> the equipped monster goes instead, the damage is mirrored, and Sangan (as an equip) still triggers
report('Relinquished: with all 5 Spell & Trap Zones full its equip effect cannot be activated', () => {
  const g = duel({ m: ['Relinquished'], st: ['Waboku', 'Waboku', 'Waboku', 'Mirror Force', 'Mirror Force'] }, { m: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); const o = offer(g, 0, 'Relinquished'); return { ok: !o, msg: `offered ${!!o} (want false)` };
});
report('Relinquished: destroyed by battle, the equipped Sangan is destroyed instead, the damage is mirrored and Sangan triggers', () => {
  const g = duel({ m: ['Relinquished'] }, { m: ['Sangan', 'Gemini Elf'], deckTop: ['Mystic Tomato', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Relinquished'); run(g, idleA, g => pickIf(g, 0, 'Sangan'));
  const eq = stNames(g, 0).includes('Sangan'); if (!eq) return { ok: false, msg: 'Sangan not equipped: ' + stNames(g, 0) + ' ' + H.show(g) };
  attack(g, 'Relinquished', 'Gemini Elf');
  run(g, idleA); const sangan = g.log.some(l => /activated Sangan's effect/.test(l));
  return { ok: mNames(g, 0).includes('Relinquished') && gyNames(g, 1).includes('Sangan') && g.p[0].lp === 7100 && g.p[1].lp === 7100 && sangan, msg: `A field ${mNames(g, 0)}; B GY ${gyNames(g, 1)}; LP A ${g.p[0].lp} B ${g.p[1].lp} (want 7100 each); Sangan triggered ${sangan}` };
});

// ---- Remove Brainwashing: chained to Change of Heart, control goes back; destroyed later, control does not move again
report('Remove Brainwashing: chained to Change of Heart control returns, and destroying it later does not give the monster back', () => {
  const g = duel({ hand: ['Change of Heart', 'Mystical Space Typhoon'] }, { m: ['Gemini Elf'], st: ['Remove Brainwashing'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart');
  let rb = false; run(g, idleA, g => { if (!rb && respondWith(g, 1, 'Remove Brainwashing')) { rb = true; return true; } return pickIf(g, 0, 'Gemini Elf'); });
  const after1 = mNames(g, 1).includes('Gemini Elf');
  activate(g, 'Mystical Space Typhoon'); run(g, idleA, g => pickIf(g, 0, 'Remove Brainwashing'));
  const rbGone = gyNames(g, 1).includes('Remove Brainwashing');
  return { ok: rb && after1 && rbGone && mNames(g, 1).includes('Gemini Elf') && !mNames(g, 0).includes('Gemini Elf'), msg: `RB chained ${rb}; Elf back with B after the chain ${after1}; RB destroyed ${rbGone}; now A ${mNames(g, 0)} / B ${mNames(g, 1)} (want Elf with B)` };
});

// ---- Pole Position: removed from the field, the highest-ATK monster is destroyed at once (no chain)
report('Pole Position: destroyed by Mystical Space Typhoon, the highest-ATK monster is destroyed without a chain', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'], m: ['Gemini Elf'] }, { m: ['Blue-Eyes White Dragon'], st: [{ n: 'Pole Position', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mystical Space Typhoon');
  let chained = false; run(g, idleA, g => { if (g.chain && g.chain.some(l => E.name(l.c) === 'Pole Position')) chained = true; return pickIf(g, 0, 'Pole Position'); });
  return { ok: gyNames(g, 1).includes('Blue-Eyes White Dragon') && mNames(g, 0).includes('Gemini Elf') && !chained, msg: `B GY ${gyNames(g, 1)}; A field ${mNames(g, 0)}; chain ${chained}` };
});

// ---- Reverse Trap: a second Reverse Trap the same turn has no further effect
report('Reverse Trap: two Reverse Traps turn Axe of Despair to -1000, not back to +1000', () => {
  const g = duel({ hand: ['Axe of Despair'], m: ['Gemini Elf'] }, { st: ['Reverse Trap', 'Reverse Trap'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Axe of Despair'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const ec = g.p[0].m.find(c => c && E.name(c) === 'Gemini Elf'); const a0 = E.atk(g, ec);
  E.act(g, ['bp']); let n = 0; run(g, g => n >= 2 && g.prompt.type !== 'respond' || g.phase === 'end', g => { if (n < 2 && respondWith(g, 1, 'Reverse Trap')) { n++; return true; } return false; }, 30);
  const a1 = E.atk(g, ec);
  return { ok: a0 === 2900 && n === 2 && a1 === 900, msg: `ATK with Axe ${a0}; Reverse Traps used ${n}; ATK now ${a1} (want 900)` };
});

// ---- Rivalry of Warlords: one face-up Type each; Set a different Type is fine; Tributing your only face-up monster for a different Type is allowed, two of one Type is not
const rivalry = (m, hand) => { const g = duel({ hand, m }, { st: [{ n: 'Rivalry of Warlords', pos: 'up' }] }); H.passUntil(g, p => p.type === 'idle'); return g; };
report('Rivalry of Warlords: a different Type can’t be Normal Summoned face-up but can be Set', () => {
  const g = rivalry(['Gemini Elf', 'Breaker the Magical Warrior'], ['Mystic Tomato']);
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Mystic Tomato'), st = g.prompt.opts.some(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Mystic Tomato');
  return { ok: !ns && st, msg: `Summon offered ${ns} (want false); Set offered ${st} (want true)` };
});
report('Rivalry of Warlords: without it, Summoned Skull can be Tribute Summoned for Gemini Elf (control)', () => {
  const g = duel({ hand: ['Summoned Skull'], m: ['Gemini Elf'] }, {}); H.passUntil(g, p => p.type === 'idle');
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Summoned Skull'); return { ok: ns, msg: `offered ${ns}` };
});
report('Rivalry of Warlords: Tributing your only face-up monster, you can Tribute Summon a different Type', () => {
  const g = rivalry(['Gemini Elf'], ['Summoned Skull']);
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Summoned Skull');
  return { ok: ns, msg: `Tribute Summon of Summoned Skull offered ${ns} (want true)` };
});
report('Rivalry of Warlords: with 2 face-up Spellcasters you can’t Tribute 1 for a different Type', () => {
  const g = rivalry(['Gemini Elf', 'Breaker the Magical Warrior'], ['Summoned Skull']);
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Summoned Skull');
  return { ok: !ns, msg: `Tribute Summon offered ${ns} (want false)` };
});
// guard (fix-d): Tributing for a different Type, the face-up monster must be the Tribute (a face-down one is not offered); a same-Type Tribute Summon may still use the face-down one
const rivTributes = summon => {
  const g = rivalry(['Gemini Elf', { n: 'Mystic Tomato', pos: 'set' }], [summon]);
  E.act(g, [optKey(g, 'ns:', summon)]);
  let offered = [];
  run(g, idleA, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0 && !offered.length) { offered = P.opts.map(o => H.name(g, o.u)); E.act(g, [P.opts.find(o => H.name(g, o.u) === 'Gemini Elf').key]); return true; } return false; });
  return { offered, f: mNames(g, 0) };
};
report('Rivalry of Warlords: Tribute Summoning Dark Magician Girl (same Type), a face-down monster can be Tributed (control)', () => {
  const r = rivTributes('Dark Magician Girl'); return { ok: r.offered.includes('Mystic Tomato') && r.offered.includes('Gemini Elf'), msg: `Tributes offered ${r.offered} (want Gemini Elf and Mystic Tomato)` };
});
report('Rivalry of Warlords: Tribute Summoning Summoned Skull (different Type), only the face-up Gemini Elf can be Tributed', () => {
  const r = rivTributes('Summoned Skull'); return { ok: r.offered.join() === 'Gemini Elf' && r.f.includes('Summoned Skull') && r.f.includes('Mystic Tomato'), msg: `Tributes offered ${r.offered} (want Gemini Elf only); A field ${r.f}` };
});
report('Rivalry of Warlords: a monster of another Type taken with Change of Heart is sent to the GY', () => {
  const g2 = duel({ hand: ['Change of Heart'], m: ['Gemini Elf'] }, { m: ['Mystic Tomato'], st: [{ n: 'Rivalry of Warlords', pos: 'up' }] });
  H.passUntil(g2, p => p.type === 'idle'); activate(g2, 'Change of Heart'); run(g2, idleA, g => pickIf(g, 0, 'Mystic Tomato'));
  return { ok: gyNames(g2, 1).includes('Mystic Tomato') && mNames(g2, 0).includes('Gemini Elf'), msg: `A field ${mNames(g2, 0)}; B GY ${gyNames(g2, 1)}` };
});

// ---- Ready for Intercepting: aimed at the attacker in the Battle Step, the attack ends
report('Ready for Intercepting: flipping the attacking Warrior face-down ends the attack', () => {
  const g = duel({ m: ['Exiled Force'] }, { st: ['Ready for Intercepting'] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); attack(g, 'Exiled Force');
  let used = false; run(g, idleA, g => { if (!used && respondWith(g, 1, 'Ready for Intercepting')) { used = true; return true; } return pickIf(g, 1, 'Exiled Force'); });
  const c = g.p[0].m.find(c => c && E.name(c) === 'Exiled Force');
  return { ok: used && g.p[1].lp === 8000 && c && /set|down/i.test(String(c.pos)), msg: `used ${used}; B LP ${g.p[1].lp} (want 8000); Exiled Force position ${c && c.pos}` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
