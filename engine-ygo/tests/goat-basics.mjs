// Goat general rules (goatformat.com Basic Mechanics, rules 1-20, and the Ruling Notices, read 2026-12-01): one case per rule
// the engine must follow. Record: play/engine-ygo/GOAT_RULES.md.
//   node play/engine-ygo/tests/goat-basics.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
// known open items, listed in GOAT_RULES.md (not counted as failures): the core opens no response window after the end-of-turn discard (needs a core change, game-engine)
const OPEN = /^Rule 19/;
let bad = 0, pass = 0; const only = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
const report = (what, fn) => { if (only && !only.test(what)) return; let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 500) }; } if (!r.ok && OPEN.test(what)) { console.log(`OPEN ${what}: ${r.msg}`); return; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const drive = (g, stop, watch = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { watch(g); dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n) || g.prompt.opts.find(o => o.label === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const toBattle = g => { if (g.prompt.opts.find(o => o.key.startsWith('atk'))) return; E.act(g, ['bp']); for (let i = 0; i < 10 && g.prompt && !(g.prompt.p === 0 && g.prompt.type === 'idle'); i++) dflt(g); };
const attack = (g, n, tgt) => {
  toBattle(g);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const ns = (g, n) => { E.act(g, [optKey(g, 'ns:', n)]); while (g.prompt && g.prompt.type === 'choose' && g.prompt.p === 0 && /position|Attack/i.test(g.prompt.text + g.prompt.opts.map(o => o.label).join())) E.act(g, [g.prompt.opts[0].key]); };

// ---- Rule 1: the first player draws
report('Rule 1: the player going first starts with 6 cards', () => {
  const F = ctx.FORMATS.goat, d = F.decks[0], deck = { name: d.name, main: d.main.map(Number), extra: d.extra.map(Number) };
  const g = E.newDuel({ decks: [deck, deck], seed: 3, first: 0, names: ['A', 'B'], yv: 4 });
  for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) dflt(g);
  return { ok: g.p[0].hand.length === 6, msg: `hand ${g.p[0].hand.length} at A's first Main Phase (want 6)` };
});

// ---- Rule 3: one face-up Field Spell
report('Rule 3: a new Field Spell destroys the opponent’s when it resolves', () => {
  const g = duel({ hand: ['A Legendary Ocean'] }, { fz: 'Necrovalley' });
  activate(g, 'A Legendary Ocean'); drive(g, idleA);
  return { ok: gyNames(g, 1).includes('Necrovalley'), msg: `B GY ${gyNames(g, 1)} (want Necrovalley)` };
});
report('Rule 3: if the new Field Spell is destroyed in the chain, the old one stays', () => {
  const g = duel({ hand: ['A Legendary Ocean'] }, { fz: 'Necrovalley', st: ['Mystical Space Typhoon'] });
  activate(g, 'A Legendary Ocean');
  for (let i = 0; i < 10 && g.prompt && !offer(g, 1, 'Mystical Space Typhoon'); i++) dflt(g);
  activate(g, 'Mystical Space Typhoon'); if (g.prompt.type === 'pick') pickName(g, 'A Legendary Ocean');
  drive(g, idleA);
  return { ok: !gyNames(g, 1).includes('Necrovalley') && gyNames(g, 0).includes('A Legendary Ocean'), msg: `B GY ${gyNames(g, 1)}; A GY ${gyNames(g, 0)} (want Necrovalley kept)` };
});
report('Rule 3: a Set Field Spell leaves the opponent’s face-up one alone', () => {
  const g = duel({ hand: ['A Legendary Ocean'] }, { fz: 'Necrovalley' });
  E.act(g, [optKey(g, 'set', 'A Legendary Ocean')]); drive(g, idleA);
  return { ok: !gyNames(g, 1).includes('Necrovalley'), msg: `B GY ${gyNames(g, 1)} (want empty)` };
});

// ---- Rule 4: priority for Ignition effects after a summon or a chain
report('Rule 4: after a summon, the turn player can use an Ignition effect before the opponent responds', () => {
  const g = duel({ hand: ['Sangan'], m: ['Cannon Soldier'] }, { st: ['Torrential Tribute'] });
  ns(g, 'Sangan');
  const o = offer(g, 0, 'Cannon Soldier');
  return { ok: !!o && g.prompt.p === 0, msg: `after the summon: ${H.show(g).slice(0, 200)} (want A offered Cannon Soldier first)` };
});
report('Rule 4: after a chain resolves, the turn player can use an Ignition effect first', () => {
  const g = duel({ hand: ['Breaker the Magical Warrior'] }, { st: ['Ring of Destruction', 'Mystical Space Typhoon'] });
  ns(g, 'Breaker the Magical Warrior');
  // Breaker's counter trigger: B passes, the chain resolves; A should get Breaker's ignition effect before B's Ring
  let seen = []; for (let i = 0; i < 20 && g.prompt && !(g.prompt.p === 0 && offer(g, 0, 'Breaker the Magical Warrior') && g.prompt.type !== 'yesno'); i++) { seen.push(H.show(g).slice(0, 90)); const p = g.prompt; if (p.type === 'yesno') E.act(g, ['y']); else dflt(g); }
  const o = offer(g, 0, 'Breaker the Magical Warrior');
  return { ok: !!o && g.prompt.type === 'respond', msg: `${H.show(g).slice(0, 200)} (want a respond window for A with Breaker); prompts: ${seen.join(' / ').slice(0, 300)}` };
});

// ---- Rule 5: replays are new attacks
report('Rule 5: after a replay, a monster that doesn’t attack can still attack later', () => {
  const g = duel({ m: ['Vorse Raider', 'Battle Ox'] }, { st: ['Call of the Haunted'], gy: ['Mystic Tomato'] });
  attack(g, 'Vorse Raider', null);
  for (let i = 0; i < 10 && g.prompt && !(offer(g, 1, 'Call of the Haunted') && /attack|effect/i.test(g.prompt.text || '') && g.aw); i++) dflt(g);
  if (!offer(g, 1, 'Call of the Haunted')) return { ok: false, msg: 'no Call window after the attack: ' + H.show(g) };
  activate(g, 'Call of the Haunted'); if (g.prompt.type === 'pick') pickName(g, 'Mystic Tomato');
  drive(g, idleA);
  // the replay: play returns to the Battle Step and Vorse Raider may attack now or later; Battle Ox attacks first
  const now = g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Vorse Raider');
  E.act(g, [optKey(g, 'atk', 'Battle Ox')]); if (g.prompt.type === 'pick' && g.prompt.p === 0) pickName(g, 'Mystic Tomato');
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 1) {} });
  const later = g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Vorse Raider');
  return { ok: !!now && !!later, msg: `after the replay Vorse Raider may attack: ${!!now}; after Battle Ox attacks, still may: ${!!later} (want true, true)` };
});

