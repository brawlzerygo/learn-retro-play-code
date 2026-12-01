// Goat period scripts: one scenario per patched card, one ok/FAIL line each.
//   node play/engine-ygo/tests/patches-goat.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E);
const filler = Array(10).fill('Mystic Tomato');
const duel = (a, b) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
const report = (card, fn) => { try { const r = fn(); console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${card}: ${r.msg}`); } catch (e) { console.log(`FAIL ${card}: ${e.message}`); } };
const actOpt = (g, n) => g.prompt && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n);

// Ring of Destruction: on its own controller's turn, on the opponent's Summoned Skull (2500, more than B's 2000 LP);
// both players take 2500 at the same time, so the duel is a draw.
report('Ring of Destruction', () => {
  const g = duel({ st: ['Ring of Destruction'], lp: 2000 }, { m: ['Summoned Skull'], lp: 2000 });
  const a = actOpt(g, 'Ring of Destruction'); if (!a) return { ok: false, msg: 'cannot activate on its own turn against a 2500 ATK monster with B at 2000: ' + H.show(g) };
  E.act(g, [a.key]); if (g.prompt && g.prompt.type === 'pick') H.pick(g, /Summoned Skull/, 0);
  H.passUntil(g, p => p.type === 'idle');
  return { ok: g.p[0].lp === 0 && g.p[1].lp === 0 && g.winner != null, msg: `LP A ${g.p[0].lp}, B ${g.p[1].lp}; winner ${JSON.stringify(g.winner)} (${g.why})` };
});

// Snatch Steal: A takes Summoned Skull; at the start of the Battle Phase B turns it face-down with Book of Moon.
// Snatch Steal goes to the GY and the Skull stays on A's side. Then: with 5 monsters A can't activate it at all.
report('Snatch Steal', () => {
  const g = duel({ hand: ['Snatch Steal'] }, { m: ['Summoned Skull'], st: ['Book of Moon'] });
  const a = actOpt(g, 'Snatch Steal'); if (!a) throw new Error('cannot activate: ' + H.show(g));
  E.act(g, [a.key]); if (g.prompt && g.prompt.type === 'pick') H.pick(g, /Summoned Skull/, 0);
  H.passUntil(g, p => p.type === 'idle');
  if (!H.find(g, 0, 'm', 'Summoned Skull')) throw new Error('Skull was not taken');
  H.pick(g, /Battle Phase/, 0);
  H.passUntil(g, p => p.p === 1 && !!actOpt(g, 'Book of Moon'));
  E.act(g, [actOpt(g, 'Book of Moon').key]); if (g.prompt && g.prompt.type === 'pick') H.pick(g, /Summoned Skull/, 1);
  H.passUntil(g, p => p.type === 'idle');
  const sk = g.p[0].m.find(c => c && c.zone === 'm' && E.name(c) === 'Summoned Skull') || g.p[0].m.find(c => c && c.pos === 'set');
  const onA = !!g.p[0].m.find(c => c && c.pos === 'set'), onB = g.p[1].m.some(c => c), ssGy = !!H.find(g, 0, 'gy', 'Snatch Steal');
  const g2 = duel({ hand: ['Snatch Steal'], m: Array(5).fill('Mystic Tomato') }, { m: ['Summoned Skull'] });
  const blocked = !actOpt(g2, 'Snatch Steal');
  return { ok: onA && !onB && ssGy && blocked, msg: `after Book of Moon: face-down monster on A's side ${onA}, on B's side ${onB}, Snatch Steal in A's GY ${ssGy}; with no free Monster Zone it can't be activated: ${blocked}` };
});

// Sinister Serpent: A ends turn 1 with Serpent in the GY (declining turn 1's return); in A's next Standby Phase it returns, A discards it again
// (Graceful Charity), and after B's turn (where the modern text banishes it) it returns again in A's following Standby Phase.
report('Sinister Serpent', () => {
  const g = duel({ gy: ['Sinister Serpent'], deckTop: ['Graceful Charity', ...filler] }, {});
  let back = 0;
  // say yes to Serpent's Standby Phase trigger, pass everything else, until the prompt is idle for player p
  const run = (p) => { for (let i = 0; i < 60 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === p); i++) {
    const P = g.prompt, s = actOpt(g, 'Sinister Serpent');
    if (P.type === 'yesno') E.act(g, [/Sinister Serpent/.test(P.text || '') ? 'y' : 'n']); else if (s) E.act(g, [s.key]);
    else if (P.type === 'respond') E.act(g, ['pass']); else if (P.type === 'choose') E.act(g, [P.opts[0].key]); else throw new Error('stuck: ' + H.show(g)); } };
  const toMyStandby = () => {
    run(0); H.pick(g, /End turn/, 0); run(1); H.pick(g, /End turn/, 1); run(0);
    if (H.find(g, 0, 'hand', 'Sinister Serpent')) back++;
  };
  if (g.prompt && g.prompt.type === 'yesno') E.act(g, ['n']);   // the preset board opens in turn 1's Standby trigger: leave it in the GY
  toMyStandby();
  if (back !== 1) throw new Error('did not return the first time: ' + H.show(g));
  const gc = actOpt(g, 'Graceful Charity'); if (!gc) throw new Error('no Graceful Charity: ' + H.show(g));
  E.act(g, [gc.key]); H.passUntil(g, p => p.type === 'pick');
  const sv = g.prompt.opts.find(o => H.name(g, o.u) === 'Sinister Serpent'), other = g.prompt.opts.find(o => o !== sv);
  E.act(g, [sv.key, other.key]); H.passUntil(g, p => p.type === 'idle');
  if (!H.find(g, 0, 'gy', 'Sinister Serpent')) throw new Error('Serpent not discarded: ' + H.show(g));
  toMyStandby();
  const banished = !!H.find(g, 0, 'ban', 'Sinister Serpent');
  return { ok: back === 2 && !banished, msg: `returned to the hand in ${back} of 2 Standby Phases, banished: ${banished}` };
});

// Drive a duel: rule(P) returns the keys to answer prompt P, or null for the default (pass, no, first choice, first options of a pick).
const drive = (g, rule, until, steps = 60) => {
  for (let i = 0; i < steps && g.prompt && !until(g.prompt); i++) {
    const P = g.prompt, k = rule(P);
    if (k) { E.act(g, k); continue; }
    if (P.type === 'respond') E.act(g, ['pass']); else if (P.type === 'yesno') E.act(g, ['n']);
    else if (P.type === 'choose') E.act(g, [P.opts[0].key]); else if (P.type === 'pick') E.act(g, P.opts.slice(0, P.min || 1).map(o => o.key));
    else throw new Error('stuck: ' + H.show(g));
  }
};
const keysFor = (g, P, re) => P.opts.filter(o => o.u != null && re.test(H.name(g, o.u))).slice(0, P.min || 1).map(o => o.key);
const idleOf = p => P => P.type === 'idle' && P.p === p;

// Brain Control: the 2005 errata takes any face-up monster, here a Fusion (Thousand Dragon); with 5 monsters of your own it can't be activated.
report('Brain Control', () => {
  const g = duel({ hand: ['Brain Control'] }, { m: ['Thousand Dragon'] });
  const a = actOpt(g, 'Brain Control'); if (!a) return { ok: false, msg: 'cannot activate against a face-up Fusion monster' };
  E.act(g, [a.key]);
  drive(g, P => P.type === 'pick' ? keysFor(g, P, /Thousand Dragon/) : null, idleOf(0));
  const taken = !!H.find(g, 0, 'm', 'Thousand Dragon');
  const g2 = duel({ hand: ['Brain Control'], m: Array(5).fill('Mystic Tomato') }, { m: ['Summoned Skull'] });
  const blocked = !actOpt(g2, 'Brain Control');
  return { ok: taken && blocked, msg: `took Thousand Dragon: ${taken}; with 5 monsters it can't be activated: ${blocked}` };
});

