// Goat card rulings batch 03 (play/.audit/goat-rules/batch-03.json, goatformat.com Individual Card Rulings, Burning Beast to Cost Down):
// scenario checks for the rulings where today's YGOPro script (or our Goat-era version) could differ.
//   node play/engine-ygo/tests/card-rulings/goat-03.mjs      (from the repo root)
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
// known open items, listed in GOAT_RULES.md (not counted as failures): none (Chaos Emperor Dragon follows the ruling, Zack 2026-12-01)
const OPEN = /^$/;
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok && OPEN.test(what)) { console.log(`OPEN ${what}: ${r.msg}`); return; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'PASS' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); };
// answer with defaults until stop(g); watch(g) may answer the prompt itself
const drive = (g, stop, watch = () => {}, n = 80) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { const before = g.prompt; watch(g); if (g.prompt === before && g.prompt && !stop(g)) dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
// pick the option naming card n in a pick prompt (if this is one); returns true when it answered
const pickIf = (g, n, p = null) => { if (g.prompt.type !== 'pick' || (p != null && g.prompt.p !== p)) return false; const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) return false; E.act(g, [o.key]); return true; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); };
const attack = (g, who, target) => { E.act(g, [optKey(g, 'atk', who)]); if (g.prompt && g.prompt.type === 'pick') { const o = target ? g.prompt.opts.find(o => H.name(g, o.u) === target) : (g.prompt.opts.find(o => /direct/i.test(o.label)) || g.prompt.opts[0]); E.act(g, [o.key]); } };
const VERBOSE = process.env.VERBOSE; const log = g => VERBOSE && console.log(g.log.slice(-15).join('\n'));

// ---- Burning Land: only activated if a Field Spell is on the field; the destruction is a one-time effect on resolution.
report('Burning Land: not offered with no Field Spell on the field; offered with one (control)', () => {
  const g0 = duel({ hand: ['Burning Land'] }, {}); H.passUntil(g0, p => p.type === 'idle');
  const g1 = duel({ hand: ['Burning Land'] }, { fz: 'Sogen' }); H.passUntil(g1, p => p.type === 'idle');
  const a = !!offer(g0, 0, 'Burning Land'), b = !!offer(g1, 0, 'Burning Land');
  return { ok: !a && b, msg: `no Field Spell: offered ${a} (want false); with Sogen: offered ${b} (want true)` };
});
report('Burning Land: a Field Spell activated after it resolved stays on the field (one-time destruction)', () => {
  const g = duel({ hand: ['Burning Land', 'Mountain'] }, { fz: 'Sogen' }); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Burning Land'); drive(g, idleA);
  const sogenGone = names(g, 1, 'gy').includes('Sogen');
  activate(g, 'Mountain'); drive(g, idleA);
  const mtn = g.p[0].fz ? E.name(g.p[0].fz) : (names(g, 0, 'st').includes('Mountain') ? 'Mountain' : null);
  const mtnGy = names(g, 0, 'gy').includes('Mountain'); log(g);
  return { ok: sogenGone && !mtnGy, msg: `Sogen destroyed on resolution ${sogenGone} (want true); Mountain activated later sent to GY ${mtnGy} (want false)` };
});