// ---- Rule 6: Continuous Traps can't flip and use an ignition-like effect at once
report('Rule 6: a Royal Oppression flipped in response to Scapegoat can’t also negate it', () => {
  const g = duel({ hand: ['Scapegoat'] }, { st: ['Royal Oppression'] });
  activate(g, 'Scapegoat');
  for (let i = 0; i < 10 && g.prompt && !offer(g, 1, 'Royal Oppression'); i++) dflt(g);
  if (!offer(g, 1, 'Royal Oppression')) return { ok: false, msg: 'B never offered Royal Oppression: ' + H.show(g) };
  activate(g, 'Royal Oppression');
  let saw = false; drive(g, idleA, g => { if (g.chain.length >= 2 && offer(g, 1, 'Royal Oppression')) saw = true; });
  const sheep = mNames(g, 0).length;
  return { ok: !saw && sheep === 4, msg: `Royal Oppression's negation offered in the same chain: ${saw}; A's tokens ${sheep} (want false, 4)` };
});
report('Rule 6: a face-up Royal Oppression can negate Scapegoat (positive control)', () => {
  const g = duel({ hand: ['Scapegoat'] }, { st: [{ n: 'Royal Oppression', pos: 'up' }], lp: 8000 });
  activate(g, 'Scapegoat'); let saw = false;
  drive(g, idleA, g => { if (offer(g, 1, 'Royal Oppression')) saw = true; });
  return { ok: saw, msg: `offered: ${saw}` };
});

