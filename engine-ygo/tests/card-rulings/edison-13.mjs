// Edison card rulings, batch 13 (play/.audit/edison-rules/batch-13.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-13.md.
//   node play/engine-ygo/tests/card-rulings/edison-13.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 200)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => run(g, () => null, idleOf(p));
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a);
  if (!o) throw new Error(`no attack ${a}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const toBattle = g => { toIdle(g); H.pick(g, /Battle/, 0); toIdle(g); };
// at a pick prompt, choose the option(s) naming card n
const pickIf = (g, n) => { if (g.prompt && g.prompt.type === 'pick') { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (o) { E.act(g, [o.key]); return true; } } return false; };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const cardIn = (g, p, z, n) => g.p[p][z].find(c => c && E.name(c) === n);
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
// activate card n from idle; answer target picks with names in order, then pass to A's idle
const activate = (g, n, ...targets) => { toIdle(g); E.act(g, [actKey(g, n)]); for (const t of targets) { for (let i = 0; i < 4 && g.prompt && g.prompt.type !== 'pick'; i++) { if (g.prompt.type === 'yesno') E.act(g, ['y']); else if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); else break; } if (!pickIf(g, t)) throw new Error(`no pick ${t}: ` + H.show(g)); } };

// Peten the Dark Clown: "when ... you can" trigger misses the timing when Tributed for a Tribute Summon (rulings 1, 2)
report('Peten: Tributed for a Tribute Summon, its effect is not offered', () => {
  const g = duel({ hand: ['Caius the Shadow Monarch'], m: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, {});
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]);
  let saw = false; run(g, g => { if (offered(g, 0, 'Peten the Dark Clown')) saw = true; return null; }, idleOf(0));
  return { ok: !saw, msg: `Peten offered: ${saw} (want false); A field ${zone(g, 0, 'm')}` };
});
// positive control, ruling 8: destroyed by battle, it activates
report('Peten: destroyed by battle, its effect is offered', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Peten the Dark Clown', pos: 'atk' }], deckTop: ['Peten the Dark Clown', ...filler] });
  toBattle(g); declare(g, 'Vorse Raider', 'Peten the Dark Clown');
  let saw = false; run(g, g => { if (offered(g, 1, 'Peten the Dark Clown')) { saw = true; return [g.prompt.type === 'yesno' ? 'y' : actKey(g, 'Peten the Dark Clown')]; } return null; }, idleOf(0));
  return { ok: saw && zone(g, 1, 'm').includes('Peten the Dark Clown'), msg: `offered ${saw}; B field ${zone(g, 1, 'm')} (want a Peten Special Summoned)` };
});

// Sinister Serpent: optional, no once-per-turn in 2010 (rulings 1, 2): two Serpents in the GY both return in the same Standby Phase
report('Sinister Serpent: discarded Serpent is offered in the next Standby, and two copies can both return', () => {
  const g = duel({ gy: ['Sinister Serpent', 'Sinister Serpent'] }, {});
  endTurn(g, 0); endTurn(g, 1);
  let n = 0; const seen = run(g, g => { if (offered(g, 0, 'Sinister Serpent')) { n++; return [g.prompt.type === 'yesno' ? 'y' : actKey(g, 'Sinister Serpent')]; } return null; }, idleOf(0), 60);
  const inHand = zone(g, 0, 'hand').filter(x => x === 'Sinister Serpent').length;
  return { ok: inHand === 2, msg: `Serpents returned to hand: ${inHand} (want 2), activations ${n}` };
});

// Snatch Steal ruling 6: a stolen monster flipped face-down stays with the player who stole it
report('Snatch Steal: stolen monster flipped face-down stays under your control', () => {
  const g = duel({ hand: ['Snatch Steal', 'Book of Moon'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] });
  activate(g, 'Snatch Steal', 'Vorse Raider'); toIdle(g);
  if (!cardIn(g, 0, 'm', 'Vorse Raider')) return { ok: false, msg: 'Snatch Steal did not take Vorse Raider: ' + zone(g, 0, 'm') };
  activate(g, 'Book of Moon', 'Vorse Raider'); toIdle(g);
  const mine = cardIn(g, 0, 'm', 'Vorse Raider');
  return { ok: !!mine, msg: `Vorse Raider on A's field: ${!!mine} (${mine ? mine.pos : '-'}), B field ${zone(g, 1, 'm')}; A S/T ${zone(g, 0, 'st')} (want A keeps it)` };
});

