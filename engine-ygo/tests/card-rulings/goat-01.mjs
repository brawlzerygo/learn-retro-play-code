// Goat card rulings batch 01 (play/.audit/goat-rules/batch-01.json, goatformat.com Individual Card Rulings): scenario checks for the rulings
// where the engine (today's YGOPro scripts plus our Goat-era versions) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-01.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const drive = (g, stop, watch = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { watch(g); if (!g.prompt || stop(g)) break; dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const handNames = (g, p) => g.p[p].hand.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const toBattle = g => { if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) { H.pick(g, /Battle/, 0); drive(g, g => idleA(g) && g.prompt.opts.some(o => o.key.startsWith('atk') || o.key === 'endbp'), () => {}, 20); } };
const attack = (g, n, tgt) => {
  toBattle(g); E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'yesno' && g.prompt.p === 0 && /directly/i.test(g.prompt.text || '')) E.act(g, [tgt ? 'n' : 'y']);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const start = g => (H.passUntil(g, p => p.type === 'idle'), g);

// ---- A Feather of the Phoenix: the card discarded as the cost can be the target
report('Feather of the Phoenix: can return the card it discarded as its cost', () => {
  const g = start(duel({ hand: ['A Feather of the Phoenix', 'Sangan'], gy: ['Pot of Greed'] }, {}));
  activate(g, 'A Feather of the Phoenix');
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Sangan')) pickName(g, 'Sangan'); });
  const inDeck = g.p[0].deck.some(c => E.name(c) === 'Sangan');
  return { ok: inDeck && !gyNames(g, 0).includes('Sangan'), msg: `Sangan in Deck ${inDeck}; A GY ${gyNames(g, 0)} (want Sangan back in the Deck)` };
});

// ---- A Feint Plan: chained to an attack on a face-down monster, that attack still goes on
report('A Feint Plan: an attack already declared on a face-down monster resolves as normal', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Basic Insect', pos: 'set' }], st: [{ n: 'A Feint Plan', pos: 'set' }] }));
  attack(g, 'Vorse Raider', 'Basic Insect');
  let used = false;
  drive(g, g => idleA(g) && !g.chain.length, g => { if (!used && offer(g, 1, 'A Feint Plan')) { activate(g, 'A Feint Plan'); used = true; } });
  return { ok: used && gyNames(g, 1).includes('Basic Insect'), msg: `Feint used ${used}; B GY ${gyNames(g, 1)} (want Basic Insect destroyed by the attack)` };
});

// ---- A Legendary Ocean: Level 5 WATER monsters in hand are Level 4, so Normal Summon without Tribute
report('A Legendary Ocean: a Level 5 WATER monster can be Normal Summoned without a Tribute', () => {
  const g = start(duel({ fz: 'A Legendary Ocean', hand: ['Giga Gagagigo'] }, {}));
  E.act(g, [optKey(g, 'ns:', 'Giga Gagagigo')]); drive(g, idleA);
  return { ok: mNames(g, 0).includes('Giga Gagagigo'), msg: `A monsters ${mNames(g, 0)}` };
});