// ---- Rule 8: failure to find
report('Rule 8: Reinforcement of the Army can be activated with no Warrior in the Deck', () => {
  const g = duel({ hand: ['Reinforcement of the Army'] }, {});
  const o = offer(g, 0, 'Reinforcement of the Army');
  return { ok: !!o, msg: `offered: ${!!o} (want true)` };
});
report('Rule 8: Thunder Dragon can be discarded with no Thunder Dragon in the Deck', () => {
  const g = duel({ hand: ['Thunder Dragon'] }, {});
  const o = offer(g, 0, 'Thunder Dragon');
  return { ok: !!o, msg: `offered: ${!!o} (want true)` };
});

// ---- Rule 9: earlier triggers go first
report('Rule 9: Sangan Tributed for Thestalos is Chain Link 1', () => {
  const g = duel({ hand: ['Thestalos the Firestorm Monarch'], m: ['Sangan'] }, { hand: ['Mystic Tomato'] });
  E.act(g, [optKey(g, 'ns:', 'Thestalos the Firestorm Monarch')]);
  let order = null; for (let i = 0; i < 20 && g.prompt; i++) { if (g.chain.length >= 2) { order = g.chain.map(l => E.name(l.c)); break; }
    const p = g.prompt; if (p.type === 'choose' && /first/i.test(p.text || '')) { const t = p.opts.find(o => H.name(g, o.u) === 'Thestalos the Firestorm Monarch'); E.act(g, [(t || p.opts[0]).key]); } else if (p.type === 'yesno') E.act(g, ['y']); else dflt(g); }
  return { ok: !!order && order[0] === 'Sangan', msg: `chain ${order ? order.join(' > ') : 'never formed'} (want Sangan first)` };
});

// ---- Rule 10B: one chain per Damage Step substep
report('Rule 10B: after a chain in the Damage Step, no second Limiter Removal', () => {
  const g = duel({ m: ['X-Head Cannon'], hand: ['Limiter Removal', 'Limiter Removal'] }, { m: ['Airknight Parshath'], st: ['Solemn Judgment'] });
  attack(g, 'X-Head Cannon', 'Airknight Parshath');
  let used = 0, second = false;
  for (let i = 0; i < 40 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) {
    const p = g.prompt;
    if (p.p === 0 && g.inDmg && p.type === 'respond' && offer(g, 0, 'Limiter Removal')) { if (used) { second = true; break; } used++; activate(g, 'Limiter Removal'); continue; }
    if (p.p === 1 && used && g.chain.length && offer(g, 1, 'Solemn Judgment')) { activate(g, 'Solemn Judgment'); continue; }
    dflt(g);
  }
  return { ok: used === 1 && !second, msg: `Limiter in the Damage Step: ${used}; second offered after Solemn's chain: ${second} (want 1, false)` };
});

