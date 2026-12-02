// Edison card rulings, batch 03 (play/.audit/edison-rules/batch-03.json, edisonformat.com card rulings).
//   node play/engine-ygo/tests/card-rulings/edison-03.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const step = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const toIdle = (g, p = 0) => { for (let i = 0; i < 40 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === p); i++) step(g); };
// enter the Battle Phase and declare an attack; picks the named target if asked
const attack = (g, atk, tgt) => {
  toIdle(g); H.pick(g, /Battle/, 0); toIdle(g);
  E.act(g, [optKey(g, 'atk', atk)]);
  if (g.prompt && g.prompt.type === 'pick' && tgt) { const o = g.prompt.opts.find(o => H.name(g, o.u) === tgt); if (!o) throw new Error('no target ' + tgt + ': ' + H.show(g)); E.act(g, [o.key]); }
};
// answer prompts by default, but say yes when the yesno text or an offer matches re (for player p); returns the prompts seen
const runWith = (g, yes, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { const p = g.prompt; seen.push(H.show(g).slice(0, 200)); if (yes) { const a = yes(g); if (a) { E.act(g, [a]); continue; } } step(g); } return seen; };

report('Ehren returns a Set Morphing Jar to the Deck, and its FLIP effect still activates and resolves', () => {
  const g = duel({ m: ['Ehren, Lightsworn Monk'], hand: ['Mystic Tomato'] }, { m: [{ n: 'Morphing Jar', pos: 'set' }], hand: ['Sangan', 'Sangan'] });
  attack(g, 'Ehren, Lightsworn Monk', 'Morphing Jar');
  const seen = runWith(g, null, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  const left = g.log.some(l => /Morphing Jar left the field/.test(l)), jarInDeck = !names(g, 1, 'm').includes('Morphing Jar') && !names(g, 1, 'gy').includes('Morphing Jar');
  const bHand = names(g, 1, 'hand').length, bGy = names(g, 1, 'gy');
  return { ok: left && jarInDeck && bHand === 5 && bGy.filter(n => n === 'Sangan').length === 2, msg: `Jar returned to the Deck ${left && jarInDeck} (then drawn back by its own FLIP); B hand ${bHand} (want 5); B GY ${bGy} (want both Sangans discarded by the FLIP)` };
});

report('Neo-Spacian Grand Mole returns a Set Flip monster before it is flipped (no FLIP effect)', () => {
  const g = duel({ m: ['Neo-Spacian Grand Mole'] }, { m: [{ n: 'Morphing Jar', pos: 'set' }], hand: ['Sangan'] });
  attack(g, 'Neo-Spacian Grand Mole', 'Morphing Jar');
  let asked = false;
  runWith(g, g => { const p = g.prompt; if (p.p === 0 && (p.type === 'yesno' && /Mole/.test(p.text || '') || offer(g, 0, 'Neo-Spacian Grand Mole'))) { asked = true; return p.type === 'yesno' ? 'y' : offer(g, 0, 'Neo-Spacian Grand Mole').key; } }, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  const jar = names(g, 1, 'hand').includes('Morphing Jar'), bHand = names(g, 1, 'hand');
  return { ok: asked && jar && bHand.includes('Sangan') && bHand.length === 2, msg: `Mole offered ${asked}; B hand ${bHand} (want Sangan + Morphing Jar, no FLIP)` };
});

report('Drill Warrior: Peten discarded by its banish effect does not miss the timing', () => {
  const g = duel({ m: ['Drill Warrior'], hand: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, {});
  toIdle(g);
  const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Drill Warrior' && /banish|remove|discard/i.test(o.label)) || g.prompt.opts.filter(o => o.kind === 'act' && H.name(g, o.u) === 'Drill Warrior')[1];
  if (!o) return { ok: false, msg: 'Drill Warrior banish effect not offered: ' + H.show(g) };
  E.act(g, [o.key]);
  let peten = false;
  runWith(g, g => { const p = g.prompt; if (p.p === 0 && ((p.type === 'yesno' && /Peten/.test(p.text || '')) || offer(g, 0, 'Peten the Dark Clown'))) { peten = true; return p.type === 'yesno' ? 'y' : offer(g, 0, 'Peten the Dark Clown').key; } }, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  return { ok: peten && names(g, 0, 'ban').includes('Drill Warrior'), msg: `Peten offered ${peten}; A banished ${names(g, 0, 'ban')}` };
});

report('Phantom of Chaos can target an Effect Monster but not a Gemini monster in the GY', () => {
  const g1 = duel({ m: ['Phantom of Chaos'], gy: ['Sangan'] }, {});
  toIdle(g1); const ctl = offer(g1, 0, 'Phantom of Chaos');
  const g = duel({ m: ['Phantom of Chaos'], gy: ['Gigaplant'] }, {});
  toIdle(g); const gem = offer(g, 0, 'Phantom of Chaos');
  return { ok: !!ctl && !gem, msg: `offered with Sangan in GY ${!!ctl} (want true); with only Gigaplant ${!!gem} (want false)` };
});

report('Dimensional Fissure stops Herald of Orange Light (its cost sends monsters "to the Graveyard")', () => {
  const mk = fis => duel({ m: ['Dimensional Alchemist'], st: fis ? [{ n: 'Dimensional Fissure', pos: 'up' }] : [] }, { hand: ['Herald of Orange Light', 'Shining Angel'] });
  const run = fis => { const g = mk(fis); toIdle(g); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Dimensional Alchemist').key]); let saw = false; for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { if (offer(g, 1, 'Herald of Orange Light')) saw = true; step(g); } return saw; };
  const ctl = run(false), fis = run(true);
  return { ok: ctl && !fis, msg: `Herald offered without Fissure ${ctl} (want true); with Fissure ${fis} (want false)` };
});

report('The White Stone of Legend discarded for hand size still adds Blue-Eyes', () => {
  const g = duel({ hand: ['The White Stone of Legend', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'], deckTop: ['Blue-Eyes White Dragon', ...filler] }, {});
  toIdle(g); const end = g.prompt.opts.find(o => o.key === 'end' || /End turn/i.test(o.label)); if (!end) return { ok: false, msg: 'no end: ' + H.show(g) };
  E.act(g, [end.key]); const seen = [];
  for (let i = 0; i < 40 && g.prompt && g.turnNo < 2; i++) { const p = g.prompt; seen.push(H.show(g).slice(0, 160)); if (p.type === 'pick' && p.p === 0) { const ws = p.opts.find(o => H.name(g, o.u) === 'The White Stone of Legend'); E.act(g, ws ? [ws.key] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); } else step(g); }
  const bewd = names(g, 0, 'hand').includes('Blue-Eyes White Dragon') || names(g, 0, 'gy').includes('Blue-Eyes White Dragon');
  return { ok: bewd && names(g, 0, 'gy').includes('The White Stone of Legend'), msg: `Blue-Eyes left the Deck ${bewd}; A GY ${names(g, 0, 'gy')}; prompts ${seen.join(' / ').slice(0, 300)}` };
});

report('Morphing Jar: a player with fewer than 5 cards in the Deck loses', () => {
  const g = duel({ m: [{ n: 'Morphing Jar', pos: 'set' }], deckTop: ['Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'] }, {});
  toIdle(g); const fs = g.prompt.opts.find(o => H.name(g, o.u) === 'Morphing Jar' && /flip/i.test(o.label + o.key));
  if (!fs) return { ok: false, msg: 'no Flip Summon: ' + H.show(g) };
  E.act(g, [fs.key]); for (let i = 0; i < 20 && g.prompt && g.winner == null; i++) step(g);
  return { ok: g.winner === 1, msg: `winner ${g.winner} (want 1, B); ${g.why}` };
});

report('Dandylion discarded for Monster Reincarnation and returned to hand by it still makes 2 Fluff Tokens', () => {
  const g = duel({ hand: ['Monster Reincarnation', 'Dandylion'], gy: ['Sangan'] }, {});
  toIdle(g); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Monster Reincarnation').key]);
  for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { const p = g.prompt; if (p.type === 'pick' && p.p === 0) { const d = p.opts.find(o => H.name(g, o.u) === 'Dandylion'); E.act(g, d ? [d.key] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); } else step(g); }
  const toks = g.p[0].m.filter(c => c && /Fluff/.test(E.name(c))).length;
  return { ok: toks === 2 && names(g, 0, 'hand').includes('Dandylion'), msg: `Fluff Tokens ${toks} (want 2); A hand ${names(g, 0, 'hand')}` };
});

report('Archlord Kristya destroyed with Dimensional Fissure face-up returns to the top of the Deck', () => {
  const g = duel({ hand: ['Smashing Ground'], st: [{ n: 'Dimensional Fissure', pos: 'up' }] }, { m: ['Archlord Kristya'] });
  toIdle(g); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Smashing Ground').key]);
  toIdle(g);
  const top = g.p[1].deck.length ? E.name(g.p[1].deck[0]) + '/' + E.name(g.p[1].deck[g.p[1].deck.length - 1]) : '';
  const inDeck = names(g, 1, 'deck').includes('Archlord Kristya');
  return { ok: inDeck, msg: `Kristya in B Deck ${inDeck}; B banished ${names(g, 1, 'ban')}; Deck ends ${top}` };
});

report('Archlord Kristya Summoned into Bottomless Trap Hole is banished', () => {
  const g = duel({ hand: ['Archlord Kristya'], m: ['Mystic Tomato', 'Mystic Tomato'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Archlord Kristya')]);
  let saw = false;
  for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { const p = g.prompt; if (p.type === 'pick' && p.p === 0 && i < 4) { E.act(g, p.opts.slice(0, Math.max(p.min, 2)).map(o => o.key)); continue; } const b = offer(g, 1, 'Bottomless Trap Hole'); if (b) { saw = true; E.act(g, [b.key]); continue; } step(g); }
  return { ok: saw && names(g, 0, 'ban').includes('Archlord Kristya'), msg: `Bottomless offered ${saw}; A banished ${names(g, 0, 'ban')}; A Deck has Kristya ${names(g, 0, 'deck').includes('Archlord Kristya')}` };
});

report('Lumina can\'t activate with no Lightsworn in the GY, even if the discard would be one', () => {
  const g1 = duel({ m: ['Lumina, Lightsworn Summoner'], hand: ['Ehren, Lightsworn Monk'], gy: ['Ryko, Lightsworn Hunter'] }, {});
  toIdle(g1); const ctl = offer(g1, 0, 'Lumina, Lightsworn Summoner');
  const g = duel({ m: ['Lumina, Lightsworn Summoner'], hand: ['Ehren, Lightsworn Monk'] }, {});
  toIdle(g); const o = offer(g, 0, 'Lumina, Lightsworn Summoner');
  return { ok: !!ctl && !o, msg: `offered with Ryko in GY ${!!ctl} (want true); with empty GY ${!!o} (want false)` };
});

report('Instant Fusion: only 1 per turn; the Fusion Monster can\'t attack and is destroyed in the End Phase', () => {
  const g = duel({ hand: ['Instant Fusion', 'Instant Fusion'], extra: ['Flame Swordsman', 'Flame Swordsman'] }, {});
  toIdle(g); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Instant Fusion').key]);
  toIdle(g);
  const fs = names(g, 0, 'm').includes('Flame Swordsman'), again = offer(g, 0, 'Instant Fusion'), lp = g.p[0].lp;
  H.pick(g, /Battle/, 0); toIdle(g); const atk = g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Flame Swordsman');
  const end = g.prompt.opts.find(o => o.key === 'end' || /End turn|End Battle/i.test(o.label)); E.act(g, [end.key]);
  for (let i = 0; i < 30 && g.prompt && g.turnNo < 2; i++) { const p = g.prompt; if (p.type === 'idle' && p.p === 0) { const e = p.opts.find(o => o.key === 'end' || /End turn/i.test(o.label)); E.act(g, [(e || p.opts[0]).key]); } else step(g); }
  const gone = !names(g, 0, 'm').includes('Flame Swordsman') && names(g, 0, 'gy').includes('Flame Swordsman');
  return { ok: fs && !again && lp === 7000 && !atk && gone, msg: `summoned ${fs}, LP ${lp}, 2nd offered ${!!again} (want false), can attack ${!!atk} (want false), destroyed at End Phase ${gone}` };
});

console.log(`${pass} pass, ${bad} fail`);
if (bad) process.exit(1);