// ---- A Wingbeat of Giant Dragon: it targets, so it can't be activated while Lord of D. is face-up
report('Wingbeat of Giant Dragon: control, offered with a Level 5+ Dragon and a Spell/Trap on the field', () => {
  const g = start(duel({ m: ['Blue-Eyes White Dragon'], hand: ['A Wingbeat of Giant Dragon'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }));
  return { ok: !!offer(g, 0, 'A Wingbeat of Giant Dragon'), msg: H.show(g).slice(0, 200) };
});
report('Wingbeat of Giant Dragon: not activatable while Lord of D. is face-up (ruling: it targets the Dragon)', () => {
  const g = start(duel({ m: ['Blue-Eyes White Dragon', 'Lord of D.'], hand: ['A Wingbeat of Giant Dragon'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }));
  const o = !!offer(g, 0, 'A Wingbeat of Giant Dragon');
  return { ok: !o, msg: `offered ${o} (want not offered)` };
});

report('Wingbeat of Giant Dragon: resolves, returns the targeted Dragon and destroys every Spell/Trap (guard for the targeting version)', () => {
  const g = start(duel({ m: ['Blue-Eyes White Dragon'], hand: ['A Wingbeat of Giant Dragon'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }));
  activate(g, 'A Wingbeat of Giant Dragon'); drive(g, g => idleA(g) && !g.chain.length);
  return { ok: handNames(g, 0).includes('Blue-Eyes White Dragon') && gyNames(g, 1).includes('Mirror Force') && gyNames(g, 0).includes('Mystical Space Typhoon'), msg: `A hand ${handNames(g, 0)}; A GY ${gyNames(g, 0)}; B GY ${gyNames(g, 1)}` };
});

// ---- Acid Trap Hole: the flipped monster's Flip Effect still activates even though it is destroyed
report('Acid Trap Hole: Magician of Faith flipped and destroyed still activates its Flip Effect', () => {
  const g = start(duel({ st: [{ n: 'Acid Trap Hole', pos: 'set' }] }, { m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] }));
  activate(g, 'Acid Trap Hole');
  drive(g, g => idleA(g) && !g.chain.length);
  return { ok: gyNames(g, 1).includes('Magician of Faith') && handNames(g, 1).includes('Pot of Greed'), msg: `B GY ${gyNames(g, 1)}; B hand ${handNames(g, 1)} (want MoF destroyed, Pot of Greed added)` };
});

// ---- Airknight Parshath: draws before the Flip Effect of the monster it attacked is applied
report('Airknight Parshath: draws before the attacked Flip monster\'s effect resolves', () => {
  const g = start(duel({ m: ['Airknight Parshath'], deckTop: ['Sangan', ...filler] }, { m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] }));
  const h0 = g.p[0].hand.length; let order = [];
  attack(g, 'Airknight Parshath', 'Magician of Faith');
  drive(g, g => idleA(g) && !g.chain.length, g => {
    if (g.p[0].hand.length > h0 && !order.includes('draw')) order.push('draw');
    if (handNames(g, 1).includes('Pot of Greed') && !order.includes('flip')) order.push('flip');
  });
  if (g.p[0].hand.length > h0 && !order.includes('draw')) order.push('draw');
  if (handNames(g, 1).includes('Pot of Greed') && !order.includes('flip')) order.push('flip');
  return { ok: order.join() === 'draw,flip', msg: `order ${order}; B LP ${g.p[1].lp} (want draw then flip)` };
});

// ---- Anti-Aircraft Flower: a face-down Insect can be Tributed
report('Anti-Aircraft Flower: can Tribute a face-down Insect monster', () => {
  const g = start(duel({ m: ['Anti-Aircraft Flower', { n: 'Basic Insect', pos: 'set' }] }, {}));
  const o = !!offer(g, 0, 'Anti-Aircraft Flower');
  if (o) { activate(g, 'Anti-Aircraft Flower'); drive(g, g => idleA(g) && !g.chain.length); }
  return { ok: o && g.p[1].lp === 7200, msg: `offered ${o}; B LP ${g.p[1].lp} (want 7200)` };
});

// ---- Armor Exe: with Skill Drain it can attack the turn it is Summoned
report('Armor Exe: control, cannot attack the turn it is Normal Summoned', () => {
  const g = start(duel({ hand: ['Armor Exe'] }, {}));
  E.act(g, [optKey(g, 'ns:', 'Armor Exe')]); drive(g, idleA); toBattle(g);
  const can = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Armor Exe');
  return { ok: !can, msg: `attack offered ${can} (want no)` };
});
report('Armor Exe: under Skill Drain it can attack the turn it is Normal Summoned', () => {
  const g = start(duel({ hand: ['Armor Exe'], st: [{ n: 'Skill Drain', pos: 'up' }] }, {}));
  E.act(g, [optKey(g, 'ns:', 'Armor Exe')]); drive(g, idleA); toBattle(g);
  const can = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Armor Exe');
  return { ok: can, msg: `attack offered ${can} (want yes)` };
});

// ---- Assault on GHQ: Peten the Dark Clown destroyed by it misses the timing
report('Peten the Dark Clown: control, its effect is offered when destroyed by battle', () => {
  const g = start(duel({ m: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, { m: ['Vorse Raider'] }));
  attack(g, 'Peten the Dark Clown', 'Vorse Raider'); let seen = false;
  drive(g, g => idleA(g) && !g.chain.length, g => { if (offer(g, 0, 'Peten the Dark Clown') || (g.prompt.p === 0 && g.prompt.type === 'yesno' && /Peten/.test(g.prompt.text || ''))) seen = true; });
  return { ok: seen, msg: `Peten offered ${seen}` };
});
report('Assault on GHQ: Peten the Dark Clown destroyed by it misses the timing', () => {
  const g = start(duel({ m: ['Peten the Dark Clown'], st: [{ n: 'Assault on GHQ', pos: 'set' }], deckTop: ['Peten the Dark Clown', ...filler] }, {}));
  activate(g, 'Assault on GHQ'); let seen = false;
  drive(g, g => idleA(g) && !g.chain.length, g => { if (offer(g, 0, 'Peten the Dark Clown') || (g.prompt.p === 0 && g.prompt.type === 'yesno' && /Peten/.test(g.prompt.text || ''))) seen = true; });
  return { ok: !seen && gyNames(g, 0).includes('Peten the Dark Clown') && g.p[1].gy.length === 2, msg: `Peten offered ${seen}; A GY ${gyNames(g, 0)}; B GY size ${g.p[1].gy.length} (want no Peten effect, 2 milled)` };
});

// ---- Arsenal Bug: alone it has 1000 ATK when Summoned, so Bottomless Trap Hole can't be activated
report('Arsenal Bug: control, Bottomless Trap Hole is offered on a 1900 ATK Normal Summon', () => {
  const g = start(duel({ hand: ['Vorse Raider'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] }));
  E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); let seen = false;
  drive(g, idleA, g => { if (offer(g, 1, 'Bottomless Trap Hole')) seen = true; });
  return { ok: seen, msg: `offered ${seen}` };
});
report('Arsenal Bug: Bottomless Trap Hole not offered when it is Summoned with no other Insect', () => {
  const g = start(duel({ hand: ['Arsenal Bug'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] }));
  E.act(g, [optKey(g, 'ns:', 'Arsenal Bug')]); let seen = false;
  drive(g, idleA, g => { if (offer(g, 1, 'Bottomless Trap Hole')) seen = true; });
  return { ok: !seen, msg: `offered ${seen} (want no)` };
});

// ---- 8-Claws Scorpion: 2400 ATK against a face-down monster even with an Equip Spell
report('8-Claws Scorpion: with Axe of Despair it is still 2400 ATK attacking a face-down monster', () => {
  const g = start(duel({ m: ['8-Claws Scorpion'], hand: ['Axe of Despair'] }, { m: [{ n: 'Big Shield Gardna', pos: 'set' }] }));
  activate(g, 'Axe of Despair'); drive(g, g => idleA(g) && !g.chain.length);
  attack(g, '8-Claws Scorpion', 'Big Shield Gardna');
  drive(g, g => idleA(g) && !g.chain.length && g.p[1].m.filter(Boolean).every(c => !c.facedown && c.pos !== 'set'));
  return { ok: g.p[0].lp === 7800, msg: `A LP ${g.p[0].lp} (want 7800: 2400 vs DEF 2600)` };
});

// ---- A Deal with Dark Ruler: after a Level 8 you control is sent to the GY, it can be used in the Battle Phase
report('A Deal with Dark Ruler: not offered before a Level 8 monster went to the GY (control)', () => {
  const g = start(duel({ m: ['Blue-Eyes White Dragon'], hand: ['A Deal with Dark Ruler'], deckTop: ['Berserk Dragon', ...filler] }, {}));
  const o = !!offer(g, 0, 'A Deal with Dark Ruler');
  return { ok: !o, msg: `offered ${o} (want no)` };
});
report('A Deal with Dark Ruler: usable in the Battle Phase after Mirror Force destroys Blue-Eyes', () => {
  const g = start(duel({ m: ['Blue-Eyes White Dragon'], hand: ['A Deal with Dark Ruler'], deckTop: ['Berserk Dragon', ...filler] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }));
  attack(g, 'Blue-Eyes White Dragon', null);
  let mf = false; drive(g, g => idleA(g) && !g.chain.length, g => { if (!mf && offer(g, 1, 'Mirror Force')) { activate(g, 'Mirror Force'); mf = true; } });
  const inBP = g.prompt.opts.some(o => /main|end/i.test(o.label)) ; const o = !!offer(g, 0, 'A Deal with Dark Ruler');
  if (o) { activate(g, 'A Deal with Dark Ruler'); drive(g, g => idleA(g) && !g.chain.length, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Berserk Dragon')) pickName(g, 'Berserk Dragon'); }); }
  return { ok: mf && o && mNames(g, 0).includes('Berserk Dragon'), msg: `MF used ${mf}; phase ${g.phase}; Deal offered ${o}; A monsters ${mNames(g, 0)}` };
});

// ---- Amphibious Bugroth MK-3: Umi removed after a direct attack is declared -> replay (no damage); negated Umi still lets it attack directly
report('Amphibious Bugroth MK-3: Umi destroyed in response to its direct attack, the attack does not land', () => {
  const g = start(duel({ m: ['Amphibious Bugroth MK-3'], fz: 'Umi' }, { m: ['Vorse Raider'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }));
  attack(g, 'Amphibious Bugroth MK-3', null); let used = false;
  drive(g, g => idleA(g) && !g.chain.length, g => {
    if (!used && offer(g, 1, 'Mystical Space Typhoon')) { activate(g, 'Mystical Space Typhoon'); used = true; }
    if (g.prompt.type === 'pick' && g.prompt.p === 1 && g.prompt.opts.some(o => H.name(g, o.u) === 'Umi')) pickName(g, 'Umi');
  });
  return { ok: used && gyNames(g, 0).includes('Umi') && g.p[1].lp === 8000, msg: `MST used ${used}; A GY ${gyNames(g, 0)}; B LP ${g.p[1].lp} (want 8000)` };
});
report('Amphibious Bugroth MK-3: Umi negated by Imperial Order still allows a direct attack', () => {
  const g = start(duel({ m: ['Amphibious Bugroth MK-3'], fz: 'Umi' }, { m: ['Vorse Raider'], st: [{ n: 'Imperial Order', pos: 'up' }] }));
  toBattle(g); E.act(g, [optKey(g, 'atk', 'Amphibious Bugroth MK-3')]);
  const direct = (g.prompt.type === 'pick' && g.prompt.opts.some(o => /direct/i.test(o.label))) || (g.prompt.type === 'yesno' && /directly/i.test(g.prompt.text || ''));
  return { ok: direct, msg: `direct attack offered ${direct}: ${H.show(g).slice(0, 200)}` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
process.exit(bad ? 1 : 0);