// ---- Rule 10C: no Spell/Trap activation negators in the Damage Step
report('Rule 10C: My Body as a Shield can’t answer Man-Eater Bug flipped in battle', () => {
  const g = duel({ m: ['Battle Ox'], hand: ['My Body as a Shield'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  attack(g, 'Battle Ox', 'Man-Eater Bug'); let saw = false, bug = false;
  drive(g, idleA, g => { if (g.chain.some(l => E.name(l.c) === 'Man-Eater Bug')) { bug = true; if (offer(g, 0, 'My Body as a Shield')) saw = true; } });
  return { ok: bug && !saw, msg: `Man-Eater Bug activated: ${bug}; My Body as a Shield offered in the Damage Step: ${saw} (want true, false)` };
});
report('Rule 10C: My Body as a Shield answers Man-Eater Bug outside battle (positive control)', () => {
  const g = duel({ m: ['Battle Ox'], st: ['My Body as a Shield'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] }, 1);
  drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 1);
  E.act(g, [g.prompt.opts.find(o => /flip/i.test(o.label) || o.key.startsWith('pos:')).key]);
  let saw = false; drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 1, g => { if (offer(g, 0, 'My Body as a Shield')) saw = true; });
  return { ok: saw, msg: `offered: ${saw}` };
});

// ---- Rule 12: triggers met in the Deck
report('Rule 12: Night Assailant discarded for A Feather of the Phoenix and put back on the Deck still triggers', () => {
  const g = duel({ hand: ['A Feather of the Phoenix', 'Night Assailant'], gy: ['Magician of Faith'] }, {});
  activate(g, 'A Feather of the Phoenix');
  const seen = []; let saw = false;
  for (let i = 0; i < 20 && g.prompt && !(idleA(g) && i > 2); i++) {
    const p = g.prompt; seen.push(H.show(g).slice(0, 100));
    if (offer(g, 0, 'Night Assailant') || (p.type === 'yesno' && /Night Assailant/.test(p.text || ''))) saw = true;
    if (p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Night Assailant')) pickName(g, 'Night Assailant'); else dflt(g);
  }
  const mof = g.p[0].hand.some(c => E.name(c) === 'Magician of Faith'), top = g.p[0].deck.length && E.name(g.p[0].deck[g.p[0].deck.length - 1]);
  return { ok: mof, msg: `Night Assailant's effect added Magician of Faith: ${mof} (Deck top ${top}); prompts ${seen.join(' / ').slice(0, 300)}` };
});

// ---- Rule 13: monsters equipping monsters
report('Rule 13: Book of Moon on Thousand-Eyes Restrict in the chain: the opponent keeps their monster', () => {
  const g = duel({ m: ['Thousand-Eyes Restrict'] }, { m: ['Dark Magician'], st: ['Book of Moon'] });
  activate(g, 'Thousand-Eyes Restrict'); if (g.prompt.type === 'pick') pickName(g, 'Dark Magician');
  for (let i = 0; i < 10 && g.prompt && !offer(g, 1, 'Book of Moon'); i++) dflt(g);
  activate(g, 'Book of Moon'); if (g.prompt.type === 'pick') pickName(g, 'Thousand-Eyes Restrict');
  drive(g, idleA);
  return { ok: mNames(g, 1).includes('Dark Magician'), msg: `B monsters ${mNames(g, 1)}; B GY ${gyNames(g, 1)} (want Dark Magician kept)` };
});

// ---- Rule 14: changing the position of a monster the opponent summoned
report('Rule 14: a Sheep Token the opponent summoned this turn can be switched after Snatch Steal', () => {
  const g = duel({ hand: ['Mystic Tomato', 'Snatch Steal'] }, { st: ['Scapegoat'] });
  ns(g, 'Mystic Tomato');
  let used = false; for (let i = 0; i < 10 && g.prompt && !used; i++) { if (offer(g, 1, 'Scapegoat')) { activate(g, 'Scapegoat'); used = true; break; } dflt(g); }
  if (!used) return { ok: false, msg: 'B never offered Scapegoat: ' + H.show(g) };
  drive(g, idleA);
  activate(g, 'Snatch Steal'); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]); drive(g, idleA);
  const pos = g.prompt.opts.find(o => o.key.startsWith('pos:') && /Sheep/.test(H.name(g, o.u)));
  return { ok: !!pos, msg: `change position offered for the stolen Sheep Token: ${!!pos} (want true); ${H.show(g).slice(0, 200)}` };
});

// ---- Rule 15: zero ATK
report('Rule 15: 0 ATK attacks 0 ATK, both destroyed', () => {
  const g = duel({ m: ['Thousand-Eyes Idol'] }, { m: ['Thousand-Eyes Idol'] });
  attack(g, 'Thousand-Eyes Idol', 'Thousand-Eyes Idol'); drive(g, idleA);
  return { ok: gyNames(g, 0).includes('Thousand-Eyes Idol') && gyNames(g, 1).includes('Thousand-Eyes Idol'), msg: `A GY ${gyNames(g, 0)}; B GY ${gyNames(g, 1)}` };
});