// ---- Burst Stream of Destruction: "If Imperial Order is activated later, its effect is negated and Blue-Eyes CAN attack."
const burst = withIO => {
  const g = duel({ hand: ['Burst Stream of Destruction'], m: ['Blue-Eyes White Dragon'], st: withIO ? [{ n: 'Imperial Order', pos: 'set' }] : [] }, { m: ['Giant Rat'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Burst Stream of Destruction'); drive(g, idleA);
  if (withIO) { activate(g, 'Imperial Order'); drive(g, idleA); }
  toBattle(g); const can = !!g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Blue-Eyes White Dragon');
  return { can, rat: names(g, 1, 'gy').includes('Giant Rat'), io: names(g, 0, 'st').includes('Imperial Order') };
};
report('Burst Stream: Blue-Eyes cannot attack after it resolves (control)', () => { const r = burst(false); return { ok: r.rat && !r.can, msg: `Giant Rat destroyed ${r.rat}; Blue-Eyes can attack ${r.can} (want false)` }; });
report('Burst Stream: Imperial Order activated afterwards lets Blue-Eyes attack', () => { const r = burst(true); return { ok: r.io && r.can, msg: `Imperial Order face-up ${r.io}; Blue-Eyes can attack ${r.can} (want true)` }; });

// ---- Butterfly Dagger - Elma: returns only if destroyed while equipped; not when the monster is destroyed by battle; not when MST is chained to its activation.
report('Elma: destroyed by MST while equipped, its return is offered (control)', () => {
  const g = duel({ m: ['Giant Rat'], st: [{ n: 'Butterfly Dagger - Elma', pos: 'set' }] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Butterfly Dagger - Elma');
  drive(g, idleA, g => pickIf(g, 'Giant Rat', 0));
  if (!names(g, 0, 'st').includes('Butterfly Dagger - Elma')) return { ok: false, msg: 'Elma not equipped (setup): ' + names(g, 0, 'st') };
  H.pick(g, /End/, 0); let saw = false, used = false;
  drive(g, g => g.turnNo > 1 && g.prompt.type === 'idle' && g.prompt.p === 1 && used, g => {
    if (!used && g.prompt.p === 1 && offer(g, 1, 'Mystical Space Typhoon')) { activate(g, 'Mystical Space Typhoon'); used = true; return; }
    if (pickIf(g, 'Butterfly Dagger - Elma', 1)) return;
    if (offer(g, 0, 'Butterfly Dagger - Elma') && g.prompt.type !== 'idle') { saw = true; E.act(g, [g.prompt.type === 'yesno' ? 'y' : offer(g, 0, 'Butterfly Dagger - Elma').key]); }
  }, 120);
  log(g);
  const back = g.log.some(l => /A added Butterfly Dagger - Elma to the hand/.test(l));
  return { ok: used && saw && back, msg: `MST used ${used}; return offered ${saw} (want true); Elma returned to hand ${back}` };
});
report('Elma: the equipped monster is destroyed by battle, Elma cannot return', () => {
  const g = duel({ m: ['Giant Rat'], st: [{ n: 'Butterfly Dagger - Elma', pos: 'set' }] }, { m: [{ n: 'Summoned Skull', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Butterfly Dagger - Elma');
  drive(g, idleA, g => pickIf(g, 'Giant Rat', 0));
  toBattle(g); attack(g, 'Giant Rat', 'Summoned Skull'); let saw = false;
  drive(g, g => idleA(g) && names(g, 0, 'gy').includes('Butterfly Dagger - Elma'), g => { if (g.prompt.type !== 'idle' && offer(g, 0, 'Butterfly Dagger - Elma')) saw = true; });
  // also run through any optional prompts until A's idle, still watching
  return { ok: names(g, 0, 'gy').includes('Butterfly Dagger - Elma') && !saw, msg: `Elma in GY ${names(g, 0, 'gy').includes('Butterfly Dagger - Elma')}; return offered ${saw} (want false)` };
});
report('Elma: MST chained to its activation, Elma cannot return', () => {
  const g = duel({ m: ['Giant Rat'], hand: ['Butterfly Dagger - Elma'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Butterfly Dagger - Elma'); let saw = false, used = false;
  drive(g, g => idleA(g) && !g.chain.length, g => {
    if (!used && offer(g, 1, 'Mystical Space Typhoon')) { activate(g, 'Mystical Space Typhoon'); used = true; return; }
    if (pickIf(g, 'Butterfly Dagger - Elma', 1) || pickIf(g, 'Giant Rat', 0)) return;
    if (g.prompt.type !== 'idle' && offer(g, 0, 'Butterfly Dagger - Elma')) saw = true;
  });
  return { ok: used && names(g, 0, 'gy').includes('Butterfly Dagger - Elma') && !saw, msg: `MST chained ${used}; Elma in GY ${names(g, 0, 'gy').includes('Butterfly Dagger - Elma')}; return offered ${saw} (want false)` };
});

// ---- Call of the Haunted: destroyed in a chain to its activation, nothing is Summoned. Turned face-down by Book of Moon, the monster is severed.
report('Call of the Haunted: MST chained to its activation, the monster is not Special Summoned', () => {
  const g = duel({ st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Summoned Skull'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Call of the Haunted'); let used = false;
  drive(g, idleA, g => {
    if (!used && offer(g, 1, 'Mystical Space Typhoon')) { activate(g, 'Mystical Space Typhoon'); used = true; return; }
    if (pickIf(g, 'Call of the Haunted', 1) || pickIf(g, 'Summoned Skull', 0)) return;
  });
  const on = names(g, 0, 'm').includes('Summoned Skull');
  return { ok: used && !on && names(g, 0, 'gy').includes('Summoned Skull'), msg: `MST chained ${used}; Summoned Skull on field ${on} (want false)` };
});
report('Call of the Haunted: after Book of Moon flips the monster face-down, destroying Call leaves the monster', () => {
  const g = duel({ st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Summoned Skull'], hand: ['Book of Moon', 'Mystical Space Typhoon'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Call of the Haunted'); drive(g, idleA, g => pickIf(g, 'Summoned Skull', 0));
  if (!names(g, 0, 'm').includes('Summoned Skull')) return { ok: false, msg: 'Skull not revived (setup)' };
  activate(g, 'Book of Moon'); drive(g, idleA, g => pickIf(g, 'Summoned Skull', 0));
  const fd = g.p[0].m.find(c => c && E.name(c) === 'Summoned Skull');
  activate(g, 'Mystical Space Typhoon'); drive(g, idleA, g => pickIf(g, 'Call of the Haunted', 0)); log(g);
  const on = names(g, 0, 'm').includes('Summoned Skull');
  return { ok: names(g, 0, 'gy').includes('Call of the Haunted') && on, msg: `Skull face-down ${fd && fd.pos}; Call destroyed ${names(g, 0, 'gy').includes('Call of the Haunted')}; Skull still on field ${on} (want true)` };
});

// ---- Card Destruction: can be activated if only the opponent has cards in hand.
report('Card Destruction: offered with it as your only card when the opponent has cards; not when neither has', () => {
  const g1 = duel({ hand: ['Card Destruction'] }, { hand: ['Giant Rat', 'Sangan'] }); H.passUntil(g1, p => p.type === 'idle');
  const g0 = duel({ hand: ['Card Destruction'] }, {}); H.passUntil(g0, p => p.type === 'idle');
  const a = !!offer(g1, 0, 'Card Destruction'), b = !!offer(g0, 0, 'Card Destruction');
  if (a) { activate(g1, 'Card Destruction'); drive(g1, idleA); }
  return { ok: a && !b && g1.p[1].hand.length === 2 && g1.p[0].hand.length === 0, msg: `opp has 2 cards: offered ${a} (want true), after: A hand ${g1.p[0].hand.length} (want 0), B hand ${g1.p[1].hand.length} (want 2); no cards anywhere: offered ${b} (want false)` };
});
report('Card Destruction: with Banisher of the Light, each player still draws as many as they discarded', () => {
  const g = duel({ hand: ['Card Destruction', 'Giant Rat', 'Sangan'], m: ['Banisher of the Light'] }, { hand: ['Giant Rat'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Card Destruction'); drive(g, idleA);
  return { ok: g.p[0].hand.length === 2 && g.p[1].hand.length === 1, msg: `A hand ${g.p[0].hand.length} (want 2), B hand ${g.p[1].hand.length} (want 1); A banished ${names(g, 0, 'ban')}` };
});

// ---- Cost Down: Level 5-6 Normal Summoned without a Tribute; does not lower a Ritual Monster's Level requirement.
report('Cost Down: a Level 6 monster is Normal Summoned without a Tribute', () => {
  const g = duel({ hand: ['Cost Down', 'Sangan', 'Summoned Skull'] }, {}); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Cost Down'); drive(g, idleA, g => pickIf(g, 'Sangan', 0));
  const o = g.prompt.opts.find(o => o.key.startsWith('ns') && H.name(g, o.u) === 'Summoned Skull');
  if (o) { E.act(g, [o.key]); drive(g, idleA); }
  return { ok: !!o && names(g, 0, 'm').includes('Summoned Skull'), msg: `Normal Summon offered ${!!o}; Skull on field ${names(g, 0, 'm').includes('Summoned Skull')}` };
});
const ritual = (cd, m = ['Archfiend Soldier']) => {
  const g = duel({ hand: [...(cd ? ['Cost Down', 'Sangan'] : []), 'Black Luster Ritual', 'Black Luster Soldier'], m }, {});
  H.passUntil(g, p => p.type === 'idle'); if (cd) { activate(g, 'Cost Down'); drive(g, idleA, g => pickIf(g, 'Sangan', 0)); }
  return !!offer(g, 0, 'Black Luster Ritual');
};
report('Cost Down: the Level 8 Ritual still needs 8 Levels, so a Level 6 Tribute is not enough', () => {
  const ctl = ritual(true, ['Archfiend Soldier', 'Giant Rat']), without = ritual(false), withCd = ritual(true);
  return { ok: ctl && !without && !withCd, msg: `control (Level 6 + Level 4 on the field, Cost Down active) offered ${ctl} (want true); Black Luster Ritual offered with only a Level 6 on the field: without Cost Down ${without} (want false), with Cost Down ${withCd} (want false)` };
});

report('Chaos Emperor Dragon: Tokens leave the field but add no damage', () => {
  const g = duel({ m: ['Chaos Emperor Dragon - Envoy of the End'] }, { m: ['Giant Rat'], st: ['Scapegoat'] });
  // B makes 4 Sheep Tokens in response to the effect; they leave the field but never reach the GY
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Chaos Emperor Dragon - Envoy of the End');
  let sheep = false; drive(g, idleA, g => { if (!sheep && g.prompt.p === 1 && g.prompt.type === 'respond' && offer(g, 1, 'Scapegoat')) { E.act(g, [offer(g, 1, 'Scapegoat').key]); sheep = true; return true; } });
  const sent = g.p[0].gy.length + g.p[1].gy.length, tokensLeft = g.p[1].m.filter(Boolean).length;
  return { ok: sheep && tokensLeft === 0 && g.p[1].lp === 8000 - 300 * sent, msg: `Scapegoat ${sheep}; B monsters left ${tokensLeft}; cards in GYs ${sent}; B LP ${g.p[1].lp} (want ${8000 - 300 * sent})` };
});
// ---- Chaos Emperor Dragon: damage counts the cards BOTH players send to the Graveyard (ruling), x300.
report('Chaos Emperor Dragon: damage is 300 for every card sent to either Graveyard', () => {
  const g = duel({ m: ['Chaos Emperor Dragon - Envoy of the End'], hand: ['Giant Rat', 'Sangan'] }, { m: ['Giant Rat'], hand: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Chaos Emperor Dragon - Envoy of the End'); drive(g, idleA);
  const sent = g.p[0].gy.length + g.p[1].gy.length;
  return { ok: g.p[1].lp === 8000 - 300 * sent, msg: `cards sent ${sent}; B LP ${g.p[1].lp} (want ${8000 - 300 * sent}; 300 x opponent's cards only would be ${8000 - 300 * g.p[1].gy.length})` };
});

// ---- Change of Heart: a monster turned face-down by Book of Moon still returns in the End Phase.
report('Change of Heart: monster flipped face-down by Book of Moon still returns at the End Phase', () => {
  const g = duel({ hand: ['Change of Heart', 'Book of Moon'] }, { m: ['Summoned Skull'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart'); drive(g, idleA, g => pickIf(g, 'Summoned Skull'));
  const took = names(g, 0, 'm').includes('Summoned Skull');
  activate(g, 'Book of Moon'); drive(g, idleA, g => pickIf(g, 'Summoned Skull'));
  H.pick(g, /End/, 0); drive(g, g => g.prompt.p === 1 && g.prompt.type === 'idle');
  return { ok: took && names(g, 1, 'm').includes('Summoned Skull'), msg: `taken ${took}; Skull back on B's field ${names(g, 1, 'm').includes('Summoned Skull')} (want true); A field ${names(g, 0, 'm')}` };
});

// ---- Cannon Soldier: can Tribute a face-down monster, and itself.
report('Cannon Soldier: can Tribute a face-down monster', () => {
  const g = duel({ m: ['Cannon Soldier', { n: 'Giant Rat', pos: 'set' }] }, {}); H.passUntil(g, p => p.type === 'idle');
  activate(g, 'Cannon Soldier'); let could = false;
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Giant Rat')) { could = true; pickIf(g, 'Giant Rat', 0); } });
  return { ok: could && g.p[1].lp === 7500, msg: `face-down Giant Rat offered ${could}; B LP ${g.p[1].lp} (want 7500)` };
});

// ---- Ceasefire: activatable with a face-down Defense monster or a face-up Effect Monster; not with only a face-up Normal Monster.
report('Ceasefire: not offered with only a face-up Normal Monster; offered with a face-down monster (control)', () => {
  const g0 = duel({ st: [{ n: 'Ceasefire', pos: 'set' }], m: ['Summoned Skull'] }, {}); H.passUntil(g0, p => p.type === 'idle');
  const g1 = duel({ st: [{ n: 'Ceasefire', pos: 'set' }], m: ['Summoned Skull'] }, { m: [{ n: 'Giant Rat', pos: 'set' }] }); H.passUntil(g1, p => p.type === 'idle');
  const a = !!offer(g0, 0, 'Ceasefire'), b = !!offer(g1, 0, 'Ceasefire');
  return { ok: !a && b, msg: `only Skull: offered ${a} (want false); with a face-down monster: offered ${b} (want true)` };
});

console.log(`\n${pass} passed, ${bad} failed`);
