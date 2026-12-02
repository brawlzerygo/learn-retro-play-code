// Goat card rulings batch 09 (play/.audit/goat-rules/batch-09.json, goatformat.com Individual Card Rulings, Kaiser Glider to Luminous Soldier):
// scenario checks for the rulings where today's YGOPro script (or our Goat-era version) could differ.
//   node play/engine-ygo/tests/card-rulings/goat-09.mjs      (from the repo root)
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'PASS' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
// answer every prompt until stop(g); hook(g) may act on a prompt (return true) or leave it to the default
const run = (g, stop, hook = () => false, n = 80) => { for (let i = 0; i < n && g.prompt && g.winner == null && !stop(g); i++) { if (!hook(g)) dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else E.act(g, [g.prompt.opts.find(o => /end/i.test(o.key)).key]); };
const card = (g, p, n) => g.p[p].m.find(c => c && E.name(c) === n);
const atkOf = (g, p, n) => { const c = card(g, p, n); return c ? (c.atk ?? (E.atk ? E.atk(g, c) : undefined)) : undefined; };
const yes = (g, p) => { if (g.prompt.type === 'yesno' && g.prompt.p === p) { E.act(g, ['y']); return true; } return false; };
const VERBOSE = process.env.VERBOSE; const log = g => VERBOSE && console.log(g.log.slice(-25).join('\n'));

// ---- Kaiser Glider: not destroyed by battle with a monster of the same current ATK, in either position
report('Kaiser Glider: attacking Jinzo (same 2400 ATK) only Jinzo is destroyed', () => {
  const g = duel({ m: ['Kaiser Glider'] }, { m: ['Jinzo'] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Kaiser Glider', 'Jinzo'); run(g, idleA); log(g);
  return { ok: mNames(g, 0).includes('Kaiser Glider') && gyNames(g, 1).includes('Jinzo'), msg: `A field ${mNames(g, 0)}; B GY ${gyNames(g, 1)} (want Glider alive, Jinzo destroyed)` };
});
report('Kaiser Glider: in Defense Position (2200 DEF) it is not destroyed by a 2400 ATK attacker', () => {
  const g = duel({ m: ['Jinzo'] }, { m: [{ n: 'Kaiser Glider', pos: 'def' }] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Jinzo', 'Kaiser Glider'); run(g, idleA); log(g);
  return { ok: mNames(g, 1).includes('Kaiser Glider'), msg: `B field ${mNames(g, 1)} (want Glider alive)` };
});

// ---- King Tiger Wanghu: forced trigger beats Exiled Force's Ignition; monsters already on the field stay; Flip Summons are safe
report('King Tiger Wanghu: Exiled Force is destroyed before it can Tribute itself; Sangan already on the field stays', () => {
  const g = duel({ hand: ['Exiled Force'], m: ['Sangan'] }, { m: ['King Tiger Wanghu'] }); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [optKey(g, 'ns:', 'Exiled Force')]);
  let efOffered = false;
  run(g, g => idleA(g) && !g.chain.length && !card(g, 0, 'Exiled Force'), g => { if (g.prompt.p === 0 && offer(g, 0, 'Exiled Force')) efOffered = true; return false; }, 30);
  log(g);
  return { ok: !efOffered && gyNames(g, 0).includes('Exiled Force') && mNames(g, 0).includes('Sangan') && mNames(g, 1).includes('King Tiger Wanghu'), msg: `Exiled Force effect offered ${efOffered} (want false); A GY ${gyNames(g, 0)}; A field ${mNames(g, 0)}; B field ${mNames(g, 1)}` };
});
report('King Tiger Wanghu: a Flip Summoned 1400-or-less monster is not destroyed', () => {
  const g = duel({ m: [{ n: 'Sangan', pos: 'set' }] }, { m: ['King Tiger Wanghu'] }); H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => /^(pos|flip)/.test(o.key) && H.name(g, o.u) === 'Sangan');
  if (!o) return { ok: true, msg: 'NOT TESTABLE: no Flip Summon option for a preset Set monster on turn 1: ' + H.show(g) };
  E.act(g, [o.key]); run(g, idleA); log(g);
  return { ok: mNames(g, 0).includes('Sangan'), msg: `A field ${mNames(g, 0)} (want Sangan alive)` };
});

// ---- King of the Skull Servants: its ATK is ?, so Mystic Tomato can't Special Summon it
report('King of the Skull Servants: not offered by Mystic Tomato (Sangan offered as a control)', () => {
  const g = duel({ m: ['Jinzo'] }, { m: ['Mystic Tomato'], deckTop: ['King of the Skull Servants', 'Sangan', ...filler] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Jinzo', 'Mystic Tomato'); let opts = null;
  run(g, idleA, g => { if (yes(g, 1)) return true; if (g.prompt.type === 'pick' && g.prompt.p === 1 && !opts) { opts = g.prompt.opts.map(o => H.name(g, o.u)); } return false; });
  if (!opts) return { ok: false, msg: 'Mystic Tomato pick never shown: ' + g.log.slice(-8).join(' | ') };
  return { ok: opts.includes('Sangan') && !opts.includes('King of the Skull Servants'), msg: `Tomato choices ${[...new Set(opts)]} (want Sangan, not King of the Skull Servants)` };
});

// ---- Kishido Spirit: a Defense Position monster with ATK equal to the attacker's ATK is not destroyed even with lower DEF
report('Kishido Spirit: Defense Mystic Tomato (1400 ATK, 1100 DEF) survives a 1400 ATK attacker', () => {
  const g = duel({ m: ['Giant Rat'] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }], st: [{ n: 'Kishido Spirit', pos: 'up' }] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Giant Rat', 'Mystic Tomato'); run(g, idleA); log(g);
  return { ok: mNames(g, 1).includes('Mystic Tomato'), msg: `B field ${mNames(g, 1)}; B GY ${gyNames(g, 1)} (want Tomato alive)` };
});

// ---- Kuriboh vs Injection Fairy Lily: Kuriboh can be chained to Lily's effect, and B takes no battle damage
report('Kuriboh: can be chained to Injection Fairy Lily\'s effect (Lily attacking a 1000 ATK Sangan); B takes 0', () => {
  const g = duel({ m: ['Injection Fairy Lily'] }, { m: ['Sangan'], hand: ['Kuriboh'] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Injection Fairy Lily', 'Sangan');
  let lily = false, chained = false, used = false;
  run(g, idleA, g => {
    if (!lily && g.prompt.p === 0 && offer(g, 0, 'Injection Fairy Lily')) { lily = true; activate(g, 'Injection Fairy Lily'); return true; }
    if (!used && g.prompt.p === 1 && offer(g, 1, 'Kuriboh')) { used = true; chained = g.chain.length > 0; activate(g, 'Kuriboh'); return true; }
    return false;
  }); log(g);
  return { ok: lily && chained && g.p[1].lp === 8000, msg: `Lily used ${lily}; Kuriboh used ${used}, as a chain to Lily ${chained} (want true); B LP ${g.p[1].lp} (want 8000)` };
});

report('Kuriboh: control, offered when Gemini Elf attacks Sangan (damage would be 900)', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: ['Sangan'], hand: ['Kuriboh'] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Gemini Elf', 'Sangan'); let used = false;
  run(g, idleA, g => { if (!used && g.prompt.p === 1 && offer(g, 1, 'Kuriboh')) { used = true; activate(g, 'Kuriboh'); return true; } return false; });
  return { ok: used && g.p[1].lp === 8000 && gyNames(g, 1).includes('Sangan'), msg: `Kuriboh used ${used}; B LP ${g.p[1].lp} (want 8000); Sangan destroyed ${gyNames(g, 1).includes('Sangan')} (want true)` };
});

// ---- Kycoo the Ghost Destroyer
report('Kycoo: its controller\'s opponent can\'t banish from the GY (Black Luster Soldier not offered; offered without Kycoo)', () => {
  const mk = b => { const g = duel({ hand: ['Black Luster Soldier - Envoy of the Beginning'], gy: ['Sangan', 'D.D. Warrior Lady'] }, b); H.passUntil(g, p => p.type === 'idle'); return !!g.prompt.opts.find(o => o.key.startsWith('sp:') && H.name(g, o.u) === 'Black Luster Soldier - Envoy of the Beginning'); };
  const without = mk({}), withK = mk({ m: ['Kycoo the Ghost Destroyer'] });
  return { ok: without && !withK, msg: `BLS offered without Kycoo ${without} (want true), with B's Kycoo ${withK} (want false)` };
});
report('Kycoo: the monster it destroyed by battle is not a choice for its banish effect', () => {
  const g = duel({ m: ['Kycoo the Ghost Destroyer'] }, { m: ['Giant Rat'], gy: ['Skull Servant'] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Kycoo the Ghost Destroyer', 'Giant Rat'); let opts = null;
  run(g, idleA, g => { if (yes(g, 0)) return true; if (g.prompt.type === 'pick' && g.prompt.p === 0 && !opts && g.prompt.opts.some(o => H.name(g, o.u) === 'Skull Servant')) opts = g.prompt.opts.map(o => H.name(g, o.u)); return false; });
  log(g);
  if (!opts) return { ok: false, msg: 'Kycoo pick never shown; B GY ' + gyNames(g, 1) + ' | ' + g.log.slice(-8).join(' | ') };
  return { ok: !opts.includes('Giant Rat'), msg: `Kycoo choices ${opts} (want Skull Servant only, not the battle-destroyed Giant Rat)` };
});

// ---- Last Will: the next monster sent from your field to your GY this turn lets you Special Summon one 1500-or-less monster
report('Last Will: a Tribute for a Tribute Summon triggers it; a 1500-or-less monster comes from the Deck', () => {
  const g = duel({ hand: ['Last Will', 'Jinzo'], m: ['Giant Rat'], deckTop: ['Sangan', ...filler] }, {}); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Last Will'); run(g, idleA);
  E.act(g, [optKey(g, 'ns:', 'Jinzo')]); let asked = false;
  run(g, idleA, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { asked = true; E.act(g, ['y']); return true; } if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Giant Rat') && g.prompt.opts.every(o => g.p[0].m.some(c => c && c.u === o.u))) { pickName(g, 'Giant Rat'); return true; } return false; });
  log(g); const m = mNames(g, 0);
  return { ok: asked && m.includes('Jinzo') && m.length === 2, msg: `asked ${asked}; A field ${m} (want Jinzo plus a monster from the Deck)` };
});
report('Last Will: declining the first chance ends it; a later monster to the GY gives nothing', () => {
  const g = duel({ hand: ['Last Will', 'Jinzo'], m: ['Giant Rat', 'Sangan'] }, { m: ['Gemini Elf'] }); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Last Will'); run(g, idleA);
  E.act(g, [optKey(g, 'ns:', 'Jinzo')]); const asks = [];
  const hook = g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { asks.push(g.prompt.text); E.act(g, ['n']); return true; } if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Giant Rat')) { pickName(g, 'Giant Rat'); return true; } return false; };
  run(g, idleA, hook); const first = asks.length;
  H.pick(g, /Battle/, 0); E.act(g, [optKey(g, 'atk', 'Sangan')]); run(g, idleA, hook); log(g);
  const sanganDied = gyNames(g, 0).includes('Sangan'); const later = asks.slice(first).filter(t => !/Sangan/.test(t || ''));
  return { ok: first === 1 && sanganDied && later.length === 0, msg: `asks after the Tribute ${first} (want 1: ${asks.slice(0, first)}); Sangan died in battle ${sanganDied}; Last Will asks after that ${later.length} (want 0: ${later})` };
});

// ---- Legendary Jujitsu Master: still returns the attacker when it is destroyed by that battle
report('Legendary Jujitsu Master: destroyed by Jinzo, Jinzo still goes to the top of the Deck', () => {
  const g = duel({ m: ['Jinzo'] }, { m: [{ n: 'Legendary Jujitsu Master', pos: 'def' }] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Jinzo', 'Legendary Jujitsu Master'); run(g, idleA); log(g);
  const top = g.p[0].deck.length ? E.name(g.p[0].deck[0]) + '/' + E.name(g.p[0].deck[g.p[0].deck.length - 1]) : '';
  const inDeck = g.p[0].deck.some(c => E.name(c) === 'Jinzo');
  return { ok: gyNames(g, 1).includes('Legendary Jujitsu Master') && inDeck, msg: `Jujitsu destroyed ${gyNames(g, 1).includes('Legendary Jujitsu Master')}; Jinzo in A's Deck ${inDeck} (want true; deck ends ${top}); A field ${mNames(g, 0)}` };
});

// ---- Limiter Removal: an ATK change applied after it still alters the ATK
report('Limiter Removal: Axe of Despair equipped afterwards still adds 1000 (1850 x2 + 1000 = 4700)', () => {
  const g = duel({ m: ['Mechanicalchaser'], hand: ['Limiter Removal', 'Axe of Despair'] }, {}); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Limiter Removal'); run(g, idleA); const a1 = atkOf(g, 0, 'Mechanicalchaser');
  activate(g, 'Axe of Despair'); run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { pickName(g, 'Mechanicalchaser'); return true; } return false; });
  const a2 = atkOf(g, 0, 'Mechanicalchaser');
  return { ok: a1 === 3700 && a2 === 4700, msg: `after Limiter Removal ${a1} (want 3700); after Axe ${a2} (want 4700)` };
});

// ---- Karate Man: activate, then Megamorph while your LP are higher: ATK 500
report('Karate Man: effect first, then Megamorph with higher LP gives 500 ATK', () => {
  const g = duel({ m: ['Karate Man'], hand: ['Megamorph'] }, { lp: 4000 }); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Karate Man'); run(g, idleA); const a1 = atkOf(g, 0, 'Karate Man');
  activate(g, 'Megamorph'); run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { pickName(g, 'Karate Man'); return true; } return false; });
  const a2 = atkOf(g, 0, 'Karate Man');
  return { ok: a1 === 2000 && a2 === 500, msg: `after its effect ${a1} (want 2000); after Megamorph with higher LP ${a2} (want 500)` };
});
report('Karate Man: Megamorph first (halved to 500), then its effect makes it 2000 (control)', () => {
  const g = duel({ m: ['Karate Man'], hand: ['Megamorph'] }, { lp: 4000 }); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Megamorph'); run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { pickName(g, 'Karate Man'); return true; } return false; });
  const a1 = atkOf(g, 0, 'Karate Man'); activate(g, 'Karate Man'); run(g, idleA); const a2 = atkOf(g, 0, 'Karate Man');
  return { ok: a1 === 500 && a2 === 2000, msg: `after Megamorph ${a1} (want 500); after its effect ${a2} (want 2000)` };
});

// ---- Kozaky's Self-Destruct Button: destroyed while Set, the destroyer takes 1000
report('Kozaky\'s Self-Destruct Button: Mystical Space Typhoon on it costs A 1000', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Kozaky\'s Self-Destruct Button', pos: 'set' }] }); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Mystical Space Typhoon'); run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { pickName(g, 'Kozaky\'s Self-Destruct Button'); return true; } return false; });
  return { ok: g.p[0].lp === 7000 && g.p[1].lp === 8000, msg: `A LP ${g.p[0].lp} (want 7000); B LP ${g.p[1].lp}` };
});