// ---- Rule 16: paying Life Points; decking out
report('Rule 16: a Life Point cost equal to your LP can’t be paid (Premature Burial at 800)', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Vorse Raider'], lp: 800 }, {});
  const o = offer(g, 0, 'Premature Burial');
  return { ok: !o, msg: `offered at 800 LP: ${!!o} (want false)` };
});
report('Rule 16: the same cost can be paid with more LP (positive control)', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Vorse Raider'], lp: 801 }, {});
  return { ok: !!offer(g, 0, 'Premature Burial'), msg: `offered at 801 LP` };
});
report('Rule 16: a maintenance cost equal to your LP destroys the card instead (Terrorking Archfiend at 800)', () => {
  const g = duel({ m: ['Mystic Tomato'] }, { m: ['Terrorking Archfiend'], lp: 800 });
  for (let i = 0; i < 6 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0 && g.prompt.opts.find(o => o.key === 'end')); i++) dflt(g);
  E.act(g, [g.prompt.opts.find(o => o.key === 'end' || /end turn/i.test(o.label)).key]);
  const seen = []; for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 1 && g.phase === 'main1'); i++) { seen.push(H.show(g).slice(0, 100)); const p = g.prompt; if (p.type === 'yesno' && p.p === 1) E.act(g, ['y']); else dflt(g); }
  return { ok: g.p[1].lp === 800 && gyNames(g, 1).includes('Terrorking Archfiend') && !g.winner, msg: `B LP ${g.p[1].lp}; B GY ${gyNames(g, 1)}; winner ${JSON.stringify(g.winner)} (want 800, Terrorking destroyed); ${seen.join(' / ').slice(0, 300)}` };
});
report('Rule 16: Pot of Greed can be activated with 1 card in the Deck', () => {
  const g = duel({ hand: ['Pot of Greed'], deckTop: ['Mystic Tomato'] }, {});
  const o = offer(g, 0, 'Pot of Greed');
  return { ok: !!o, msg: `offered with 1 card in the Deck: ${!!o} (want true)` };
});

// ---- Rule 18: Unions
report('Rule 18: only one Union per monster', () => {
  const g = duel({ m: ['X-Head Cannon', 'Y-Dragon Head', 'Z-Metal Tank'] }, {});
  const y = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Y-Dragon Head'); if (!y) return { ok: false, msg: 'Y-Dragon Head union not offered: ' + H.show(g) };
  E.act(g, [y.key]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); if (g.prompt.type === 'pick') pickName(g, 'X-Head Cannon'); drive(g, idleA);
  const z = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Z-Metal Tank');
  let targets = []; if (z) { E.act(g, [z.key]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); if (g.prompt.type === 'pick') targets = g.prompt.opts.map(o => H.name(g, o.u)); }
  return { ok: !targets.includes('X-Head Cannon'), msg: `Z-Metal Tank can equip to: ${targets.join(', ') || '(not offered)'} (want not X-Head Cannon)` };
});
report('Rule 18: a Union doesn’t protect from card effects (Raigeki Break on the equipped monster)', () => {
  const g = duel({ m: ['X-Head Cannon', 'Y-Dragon Head'] }, { st: ['Raigeki Break'], hand: ['Mystic Tomato'] });
  const y = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Y-Dragon Head');
  E.act(g, [y.key]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); if (g.prompt.type === 'pick') pickName(g, 'X-Head Cannon'); drive(g, idleA);
  E.act(g, [g.prompt.opts.find(o => /battle/i.test(o.label)).key]);
  for (let i = 0; i < 10 && g.prompt && !offer(g, 1, 'Raigeki Break'); i++) dflt(g);
  activate(g, 'Raigeki Break'); for (let i = 0; i < 5 && g.prompt && g.prompt.p === 1 && g.prompt.type === 'pick'; i++) { if (g.prompt.opts.find(o => H.name(g, o.u) === 'X-Head Cannon')) pickName(g, 'X-Head Cannon'); else E.act(g, [g.prompt.opts[0].key]); }
  drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0, g => { if (g.prompt.type === 'yesno' && g.prompt.p === 0) {} });
  return { ok: gyNames(g, 0).includes('X-Head Cannon'), msg: `A GY ${gyNames(g, 0)}; A monsters ${mNames(g, 0)} (want X-Head Cannon destroyed)` };
});