// Necrovalley: Sinister Serpent's Standby Phase effect activates in the GY and moves only itself, so it isn't negated.
report('Necrovalley', () => {
  const g = duel({ fz: 'Necrovalley', gy: ['Sinister Serpent'] }, {});
  drive(g, P => P.type === 'yesno' && /Sinister Serpent/.test(P.text || '') ? ['y'] : (actOpt(g, 'Sinister Serpent') && P.type !== 'idle' ? [actOpt(g, 'Sinister Serpent').key] : null), idleOf(0));
  const inHand = !!H.find(g, 0, 'hand', 'Sinister Serpent');
  return { ok: inHand, msg: `Sinister Serpent returned to the hand with Necrovalley on the field: ${inHand}` };
});

// Dark Magician of Chaos: Special Summoned by Monster Reborn, its trigger brings Monster Reborn straight back to the hand (not in the End Phase).
report('Dark Magician of Chaos', () => {
  const g = duel({ hand: ['Monster Reborn'], gy: ['Dark Magician of Chaos'] }, {});
  const a = actOpt(g, 'Monster Reborn'); if (!a) throw new Error('cannot activate Monster Reborn: ' + H.show(g));
  E.act(g, [a.key]);
  drive(g, P => P.type === 'pick' ? (keysFor(g, P, /Dark Magician of Chaos|Monster Reborn/).length ? keysFor(g, P, /Dark Magician of Chaos|Monster Reborn/) : null)
    : P.type === 'yesno' && /Dark Magician of Chaos/.test(P.text || '') ? ['y'] : (P.type === 'respond' && P.p === 0 && actOpt(g, 'Dark Magician of Chaos') ? [actOpt(g, 'Dark Magician of Chaos').key] : null), idleOf(0));
  const dm = !!H.find(g, 0, 'm', 'Dark Magician of Chaos'), back = !!H.find(g, 0, 'hand', 'Monster Reborn');
  return { ok: dm && back && g.phase === 'main1', msg: `DMoC on the field ${dm}, Monster Reborn back in the hand in Main Phase 1: ${back} (${g.phase})` };
});