// Premature Burial ruling 4: equipped monster flipped face-down: Premature Burial is destroyed, the monster is not
report('Premature Burial: monster flipped face-down is not destroyed', () => {
  const g = duel({ hand: ['Premature Burial', 'Book of Moon'], gy: ['Vorse Raider'] }, {});
  activate(g, 'Premature Burial', 'Vorse Raider'); toIdle(g);
  if (!cardIn(g, 0, 'm', 'Vorse Raider')) return { ok: false, msg: 'not revived: ' + zone(g, 0, 'm') };
  activate(g, 'Book of Moon', 'Vorse Raider'); toIdle(g);
  const vr = cardIn(g, 0, 'm', 'Vorse Raider');
  return { ok: !!vr && !zone(g, 0, 'st').includes('Premature Burial'), msg: `Vorse Raider on field: ${!!vr}; A S/T ${zone(g, 0, 'st')}; A GY ${zone(g, 0, 'gy')} (want monster stays, Burial gone)` };
});

// Skilled Dark Magician: our layer does not report counters on cards (c.ctr stays empty even on Breaker), so counters are read through behavior:
// its Tribute effect (3 Spell Counters, Dark Magician in the Deck) is offered or not.
const DK = 'Dian Keto the Cure Master';
const sdmReady = g => { toIdle(g); return offered(g, 0, 'Skilled Dark Magician'); };
const castN = (g, n) => { for (let i = 0; i < n; i++) { activate(g, DK); toIdle(g); } };
report('Skilled Dark Magician: 3 resolved Spells make its effect usable (control)', () => {
  const g = duel({ m: ['Skilled Dark Magician'], hand: [DK, DK, DK], deckTop: ['Dark Magician', ...filler] }, {});
  const before = sdmReady(g); castN(g, 3);
  return { ok: !before && sdmReady(g), msg: `offered before ${before} (want false), after 3 Spells ${sdmReady(g)} (want true)` };
});
// ruling 1: Magic Jammer negating the activation gives no counter
report('Skilled Dark Magician: no counter when Magic Jammer negates the Spell', () => {
  const g = duel({ m: ['Skilled Dark Magician'], hand: [DK, DK, DK], deckTop: ['Dark Magician', ...filler] }, { st: ['Magic Jammer'], hand: ['Mystic Tomato'] });
  castN(g, 2);
  toIdle(g); E.act(g, [actKey(g, DK)]);
  let jam = false; run(g, g => { if (offered(g, 1, 'Magic Jammer')) { jam = true; return [actKey(g, 'Magic Jammer')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1) return null; return null; }, idleOf(0));
  return { ok: jam && !sdmReady(g), msg: `Jammer used ${jam}; effect offered after 2 resolved + 1 negated Spell: ${sdmReady(g)} (want false)` };
});
// ruling 7: revived by Monster Reborn, it gets no counter for that Monster Reborn
report('Skilled Dark Magician: no counter for the Monster Reborn that revives it', () => {
  const g = duel({ hand: ['Monster Reborn', DK, DK], gy: ['Skilled Dark Magician'], deckTop: ['Dark Magician', ...filler] }, {});
  activate(g, 'Monster Reborn', 'Skilled Dark Magician'); toIdle(g);
  if (!cardIn(g, 0, 'm', 'Skilled Dark Magician')) return { ok: false, msg: 'not revived ' + zone(g, 0, 'm') };
  castN(g, 2);
  return { ok: !sdmReady(g), msg: `effect offered after Reborn + 2 Spells: ${sdmReady(g)} (want false)` };
});
// ruling 11: Spell Counters on it are removed when Skill Drain is activated (so they are gone once Skill Drain leaves)
report('Skilled Dark Magician: Skill Drain activation removes its Spell Counters', () => {
  const g = duel({ m: ['Skilled Dark Magician'], hand: [DK, DK, DK, 'Mystical Space Typhoon'], st: ['Skill Drain'], deckTop: ['Dark Magician', ...filler] }, {});
  castN(g, 3); const ready = sdmReady(g);
  activate(g, 'Skill Drain'); toIdle(g);
  activate(g, 'Mystical Space Typhoon', 'Skill Drain'); toIdle(g);
  const gone = !zone(g, 0, 'st').includes('Skill Drain');
  return { ok: ready && gone && !sdmReady(g), msg: `ready before ${ready}; Skill Drain gone ${gone}; effect offered after Skill Drain left: ${sdmReady(g)} (want false)` };
});

// Quillbolt Hedgehog ruling 3: flipped face-down after its own Special Summon, it is not banished when it leaves the field
report('Quillbolt Hedgehog: flipped face-down, then destroyed, goes to the GY', () => {
  const g = duel({ m: ['Junk Synchron'], gy: ['Quillbolt Hedgehog'], hand: ['Book of Moon', 'Dark Hole'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Quillbolt Hedgehog')]); toIdle(g);
  if (!cardIn(g, 0, 'm', 'Quillbolt Hedgehog')) return { ok: false, msg: 'not summoned ' + zone(g, 0, 'm') };
  activate(g, 'Book of Moon', 'Quillbolt Hedgehog'); toIdle(g);
  activate(g, 'Dark Hole'); toIdle(g);
  return { ok: zone(g, 0, 'gy').includes('Quillbolt Hedgehog'), msg: `A GY ${zone(g, 0, 'gy')}; banished ${zone(g, 0, 'ban')} (want Quillbolt in GY)` };
});

// Shield Warrior ruling 2: can't activate when your monster would not be destroyed by the battle; positive control when it would
report('Shield Warrior: offered when your monster would be destroyed', () => {
  const g = duel({ m: ['Mystic Tomato'], gy: ['Shield Warrior'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] });
  toBattle(g); declare(g, 'Mystic Tomato', 'Vorse Raider');
  let saw = false; run(g, g => { if (offered(g, 0, 'Shield Warrior')) saw = true; return null; }, idleOf(0));
  return { ok: saw, msg: `offered ${saw} (want true)` };
});
report('Shield Warrior: not offered when your monster would not be destroyed', () => {
  const g = duel({ m: ['Vorse Raider'], gy: ['Shield Warrior'] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }] });
  toBattle(g); declare(g, 'Vorse Raider', 'Mystic Tomato');
  let saw = false; run(g, g => { if (offered(g, 0, 'Shield Warrior')) saw = true; return null; }, idleOf(0));
  return { ok: !saw, msg: `offered ${saw} (want false: Vorse Raider 1900 vs 1100 DEF can't be destroyed)` };
});

// Spear Cretin ruling 2: Special Summoning is optional for each player
report('Spear Cretin: each player may choose not to Special Summon', () => {
  const g = duel({ m: ['Vorse Raider'], gy: ['Sangan'] }, { m: [{ n: 'Spear Cretin', pos: 'set' }], gy: ['Mystic Tomato'] });
  toBattle(g); declare(g, 'Vorse Raider', 'Spear Cretin');
  const asks = []; let canDecline = null;
  run(g, g => { const P = g.prompt; if (P.type === 'pick' && P.opts.some(o => /Sangan|Mystic Tomato/.test(H.name(g, o.u)))) { asks.push(`p${P.p} min ${P.min}`); if (canDecline === null || canDecline) canDecline = P.min === 0; if (P.min === 0) return []; } if (P.type === 'yesno' && /Spear|Special/i.test(P.text || '')) { asks.push(`p${P.p} yesno`); canDecline = true; return ['n']; } return null; }, idleOf(0));
  return { ok: canDecline === true, msg: `prompts ${asks.join(', ') || 'none'}; A field ${zone(g, 0, 'm')}, B field ${zone(g, 1, 'm')} (want a way to decline)` };
});

// Sacred Phoenix ruling 5: Summon negated by Horn of Heaven counts as destroyed by a card effect, so it comes back next Standby
report('Sacred Phoenix of Nephthys: Summon negated by Horn of Heaven, Special Summoned next Standby Phase', () => {
  const g = duel({ hand: ['Sacred Phoenix of Nephthys'], m: ['Mystic Tomato', 'Sangan'] }, { st: ['Horn of Heaven'], m: ['Sangan'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Sacred Phoenix of Nephthys')]);
  let horn = false; run(g, g => { if (offered(g, 1, 'Horn of Heaven')) { horn = true; return [actKey(g, 'Horn of Heaven')]; } return null; }, idleOf(0));
  if (!zone(g, 0, 'gy').includes('Sacred Phoenix of Nephthys')) return { ok: false, msg: `Horn used ${horn}; Phoenix not in GY: ${zone(g, 0, 'gy')} field ${zone(g, 0, 'm')}` };
  E.act(g, ['end']); endTurn(g, 1); toIdle(g, 0);
  return { ok: !!cardIn(g, 0, 'm', 'Sacred Phoenix of Nephthys'), msg: `A field on turn 3: ${zone(g, 0, 'm')} (want Phoenix back)` };
});

console.log(`${good} ok, ${bad} FAIL`);
if (bad) process.exit(1);