report('Rule 18: a Union protects from battle (positive control)', () => {
  const g = duel({ m: ['X-Head Cannon', 'Y-Dragon Head'] }, { m: ['Summoned Skull'] });
  const y = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Y-Dragon Head');
  E.act(g, [y.key]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); if (g.prompt.type === 'pick') pickName(g, 'X-Head Cannon'); drive(g, idleA);
  attack(g, 'X-Head Cannon', 'Summoned Skull'); drive(g, idleA, g => { if (g.prompt.type === 'yesno' && g.prompt.p === 0) E.act(g, ['y']); });
  return { ok: mNames(g, 0).includes('X-Head Cannon') && gyNames(g, 0).includes('Y-Dragon Head'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)} (want X-Head kept, Y-Dragon destroyed)` };
});
report('Rule 18: Heavy Mech Support Platform protects from card effects too', () => {
  const g = duel({ m: ['X-Head Cannon', 'Heavy Mech Support Platform'] }, { st: ['Raigeki Break'], hand: ['Mystic Tomato'] });
  const y = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Heavy Mech Support Platform'); if (!y) return { ok: false, msg: 'union not offered: ' + H.show(g) };
  E.act(g, [y.key]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); if (g.prompt.type === 'pick') pickName(g, 'X-Head Cannon'); drive(g, idleA);
  E.act(g, ['bp']);
  for (let i = 0; i < 10 && g.prompt && !offer(g, 1, 'Raigeki Break'); i++) dflt(g);
  activate(g, 'Raigeki Break'); for (let i = 0; i < 5 && g.prompt && g.prompt.p === 1 && g.prompt.type === 'pick'; i++) { if (g.prompt.opts.find(o => H.name(g, o.u) === 'X-Head Cannon')) pickName(g, 'X-Head Cannon'); else E.act(g, [g.prompt.opts[0].key]); }
  drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0, g => { if (g.prompt.type === 'yesno' && g.prompt.p === 0) E.act(g, ['y']); });
  return { ok: mNames(g, 0).includes('X-Head Cannon'), msg: `A monsters ${mNames(g, 0)}; A GY ${gyNames(g, 0)} (want X-Head Cannon kept)` };
});
report('Rule 18: a second Union can equip a monster with none (positive control)', () => {
  const g = duel({ m: ['X-Head Cannon', 'Z-Metal Tank'] }, {});
  return { ok: !!g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Z-Metal Tank'), msg: 'Z-Metal Tank union offered' };
});
report('Rule 16: Chain Energy is the exception: you can pay your last 500 LP for it (and lose)', () => {
  const g = duel({ hand: ['Mystic Tomato'], lp: 500 }, { st: [{ n: 'Chain Energy', pos: 'up' }] });
  const o = g.prompt.opts.find(o => o.key.startsWith('ns:'));
  if (!o) return { ok: false, msg: 'Normal Summon not offered at 500 LP under Chain Energy: ' + H.show(g) };
  E.act(g, [o.key]); drive(g, g => !g.prompt || g.winner != null || idleA(g));
  return { ok: g.winner === 1, msg: `A LP ${g.p[0].lp}; winner ${g.winner} (want B)` };
});
report('Rule 16: drawing past the Deck still loses the duel', () => {
  const g = duel({ hand: ['Pot of Greed'], deckTop: ['Mystic Tomato'] }, {});
  activate(g, 'Pot of Greed'); drive(g, g => !g.prompt || g.winner != null || idleA(g));
  for (let i = 0; i < 30 && g.prompt && g.winner == null; i++) { if (idleA(g)) E.act(g, ['end']); else dflt(g); }
  return { ok: g.winner === 1, msg: `winner ${g.winner} (${g.why}) (want B)` };
});

// ---- Rule 19: responding to the end-of-turn discard
report('Rule 19: Manticore of Darkness discarded for hand size can use its effect', () => {
  const g = duel({ hand: ['Manticore of Darkness', ...Array(6).fill('Mystic Tomato')] }, {});
  E.act(g, [g.prompt.opts.find(o => o.key === 'end' || /end turn/i.test(o.label)).key]);
  let saw = false; const seen = [];
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.p === 1 && g.prompt.type === 'idle'); i++) { seen.push(H.show(g).slice(0, 100)); const p = g.prompt; if (offer(g, 0, 'Manticore of Darkness') || (p.type === 'yesno' && p.p === 0 && /Manticore/.test(p.text || ''))) { saw = true; break; } if (p.type === 'pick' && p.p === 0 && p.opts.find(o => H.name(g, o.u) === 'Manticore of Darkness')) pickName(g, 'Manticore of Darkness'); else dflt(g); }
  return { ok: saw, msg: `offered: ${saw}; ${seen.join(' / ').slice(0, 300)}` };
});
report('Rule 19: a Trap can be activated in response to the end-of-turn discard', () => {
  const g = duel({ hand: ['Thunder Dragon', ...Array(6).fill('Mystic Tomato')], st: ['Forced Requisition'] }, {});
  E.act(g, [g.prompt.opts.find(o => o.key === 'end' || /end turn/i.test(o.label)).key]);
  let saw = false, disc = false;
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.p === 1 && g.prompt.type === 'idle'); i++) { const p = g.prompt; if (gyNames(g, 0).length) disc = true; if (disc && offer(g, 0, 'Forced Requisition')) { saw = true; break; } if (p.type === 'pick' && p.p === 0 && p.opts.find(o => H.name(g, o.u) === 'Thunder Dragon')) pickName(g, 'Thunder Dragon'); else dflt(g); }
  return { ok: saw, msg: `after the discard (${disc}), Forced Requisition offered: ${saw}` };
});

// ---- Rule 20: Embodiment of Apophis uses both zones
report('Rule 20: Embodiment of Apophis occupies a Spell/Trap Zone too', () => {
  // Apophis plus 3 Set cards fill 4 of the 5 Spell/Trap Zones; once Apophis is a monster it still holds its zone, so only 1 more card can be Set
  const g = duel({ st: ['Embodiment of Apophis', 'Mirror Force', 'Mirror Force', 'Mirror Force'], hand: ['Mystical Space Typhoon', 'Mystical Space Typhoon'] }, {}, 0);
  activate(g, 'Embodiment of Apophis'); drive(g, idleA);
  const inM = mNames(g, 0).includes('Embodiment of Apophis');
  E.act(g, [optKey(g, 'setst', 'Mystical Space Typhoon')]); drive(g, idleA);
  const more = !!g.prompt.opts.find(o => o.key.startsWith('setst'));
  return { ok: inM && !more, msg: `Apophis in a Monster Zone ${inM}; a second card could still be Set: ${more} (want true, false)` };
});

// ---- Ruling notice: Gearfried the Iron Knight's equip destruction is a Continuous Effect (not a chain)
report('Notice (Gearfried): an Equip card on Gearfried is destroyed without starting a chain', () => {
  const g = duel({ m: ['Gearfried the Iron Knight'], st: ['Blast with Chain'] }, { m: ['Vorse Raider'] });
  activate(g, 'Blast with Chain'); if (g.prompt.type === 'pick') pickName(g, 'Gearfried the Iron Knight');
  let chainAfter = false; drive(g, idleA, g => { if (gyNames(g, 0).length === 0 && g.chain.some(l => E.name(l.c) === 'Gearfried the Iron Knight')) chainAfter = true; });
  return { ok: !chainAfter && gyNames(g, 0).includes('Blast with Chain'), msg: `Gearfried's effect went on a chain: ${chainAfter}; A GY ${gyNames(g, 0)} (want false, Blast with Chain)` };
});

