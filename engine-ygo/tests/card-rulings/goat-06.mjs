// Goat card rulings batch 06 (play/.audit/goat-rules/batch-06.json, goatformat.com Individual Card Rulings D-F):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our Goat period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-06.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 500) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const drive = (g, stop, watch = () => {}, n = 80) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (watch(g) === 'acted') continue; dflt(g); } };
const idleOf = p => g => g.prompt.type === 'idle' && g.prompt.p === p;
const idleA = idleOf(0);
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const handNames = (g, p) => g.p[p].hand.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [g.prompt.type === 'yesno' ? 'y' : o.key]); };
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, g.prompt.p);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick') { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { const o = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => /end/i.test(o.key) && o.key !== 'endbp'); E.act(g, [o.key]); };
const DBG = process.env.DBG;
const logTail = (g, n = 12) => DBG ? ' LOG: ' + g.log.slice(-n).join(' / ') : '';

// ---- Drop Off: the discarded card counts as discarded from the hand by the opponent (Electric Snake draws 2)
report('Drop Off: discarding a just-drawn Electric Snake triggers Snake (draw 2)', () => {
  const g = duel({ st: ['Drop Off'] }, { deckTop: ['Electric Snake', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g);
  let used = false;
  drive(g, g => idleOf(1)(g), g => { if (!used && offer(g, 0, 'Drop Off')) { used = true; activate(g, 'Drop Off'); return 'acted'; } if (g.prompt.p === 1 && g.prompt.type === 'yesno' && /Snake/i.test(g.prompt.text || '')) { E.act(g, ['y']); return 'acted'; } });
  const hand = handNames(g, 1);
  return { ok: used && gyNames(g, 1).includes('Electric Snake') && hand.length === 2, msg: `Drop Off used ${used}; B GY ${gyNames(g, 1)}; B hand ${hand.length} (want Snake in GY and 2 cards drawn)` + logTail(g) };
});

// ---- Eagle Eye: no Trap Cards in response to its Normal Summon; Solemn Judgment can still negate the summon
report('Eagle Eye: control, Trap Hole is offered on a plain Normal Summon', () => {
  const g = duel({ hand: ['Vorse Raider'] }, { st: ['Trap Hole'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]);
  let th = false; drive(g, idleA, g => { if (offer(g, 1, 'Trap Hole')) th = true; });
  return { ok: th, msg: `Trap Hole offered ${th}` };
});
report('Eagle Eye: Trap Hole and Torrential Tribute not offered on its Normal Summon', () => {
  const g = duel({ hand: ['Eagle Eye'] }, { st: ['Trap Hole', 'Torrential Tribute'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Eagle Eye')]);
  let th = false; drive(g, idleA, g => { if (offer(g, 1, 'Trap Hole') || offer(g, 1, 'Torrential Tribute')) th = true; });
  return { ok: !th && mNames(g, 0).includes('Eagle Eye'), msg: `a Trap offered ${th}; A monsters ${mNames(g, 0)}` };
});
report('Eagle Eye: Solemn Judgment can negate its Normal Summon', () => {
  const g = duel({ hand: ['Eagle Eye'] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Eagle Eye')]);
  let sj = false; drive(g, idleA, g => { if (offer(g, 1, 'Solemn Judgment')) sj = true; });
  return { ok: sj, msg: `Solemn offered ${sj}` };
});

// ---- Ectoplasmer: the turn player Tributes in their own End Phase; MST chained to the effect stops it
report('Ectoplasmer: turn player Tributes in their End Phase, opponent takes half the original ATK', () => {
  const g = duel({ st: [{ n: 'Ectoplasmer', pos: 'up' }], m: ['Vorse Raider'] }, { m: ['Mystic Tomato'] });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g);
  drive(g, idleOf(1));
  return { ok: gyNames(g, 0).includes('Vorse Raider') && g.p[1].lp === 8000 - 950 && mNames(g, 1).includes('Mystic Tomato'), msg: `A GY ${gyNames(g, 0)}; B LP ${g.p[1].lp} (want 7050); B monsters ${mNames(g, 1)}` + logTail(g) };
});
report('Ectoplasmer: Mystical Space Typhoon chained to its End Phase effect stops the Tribute', () => {
  const g = duel({ st: [{ n: 'Ectoplasmer', pos: 'up' }], m: ['Vorse Raider'] }, { st: ['Mystical Space Typhoon'] });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g);
  let used = false;
  drive(g, idleOf(1), g => { if (!used && g.chain.length && offer(g, 1, 'Mystical Space Typhoon')) { used = true; activate(g, 'Mystical Space Typhoon'); if (g.prompt && g.prompt.type === 'pick') pickName(g, 'Ectoplasmer'); return 'acted'; } });
  return { ok: used && mNames(g, 0).includes('Vorse Raider') && g.p[1].lp === 8000, msg: `MST chained ${used}; A monsters ${mNames(g, 0)}; B LP ${g.p[1].lp} (want Vorse kept, no damage)` + logTail(g) };
});

// ---- Element Dragon: no second attack when the only WIND monster was the one it destroyed
const elementDragon = mineWind => {
  const g = duel({ m: ['Element Dragon', ...(mineWind ? ['Harpie Lady'] : [])] }, { m: ['Harpie Lady'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Element Dragon', 'Harpie Lady');
  let again = false;
  drive(g, g => idleA(g) && !!g.prompt.opts.find(o => o.key === 'endbp' || /Main Phase 2/i.test(o.label)), g => {
    if (g.prompt.p === 0 && g.prompt.type === 'yesno' && /Element Dragon|attack/i.test(g.prompt.text || '')) { again = true; E.act(g, ['y']); return 'acted'; }
  }, 40);
  const canAtk = g.prompt && g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Element Dragon');
  return { again: again || canAtk, g };
};
report('Element Dragon: control, a second attack while another WIND monster stays on the field', () => {
  const { again, g } = elementDragon(true);
  return { ok: again, msg: `second attack available ${again}` + logTail(g) };
});
report('Element Dragon: no second attack when the only WIND monster was the one it destroyed', () => {
  const { again, g } = elementDragon(false);
  return { ok: !again, msg: `second attack available ${again} (want none)` + logTail(g) };
});

// ---- Element Soldier: Giant Rat destroyed by it still gets its effect when Rat was the only EARTH monster
report('Element Soldier: Giant Rat (the only EARTH monster) still triggers after Soldier destroys it', () => {
  const g = duel({ m: ['Element Soldier'] }, { m: ['Giant Rat'], deckTop: ['Giant Rat', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Element Soldier', 'Giant Rat');
  let rat = false;
  drive(g, idleA, g => { if (g.prompt.p === 1 && (offer(g, 1, 'Giant Rat'))) { rat = true; activate(g, 'Giant Rat'); return 'acted'; } });
  return { ok: rat && mNames(g, 1).includes('Giant Rat'), msg: `Giant Rat effect used ${rat}; B monsters ${mNames(g, 1)} (want a Giant Rat summoned from the Deck)` + logTail(g) };
});

report('Element Soldier: control, with another EARTH monster on the field Giant Rat\'s effect is negated', () => {
  const g = duel({ m: ['Element Soldier', 'Giant Rat'] }, { m: ['Giant Rat'], deckTop: ['Giant Rat', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Element Soldier', 'Giant Rat');
  let rat = false;
  drive(g, idleA, g => { if (g.prompt.p === 1 && offer(g, 1, 'Giant Rat')) { rat = true; activate(g, 'Giant Rat'); return 'acted'; } });
  return { ok: mNames(g, 1).length === 0, msg: `Giant Rat effect used ${rat}, (want negated, nothing summoned); B monsters ${mNames(g, 1)}` + logTail(g) };
});

// ---- Dummy Golem: attacked, flipped and destroyed by battle: control does not switch
report('Dummy Golem: destroyed by battle when flipped, no control switch', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Dummy Golem', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Dummy Golem');
  drive(g, idleA, g => { if (g.prompt.type === 'yesno' && /Golem/.test(g.prompt.text || '')) { E.act(g, ['y']); return 'acted'; } });
  return { ok: mNames(g, 0).includes('Vorse Raider') && gyNames(g, 1).includes('Dummy Golem'), msg: `A monsters ${mNames(g, 0)}; B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)}` };
});

// ---- Elemental HERO Flame Wingman vs a Fusilier Dragon Normal Summoned without Tributing: 1400 damage
report('Flame Wingman: destroying a no-Tribute Fusilier Dragon inflicts 1400 effect damage', () => {
  const g = duel({ m: ['Elemental HERO Flame Wingman'] }, { hand: ['Fusilier Dragon, the Dual-Mode Beast'] });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g);
  drive(g, idleOf(1));
  E.act(g, [optKey(g, 'ns:', 'Fusilier Dragon, the Dual-Mode Beast')]);
  drive(g, g => idleOf(1)(g) && mNames(g, 1).length > 0, g => { if (g.prompt.p === 1 && g.prompt.type === 'yesno') { E.act(g, ['y']); return 'acted'; } if (g.prompt.p === 1 && g.prompt.type === 'choose' && g.prompt.opts.find(o => /attack/i.test(o.label))) { E.act(g, [g.prompt.opts.find(o => /attack/i.test(o.label)).key]); return 'acted'; } });
  const fz = g.p[1].m.find(c => c && E.name(c) === 'Fusilier Dragon, the Dual-Mode Beast');
  const fAtk = fz ? E.atk ? E.atk(g, fz) : fz.atk : null;
  endTurn(g); drive(g, idleA);
  const lp0 = g.p[1].lp; attack(g, 'Elemental HERO Flame Wingman', 'Fusilier Dragon, the Dual-Mode Beast');
  drive(g, idleA);
  const lost = lp0 - g.p[1].lp;
  return { ok: lost === 700 + 1400, msg: `Fusilier ATK on field ${fAtk}; B lost ${lost} (want 700 battle + 1400 effect)` + logTail(g, 16) };
});

// ---- Embodiment of Apophis: activatable in the opponent's Main Phase; as a monster still a Trap for MST
report('Embodiment of Apophis: can be activated in the opponent\'s Main Phase', () => {
  const g = duel({ hand: ['Vorse Raider'] }, { st: ['Embodiment of Apophis'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]);
  let ok = false; drive(g, g => idleA(g) && !g.chain.length && ok, g => { if (!ok && offer(g, 1, 'Embodiment of Apophis')) { ok = true; activate(g, 'Embodiment of Apophis'); return 'acted'; } });
  return { ok: ok && mNames(g, 1).includes('Embodiment of Apophis'), msg: `offered ${ok}; B monsters ${mNames(g, 1)}` };
});
report('Embodiment of Apophis: as a monster it can still be targeted and destroyed by Mystical Space Typhoon', () => {
  const g = duel({ st: ['Embodiment of Apophis'], hand: ['Mystical Space Typhoon'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Embodiment of Apophis'); drive(g, idleA);
  if (!mNames(g, 0).includes('Embodiment of Apophis')) return { ok: false, msg: 'Apophis not summoned: ' + mNames(g, 0) };
  const o = offer(g, 0, 'Mystical Space Typhoon');
  if (!o) return { ok: false, msg: 'MST not offered at all (no target: Apophis as a monster is not a Spell/Trap target)' };
  E.act(g, [o.key]);
  let tg = null; if (g.prompt.type === 'pick') { tg = g.prompt.opts.map(x => H.name(g, x.u)); if (tg.includes('Embodiment of Apophis')) pickName(g, 'Embodiment of Apophis'); }
  drive(g, idleA);
  return { ok: gyNames(g, 0).includes('Embodiment of Apophis'), msg: `MST targets ${tg}; A GY ${gyNames(g, 0)}` };
});

// ---- Final Attack Orders: a face-down Defense monster that is attacked is changed to Attack Position before damage calculation
report('Final Attack Orders: attacked face-down Defense monster battles in Attack Position', () => {
  const g = duel({ m: ['Vorse Raider'], st: [{ n: 'Final Attack Orders', pos: 'up' }] }, { m: [{ n: 'Big Shield Gardna', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Big Shield Gardna');
  drive(g, idleA);
  // Gardna (100 ATK / 2600 DEF): in Attack Position it is destroyed and B takes 1800
  return { ok: g.p[1].lp === 8000 - 1800 && gyNames(g, 1).includes('Big Shield Gardna'), msg: `B LP ${g.p[1].lp}, A LP ${g.p[0].lp}; B GY ${gyNames(g, 1)} (want Gardna destroyed, B 6200)` + logTail(g) };
});

// ---- Fake Trap: not in a chain to Seven Tools of the Bandit
report('Fake Trap: control, offered against Mystical Space Typhoon on a Set Trap', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { st: ['Fake Trap', 'Trap Hole'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mystical Space Typhoon'); if (g.prompt.type === 'pick') pickName(g, 'Trap Hole');
  let ft = false; drive(g, idleA, g => { if (offer(g, 1, 'Fake Trap')) ft = true; });
  return { ok: ft, msg: `Fake Trap offered ${ft}` };
});
report('Fake Trap: cannot be chained to Seven Tools of the Bandit', () => {
  const g = duel({ st: ['Dust Tornado', 'Fake Trap'] }, { st: ['Seven Tools of the Bandit', 'Trap Hole'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Dust Tornado'); if (g.prompt.type === 'pick') pickName(g, 'Trap Hole');
  let st = false, ft = false;
  drive(g, idleA, g => { if (!st && offer(g, 1, 'Seven Tools of the Bandit')) { st = true; activate(g, 'Seven Tools of the Bandit'); return 'acted'; } if (st && offer(g, 0, 'Fake Trap')) ft = true; });
  return { ok: st && !ft, msg: `Seven Tools used ${st}; Fake Trap offered ${ft} (want not)` };
});

// ---- Fiber Jar: Necrovalley negates its effect
report('Fiber Jar: control, its flip shuffles the hand away', () => {
  const g = duel({ m: [{ n: 'Fiber Jar', pos: 'set' }], hand: ['Vorse Raider'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'flip:', 'Fiber Jar')]);
  drive(g, idleA);
  return { ok: !mNames(g, 0).includes('Fiber Jar') && g.p[0].hand.length === 5, msg: `A monsters ${mNames(g, 0)}; A hand ${handNames(g, 0)}` };
});
report('Fiber Jar: Necrovalley on the field negates its effect', () => {
  const g = duel({ m: [{ n: 'Fiber Jar', pos: 'set' }], hand: ['Vorse Raider'] }, { fz: 'Necrovalley', gy: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'flip:', 'Fiber Jar')]);
  drive(g, idleA);
  return { ok: mNames(g, 0).includes('Fiber Jar') && handNames(g, 0).join() === 'Vorse Raider', msg: `A monsters ${mNames(g, 0)}; A hand ${handNames(g, 0)}; B field ${g.p[1].st.filter(Boolean).map(c => E.name(c))} (want nothing returned)` + logTail(g) };
});

// ---- Fiber Jar guard (fix-b): under Necrovalley it resolves when both players control a Gravekeeper's Chief
report('Fiber Jar: Necrovalley, both players control Gravekeeper\'s Chief, it resolves (control for the Necrovalley fix)', () => {
  const g = duel({ m: [{ n: 'Fiber Jar', pos: 'set' }, 'Gravekeeper\'s Chief'], hand: ['Vorse Raider'] }, { fz: 'Necrovalley', m: ['Gravekeeper\'s Chief'], gy: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'flip:', 'Fiber Jar')]);
  drive(g, idleA);
  return { ok: !mNames(g, 0).includes('Fiber Jar') && g.p[0].hand.length === 5 && !gyNames(g, 1).includes('Sangan'), msg: `A monsters ${mNames(g, 0)}; A hand ${g.p[0].hand.length} (want 5); B GY ${gyNames(g, 1)}` + logTail(g) };
});
report('Fiber Jar: Necrovalley, only one player controls Gravekeeper\'s Chief, it is negated', () => {
  const g = duel({ m: [{ n: 'Fiber Jar', pos: 'set' }, 'Gravekeeper\'s Chief'], hand: ['Vorse Raider'] }, { fz: 'Necrovalley', gy: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'flip:', 'Fiber Jar')]);
  drive(g, idleA);
  return { ok: mNames(g, 0).includes('Fiber Jar') && handNames(g, 0).join() === 'Vorse Raider', msg: `A monsters ${mNames(g, 0)}; A hand ${handNames(g, 0)} (want Fiber Jar kept, hand unchanged)` + logTail(g) };
});

// ---- Ekibyo Drakmord (fix-b): the turn count resets when control of the equipped monster changes (Snatch Steal)
// A equips it to B's Vorse Raider on turn 1; B's turn 2 counts 1. Without a reset it destroys at the end of B's turn 4
// (control) or, after A's Snatch Steal on turn 3, at the end of turn 3; with the reset it waits two more of A's turns.
const ekibyo = steal => {
  const g = duel({ hand: ['Ekibyo Drakmord', ...(steal ? ['Snatch Steal'] : [])] }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle');
  E.act(g, [optKey(g, 'a:', 'Ekibyo Drakmord')]); drive(g, g => g.prompt.type === 'pick' || idleA(g)); if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider');
  drive(g, idleA); endTurn(g);                 // end of turn 1
  drive(g, idleOf(1)); endTurn(g);             // B's turn 2 (count 1)
  drive(g, idleA);
  if (steal) { E.act(g, [optKey(g, 'a:', 'Snatch Steal')]); drive(g, g => g.prompt.type === 'pick' || idleA(g)); if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider'); drive(g, idleA); }
  endTurn(g); drive(g, idleOf(1));             // end of turn 3, now B's turn 4
  const after3 = [...mNames(g, 0), ...mNames(g, 1)].includes('Vorse Raider');
  endTurn(g); drive(g, idleA);                 // end of turn 4, A's turn 5
  const after4 = [...mNames(g, 0), ...mNames(g, 1)].includes('Vorse Raider');
  return { after3, after4, g };
};
report('Ekibyo Drakmord: control, the equipped monster is destroyed at the end of its controller\'s 2nd turn', () => {
  const r = ekibyo(false); return { ok: r.after3 && !r.after4, msg: `Vorse after turn 3 ${r.after3} (want true), after turn 4 ${r.after4} (want false)` + logTail(r.g) };
});
report('Ekibyo Drakmord: Snatch Steal on the equipped monster resets the count', () => {
  const r = ekibyo(true); return { ok: r.after3 && r.after4, msg: `Vorse after turn 3 ${r.after3}, after turn 4 ${r.after4} (want both true: count restarted)` + logTail(r.g) };
});

console.log(`\ngoat-06: ${pass} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