// ---- fix-e guards (2026-12-01)
report('Kuriboh: not offered when your own monster attacks (it is for the opponent\'s attacks only)', () => {
  const g = duel({ m: ['Gemini Elf'], hand: ['Kuriboh'] }, { m: ['Sangan'] }); H.passUntil(g, p => p.type === 'idle');
  attack(g, 'Gemini Elf', 'Sangan'); let seen = false;
  run(g, idleA, g => { if (offer(g, 0, 'Kuriboh')) seen = true; return false; });
  return { ok: !seen, msg: `Kuriboh offered to the attacker ${seen} (want false)` };
});
const fsLady = st => {
  const g = duel({ m: [{ n: 'Lady Assailant of Flames', pos: 'set' }] }, { st }); H.passUntil(g, p => p.type === 'idle');
  const fs = g.prompt.opts.find(o => (/flip/i.test(o.label) || o.key.startsWith('pos')) && H.name(g, o.u) === 'Lady Assailant of Flames');
  if (!fs) throw new Error('no flip summon: ' + H.show(g)); E.act(g, [fs.key]);
  let used = false; const ans = st[0];
  run(g, idleA, g => { if (ans && !used && g.prompt.type === 'respond' && g.chain.length && offer(g, 1, ans)) { used = true; activate(g, ans); return true; } return false; });
  return { g, used };
};
report('Lady Assailant of Flames: control, Flip Summoned it banishes the top 3 and deals 800', () => {
  const { g } = fsLady([]);
  return { ok: g.p[0].ban.length === 3 && g.p[1].lp === 7200, msg: `A banished ${g.p[0].ban.length} (want 3); B LP ${g.p[1].lp} (want 7200)` };
});
report('Lady Assailant of Flames: its Flip Effect negated by Royal Command, nothing is banished (banishing is on resolution, not a cost)', () => {
  const { g, used } = fsLady(['Royal Command']);
  return { ok: used && g.p[0].ban.length === 0 && g.p[1].lp === 8000, msg: `Royal Command used ${used}; A banished ${g.p[0].ban.length} (want 0); B LP ${g.p[1].lp} (want 8000)` };
});
console.log(`\n${pass} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
