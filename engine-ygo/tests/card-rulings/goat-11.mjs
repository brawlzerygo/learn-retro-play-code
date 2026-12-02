// Goat card rulings batch 11 (play/.audit/goat-rules/batch-11.json, goatformat.com Individual Card Rulings, Monster Recovery to Peten the Dark Clown):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-11.mjs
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
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const banNames = (g, p) => g.p[p].ban.map(c => E.name(c));
const handNames = (g, p) => g.p[p].hand.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const pickIf = (g, p, n) => { const P = g.prompt; if (P.type === 'pick' && P.p === p && P.opts.find(o => H.name(g, o.u) === n)) { pickName(g, n); return true; } return false; };
// seen(g, p, n): note when player p is offered card n (trigger yes/no or an activation), then decline
const watcher = (p, n) => { const w = { seen: false }; w.hook = g => { if (offer(g, p, n)) w.seen = true; return false; }; return w; };

// ---- Morale Boost: destroyed at the same time as an Equip Spell (Heavy Storm) -> no damage
const morale = spell => {
  const g = duel({ hand: ['Axe of Despair', spell], m: ['Gemini Elf'], st: [{ n: 'Morale Boost', pos: 'up' }] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Axe of Despair'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const lp1 = g.p[0].lp; activate(g, spell); run(g, idleA, g => pickIf(g, 0, 'Axe of Despair'));
  return { lp1, lp2: g.p[0].lp, gy: gyNames(g, 0) };
};
report('Morale Boost: control, MST on the equipped Axe of Despair costs its controller 1000', () => {
  const r = morale('Mystical Space Typhoon');
  return { ok: r.lp1 === 9000 && r.lp2 === 8000, msg: `LP after equip ${r.lp1} (want 9000), after MST ${r.lp2} (want 8000); A GY ${r.gy}` };
});
report('Morale Boost: Heavy Storm destroying it with the Equip Spell inflicts no damage', () => {
  const r = morale('Heavy Storm');
  return { ok: r.lp1 === 9000 && r.lp2 === 9000, msg: `LP after equip ${r.lp1} (want 9000), after Heavy Storm ${r.lp2} (want 9000); A GY ${r.gy}` };
});

// ---- Monster Reincarnation: the card discarded for it can be its own target
report('Monster Reincarnation: can target the monster discarded for its cost', () => {
  const g = duel({ hand: ['Monster Reincarnation', 'Sangan'], gy: ['Giant Rat'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Monster Reincarnation');
  let offered = false;
  run(g, idleA, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0 && gyNames(g, 0).includes('Sangan') && P.opts.find(o => H.name(g, o.u) === 'Sangan')) { offered = true; pickName(g, 'Sangan'); return true; } return pickIf(g, 0, 'Sangan'); });
  return { ok: offered && handNames(g, 0).includes('Sangan'), msg: `Sangan offered as target ${offered}; A hand ${handNames(g, 0)}` };
});

// ---- Night Assailant: discarded -> return a Flip monster; Necrovalley stops it
const assailant = fz => {
  const g = duel({ hand: ['Card Destruction', 'Night Assailant'], gy: ['Man-Eater Bug'], ...(fz ? { fz } : {}) }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Card Destruction'); run(g, idleA, g => pickIf(g, 0, 'Man-Eater Bug'));
  return g;
};
report('Night Assailant: control, discarded by Card Destruction returns Man-Eater Bug from the GY', () => {
  const g = assailant();
  return { ok: handNames(g, 0).includes('Man-Eater Bug'), msg: `A hand ${handNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});
report('Night Assailant: its second effect is negated while Necrovalley is active', () => {
  const g = assailant('Necrovalley');
  return { ok: !handNames(g, 0).includes('Man-Eater Bug') && gyNames(g, 0).includes('Man-Eater Bug'), msg: `A hand ${handNames(g, 0)}; A GY ${gyNames(g, 0)} (want Man-Eater Bug still in the GY)` };
});

// ---- Peten the Dark Clown: "when ... you can", so it misses the timing unless it was the last thing to happen
report('Peten: control, destroyed by battle -> its effect is offered', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Peten the Dark Clown');
  const w = watcher(1, 'Peten the Dark Clown'); run(g, idleA, w.hook);
  return { ok: w.seen, msg: `Peten offered ${w.seen}; B GY ${gyNames(g, 1)}` };
});
report('Peten: Tributed for a Tribute Summon -> misses the timing', () => {
  const g = duel({ hand: ['Summoned Skull'], m: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Summoned Skull')]);
  const w = watcher(0, 'Peten the Dark Clown'); run(g, g => idleA(g) && mNames(g, 0).includes('Summoned Skull'), g => w.hook(g) || pickIf(g, 0, 'Peten the Dark Clown'));
  return { ok: mNames(g, 0).includes('Summoned Skull') && !w.seen, msg: `Skull summoned ${mNames(g, 0)}; Peten offered ${w.seen} (want false)` };
});
report('Peten + Mystik Wok: Tributed as Wok\'s cost -> misses the timing; Wok gains its ATK', () => {
  const g = duel({ hand: ['Mystik Wok'], m: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mystik Wok');
  const w = watcher(0, 'Peten the Dark Clown');
  run(g, idleA, g => { if (w.hook(g)) return true; if (pickIf(g, 0, 'Peten the Dark Clown')) return true; const P = g.prompt; if (P.type === 'choose' && P.p === 0) { const o = P.opts.find(o => /atk|attack/i.test(o.label)); if (o) { E.act(g, [o.key]); return true; } } return false; });
  return { ok: !w.seen && g.p[0].lp === 8500, msg: `Peten offered ${w.seen} (want false); A LP ${g.p[0].lp} (want 8500)` };
});
report('Peten: destroyed as Chain Link 2 (Ring of Destruction chained to Pot of Greed) -> misses the timing', () => {
  const g = duel({ hand: ['Pot of Greed'], deckTop: ['Peten the Dark Clown', ...filler] }, { m: ['Peten the Dark Clown'], st: [{ n: 'Ring of Destruction', pos: 'set' }], deckTop: ['Peten the Dark Clown', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  let ring = false; const w = watcher(1, 'Peten the Dark Clown');
  run(g, idleA, g => { if (!ring && g.prompt.type === 'respond' && offer(g, 1, 'Ring of Destruction')) { ring = true; activate(g, 'Ring of Destruction'); return true; } if (w.hook(g)) return false; return pickIf(g, 1, 'Peten the Dark Clown'); });
  return { ok: ring && gyNames(g, 1).includes('Peten the Dark Clown') && !w.seen, msg: `Ring used ${ring}; B GY ${gyNames(g, 1)}; Peten offered ${w.seen} (want false)` };
});

// ---- Mystic Swordsman LV2: a face-down monster it attacks is destroyed by its effect, not by battle -> no level up
const lv2 = def => {
  const g = duel({ m: ['Mystic Swordsman LV2'], deckTop: ['Mystic Swordsman LV4', ...filler] }, { m: [def] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Mystic Swordsman LV2', def.n || def);
  run(g, idleA); const w = watcher(0, 'Mystic Swordsman LV2');
  // go to the End Phase and watch for the level-up trigger
  if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else H.pick(g, /End/, 0);
  run(g, g => g.prompt.type === 'idle' && g.prompt.p === 1, w.hook);
  return { g, seen: w.seen };
};
report('Mystic Swordsman LV2: control, destroying a face-up monster by battle offers the level up', () => {
  const { g, seen } = lv2('Kuriboh');
  return { ok: gyNames(g, 1).includes('Kuriboh') && seen, msg: `B GY ${gyNames(g, 1)}; level up offered ${seen} (want true)` };
});
report('Mystic Swordsman LV2: a face-down monster destroyed by its effect gives no level up', () => {
  const { g, seen } = lv2({ n: 'Big Shield Gardna', pos: 'set' });
  return { ok: gyNames(g, 1).includes('Big Shield Gardna') && !seen, msg: `B GY ${gyNames(g, 1)}; level up offered ${seen} (want false)` };
});

// ---- Neko Mane King: sent to the GY by the opponent's effect on their turn -> it becomes the End Phase
report('Neko Mane King: destroyed by the opponent\'s Fissure -> the turn goes to the End Phase (no Battle Phase)', () => {
  const g = duel({ hand: ['Fissure'], m: ['Gemini Elf'] }, { m: ['Neko Mane King'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Fissure');
  run(g, g => g.prompt.type === 'idle');
  const canAtk = g.prompt.p === 0 && !!g.prompt.opts.find(o => o.key.startsWith('atk') || /Battle/.test(o.label));
  return { ok: gyNames(g, 1).includes('Neko Mane King') && !canAtk && (g.prompt.p === 1 || g.turnNo > 1), msg: `B GY ${gyNames(g, 1)}; next idle p${g.prompt.p} turn ${g.turnNo} phase ${g.phase}; A can still battle ${canAtk}` };
});

// ---- My Body as a Shield: negates a monster effect that destroys monsters (Tribe-Infecting Virus)
report('My Body as a Shield: negates and destroys Tribe-Infecting Virus when its effect is activated', () => {
  const g = duel({ hand: ['Sangan'], m: ['Tribe-Infecting Virus'] }, { m: ['Gemini Elf'], st: [{ n: 'My Body as a Shield', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Tribe-Infecting Virus');
  let used = false;
  run(g, idleA, g => { const P = g.prompt; if (!used && P.type === 'respond' && offer(g, 1, 'My Body as a Shield')) { used = true; activate(g, 'My Body as a Shield'); return true; }
    if (P.type === 'choose' && P.p === 0) { const o = P.opts.find(o => /Spellcaster/i.test(o.label)); if (o) { E.act(g, [o.key]); return true; } } return pickIf(g, 0, 'Sangan'); });
  return { ok: used && mNames(g, 1).includes('Gemini Elf') && gyNames(g, 0).includes('Tribe-Infecting Virus') && g.p[1].lp === 6500, msg: `MBAAS used ${used}; B monsters ${mNames(g, 1)}; A GY ${gyNames(g, 0)}; B LP ${g.p[1].lp} (want 6500)` };
});

// ---- Multiplication of Ants: a face-down Insect can be Tributed
report('Multiplication of Ants: can Tribute a face-down Insect (Set Man-Eater Bug)', () => {
  const g = duel({ hand: ['Multiplication of Ants'], m: [{ n: 'Man-Eater Bug', pos: 'set' }] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Multiplication of Ants'); if (!o) return { ok: false, msg: 'not offered: ' + H.show(g) };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'Man-Eater Bug'));
  return { ok: gyNames(g, 0).includes('Man-Eater Bug') && g.p[0].m.filter(Boolean).length === 2, msg: `A GY ${gyNames(g, 0)}; A monsters ${mNames(g, 0)} (want 2 Army Ant Tokens)` };
});

// ---- Negate Attack: ends the whole Battle Phase
report('Negate Attack: after it negates the first attack, no more attacks this Battle Phase', () => {
  const g = duel({ m: ['Gemini Elf', 'Vorse Raider'] }, { st: [{ n: 'Negate Attack', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf');
  let used = false; run(g, idleA, g => { if (!used && g.prompt.type === 'respond' && offer(g, 1, 'Negate Attack')) { used = true; activate(g, 'Negate Attack'); return true; } return false; });
  const more = !!g.prompt.opts.find(o => o.key.startsWith('atk'));
  return { ok: used && !more && g.p[1].lp === 8000, msg: `Negate Attack used ${used}; A can attack again ${more}; B LP ${g.p[1].lp} (want 8000)` };
});

// ---- Nobleman of Crossout: a Set Flip monster is not flipped; copies in the Deck are banished, not those in the hand
report('Nobleman of Crossout: Set Magician of Faith -> no Flip effect, Deck copy banished, hand copy kept', () => {
  const g = duel({ hand: ['Nobleman of Crossout'] }, { m: [{ n: 'Magician of Faith', pos: 'set' }], hand: ['Magician of Faith'], gy: ['Pot of Greed'], deckTop: ['Magician of Faith', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Nobleman of Crossout'); run(g, idleA, g => pickIf(g, 0, 'Magician of Faith'));
  const ban = banNames(g, 1).filter(n => n === 'Magician of Faith').length, inDeck = g.p[1].deck.filter(c => E.name(c) === 'Magician of Faith').length;
  return { ok: ban === 2 && inDeck === 0 && handNames(g, 1).includes('Magician of Faith') && !handNames(g, 1).includes('Pot of Greed'), msg: `B banished MoF x${ban} (want 2); in Deck ${inDeck}; B hand ${handNames(g, 1)} (want MoF, no Pot)` };
});

console.log(`\n${pass} PASS, ${bad} FAIL`);
process.exit(bad ? 1 : 0);