// Freed the Brave Wanderer: B chains Ring of Destruction and destroys Freed; the targeted Summoned Skull is still destroyed.
report('Freed the Brave Wanderer', () => {
  const g = duel({ m: ['Freed the Brave Wanderer'], gy: ['Shining Angel', 'Shining Angel'] }, { m: ['Summoned Skull'], st: ['Ring of Destruction'] });
  const a = actOpt(g, 'Freed the Brave Wanderer'); if (!a) throw new Error('cannot activate Freed: ' + H.show(g));
  E.act(g, [a.key]);
  let rung = false;
  drive(g, P => {
    if (P.type === 'pick') { const k = keysFor(g, P, P.p === 1 ? /Freed/ : /Shining Angel|Summoned Skull/); return k.length ? k : null; }
    if (P.type === 'respond' && P.p === 1 && !rung && actOpt(g, 'Ring of Destruction')) { rung = true; return [actOpt(g, 'Ring of Destruction').key]; }
    return null;
  }, idleOf(0));
  const freedGone = !H.find(g, 0, 'm', 'Freed the Brave Wanderer'), skull = !!H.find(g, 1, 'gy', 'Summoned Skull');
  return { ok: rung && freedGone && skull, msg: `Ring chained ${rung}, Freed destroyed ${freedGone}, Summoned Skull destroyed ${skull}` };
});

// Catapult Turtle: no once-per-turn limit in 2005: Tribute two Mystic Tomatoes in one turn for 700 each.
report('Catapult Turtle', () => {
  const g = duel({ m: ['Catapult Turtle', 'Mystic Tomato', 'Mystic Tomato'] }, {});
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const a = actOpt(g, 'Catapult Turtle'); if (!a) break;
    E.act(g, [a.key]); n++;
    drive(g, P => P.type === 'pick' ? keysFor(g, P, /Mystic Tomato/) : null, idleOf(0));
  }
  return { ok: n === 2 && g.p[1].lp === 6600, msg: `activated ${n} times, B's LP ${g.p[1].lp}` };
});

// Dark Paladin: B negates Pot of Greed, A chains Ring of Destruction and destroys Paladin; Pot of Greed is still negated.
report('Dark Paladin', () => {
  const g = duel({ hand: ['Pot of Greed'], st: ['Ring of Destruction'] }, { m: ['Dark Paladin'], hand: ['Mystic Tomato'] });
  const a = actOpt(g, 'Pot of Greed'); if (!a) throw new Error('cannot activate Pot of Greed: ' + H.show(g));
  E.act(g, [a.key]);
  let pal = false, rung = false;
  drive(g, P => {
    if (P.type === 'respond' && P.p === 1 && !pal && actOpt(g, 'Dark Paladin')) { pal = true; return [actOpt(g, 'Dark Paladin').key]; }
    if (P.type === 'respond' && P.p === 0 && pal && !rung && actOpt(g, 'Ring of Destruction')) { rung = true; return [actOpt(g, 'Ring of Destruction').key]; }
    if (P.type === 'pick') { const k = keysFor(g, P, P.p === 1 ? /Mystic Tomato/ : /Dark Paladin/); return k.length ? k : null; }
    return null;
  }, idleOf(0));
  const gone = !H.find(g, 1, 'm', 'Dark Paladin'), drew = g.p[0].hand.length, potGy = !!H.find(g, 0, 'gy', 'Pot of Greed');
  return { ok: pal && rung && gone && drew === 0 && potGy, msg: `Paladin used ${pal}, Ring chained ${rung}, Paladin gone ${gone}, A's hand ${drew} (0 = Pot of Greed negated), Pot in GY ${potGy}` };
});