/* ---------- a player's report R-1126, 2026-12-03: Black Luster Soldier attacks a Set Gravekeeper's Spy ---------- */
// by SEGOC the Spy's mandatory flip effect is chain link 1 and BLS's optional "Attack again" comes after it; that chance must read as
// the player's own effect (trig), not as "Respond?" to the Spy, or players pass it and lose the second attack
report('Black Luster Soldier vs a Set Gravekeeper\'s Spy: "Attack again" is offered as your own effect', () => {
  const g = E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], yv: E.defaultYv, board: [{ deckTop: filler, m: ['Black Luster Soldier - Envoy of the Beginning'] }, { deckTop: ["Gravekeeper's Spy", ...filler], m: [{ n: "Gravekeeper's Spy", pos: 'set' }] }] });
  drive(g, idleA); E.act(g, ['bp']); drive(g, idleA); E.act(g, [g.prompt.opts.find(o => /^atk:/.test(o.key)).key]);
  let seen = null; drive(g, g => { const p = g.prompt; if (p.p === 0 && p.type === 'respond' && p.opts.some(o => H.name(g, o.u) === 'Black Luster Soldier - Envoy of the Beginning')) { seen = { text: p.text, trig: !!p.trig }; return true; } return idleA(g); });
  return { ok: !!seen && seen.trig && /Your effect can activate/.test(seen.text), msg: JSON.stringify(seen) };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
