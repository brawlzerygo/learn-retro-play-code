// Edison rules compendium checks, chains and timing (edisonformat.net/rules/compendium, read 2026-12-01): SEGOC, missing the
// timing with "then", trigger locations, phase triggers, the hand-size discard, Field Spells, "both/those", conjunction "and".
//   node play/engine-ygo/tests/edison-compendium-chains.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle') && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const has = (g, p, z, n) => names(g, p, z).includes(n);
// answer prompts until stop(g) is true: hook(g) may return keys for a prompt, else a default (pass, no, first cards, end turn)
const run = (g, stop, hook = () => null, n = 80) => {
  for (let i = 0; i < n && g.prompt && !stop(g); i++) {
    const p = g.prompt, k = hook(g, p);
    if (k) { E.act(g, k); continue; }
    if (p.type === 'respond') E.act(g, ['pass']);
    else if (p.type === 'yesno') E.act(g, ['n']);
    else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key));
    else if (p.type === 'idle') E.act(g, [(p.opts.find(o => o.key === 'end') || p.opts.find(o => o.key === 'endbp') || p.opts[0]).key]);
    else E.act(g, [p.opts[0].key]);
  }
};
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const pickNamed = (g, re) => { const o = g.prompt.opts.filter(o => re.test(H.name(g, o.u))); return o.length ? o.slice(0, Math.max(g.prompt.min, 1)).map(o => o.key) : null; };

// 1. SEGOC: turn player's mandatory, opponent's mandatory, turn player's optional, opponent's optional
report('SEGOC: Dark Hole on both players\' Sangan and Dupe Frog', () => {
  const g = duel({ hand: ['Dark Hole'], m: ['Sangan', 'Dupe Frog'], deckTop: ['Swap Frog', ...filler] }, { m: ['Sangan', 'Dupe Frog'], deckTop: ['Swap Frog', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Dark Hole/, 0);
  let order = null;
  run(g, g => { if (g.chain.length >= 4) order = g.chain.map(l => `${E.name(l.c)}(${g.p[0].gy.includes(l.c) ? 'A' : 'B'})`); return g.chain.length >= 4 || idleA(g); },
    (g, p) => p.type === 'respond' && p.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Dupe Frog') ? [p.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Dupe Frog').key] : null);
  const want = 'Sangan(A) > Sangan(B) > Dupe Frog(A) > Dupe Frog(B)';
  return { ok: order && order.join(' > ') === want, msg: `chain ${order ? order.join(' > ') : 'never reached 4 links: ' + g.log.slice(-8).join(' / ')} (want ${want})` };
});

// 2. Missing the timing with "then": Drill Warrior returns, then adds a monster: Bottomless can't answer the summon
const drillBack = (bottomless) => {
  const g = duel({ m: ['Drill Warrior'], hand: ['Mystic Tomato'], gy: ['Sangan'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Drill Warrior' && /anish|emove/i.test(o.label)) || g.prompt.opts.filter(o => o.kind === 'act' && H.name(g, o.u) === 'Drill Warrior')[1];
  if (!o) throw new Error('no Drill Warrior banish effect: ' + H.show(g));
  E.act(g, [o.key]);
  run(g, g => !has(g, 0, 'm', 'Drill Warrior') && has(g, 0, 'ban', 'Drill Warrior') && idleA(g));
  if (!has(g, 0, 'ban', 'Drill Warrior')) throw new Error('Drill Warrior not banished: ' + g.log.slice(-6).join(' / '));
  let saw = false;
  run(g, g => g.turnNo >= 3 && has(g, 0, 'm', 'Drill Warrior') && idleA(g), (g, p) => { if (offer(g, 1, 'Bottomless Trap Hole')) saw = true; return p.type === 'yesno' && p.p === 0 ? ['y'] : null; }, 120);
  return { g, saw };
};
report('Missing the timing: Drill Warrior\'s "Special Summon, then add" can\'t be answered by Bottomless', () => {
  const { g, saw } = drillBack();
  const back = has(g, 0, 'm', 'Drill Warrior'), got = g.log.some(l => /^A added .* to the hand/.test(l));
  if (!back) return { ok: false, msg: 'Drill Warrior never returned: ' + g.log.slice(-10).join(' / ') };
  return { ok: !saw && got, msg: `Drill Warrior back ${back}, a monster added from the GY ${got}; B offered Bottomless ${saw} (want false)` };
});
report('  control: Bottomless IS offered on a Call of the Haunted summon at Chain Link 1', () => {
  const g = duel({ st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Vorse Raider'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Call of the Haunted').key]);
  let saw = false; run(g, g => idleA(g) || saw, () => { if (offer(g, 1, 'Bottomless Trap Hole')) saw = true; return null; });
  return { ok: saw, msg: `B offered Bottomless after Call resolves: ${saw} (want true)` };
});

// 3. Trigger locations: Sacred Crane's "when Special Summoned: draw" still activates after it was destroyed in the same chain
report('Trigger locations: Sacred Crane destroyed with Call still draws on a new chain', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Sacred Crane'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Mystical Space Typhoon').key]);
  if (g.prompt.type === 'pick') E.act(g, pickNamed(g, /Call of the Haunted/));
  const hand0 = g.p[1].hand.length; let called = false, crane = false;
  run(g, idleA, (g, p) => {
    if (g.chain.some(l => E.name(l.c) === 'Sacred Crane')) crane = true;
    const c = offer(g, 1, 'Call of the Haunted'); if (c && !called) { called = true; return [c.key]; }
    if (p.type === 'pick' && p.p === 1) return pickNamed(g, /Sacred Crane/);
    return p.type === 'yesno' ? ['y'] : null;
  });
  const inGy = has(g, 1, 'gy', 'Sacred Crane'), drew = g.p[1].hand.length - hand0;
  if (!called) return { ok: false, msg: 'B never offered Call of the Haunted in response to MST' };
  return { ok: inGy && drew === 1, msg: `Crane in GY ${inGy} (want true); B drew ${drew} (want 1); Crane effect on a chain ${crane}; log: ${g.log.slice(-6).join(' / ')}` };
});

// 4. Phase triggers: two at once don't chain; a negated one activates again
report('Phase triggers: Jain and Ehren End Phase mills don\'t share a chain', () => {
  const g = duel({ m: ['Jain, Lightsworn Paladin', 'Ehren, Lightsworn Monk'], deckTop: Array(20).fill('Mystic Tomato') }, {});
  H.passUntil(g, p => p.type === 'idle');
  run(g, g => g.turnNo >= 2);
  const acts = g.log.filter(l => /activated (Jain|Ehren)/.test(l)), cl2 = acts.filter(l => /Chain Link 2/.test(l)).length;
  // the second must activate only after the first has resolved: a mill line between the two activations
  const i1 = g.log.indexOf(acts[0]), i2 = g.log.indexOf(acts[1]), between = acts.length === 2 && g.log.slice(i1, i2).some(l => /sent from the Deck/.test(l));
  const milled = g.p[0].gy.length;
  return { ok: acts.length === 2 && !cl2 && between && milled === 5, msg: `activations ${acts.length} (want 2), as Chain Link 2 ${cl2} (want 0), first resolved before the second ${between}; milled ${milled} (want 5)` };
});
report('Phase triggers: Light and Darkness Dragon negates Jain\'s End Phase effect, Jain activates again', () => {
  const g = duel({ m: ['Jain, Lightsworn Paladin'], deckTop: Array(20).fill('Mystic Tomato') }, { m: ['Light and Darkness Dragon'] });
  H.passUntil(g, p => p.type === 'idle');
  run(g, g => g.turnNo >= 2, () => null, 150);
  const jain = g.log.filter(l => /A activated Jain/.test(l)).length, neg = g.log.filter(l => /Light and Darkness Dragon/.test(l)).length, milled = g.p[0].gy.length;
  return { ok: jain >= 2, msg: `Jain's effect activated ${jain} time(s) (want 2+); LaDD log lines ${neg}; milled ${milled}; log: ${g.log.filter(l => /Jain|Light and/.test(l)).slice(0, 6).join(' / ')}` };
});

// 5. End Phase hand-size discard
const fbWs = () => duel({ hand: ['Foolish Burial'], deckTop: ['The White Stone of Legend', 'Blue-Eyes White Dragon', ...filler], st: [{ n: 'Call of the Haunted', pos: 'set' }] }, { st: [{ n: 'Dust Tornado', pos: 'set' }] });
report('  control: Dust Tornado IS offered against White Stone\'s search when Foolish Burial sends it', () => {
  const g = fbWs(); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Foolish Burial').key]);
  let saw = false;
  run(g, g => idleA(g) || saw, (g, p) => { if (offer(g, 1, 'Dust Tornado') && g.chain.some(l => E.name(l.c) === 'The White Stone of Legend')) saw = true; return p.type === 'pick' && p.p === 0 ? pickNamed(g, /White Stone|Blue-Eyes/) : null; });
  return { ok: saw, msg: `B offered Dust Tornado against White Stone's search: ${saw} (want true)` };
});
report('Hand-size discard: White Stone\'s search activates, Dust Tornado can\'t be chained', () => {
  const g = duel({ hand: ['The White Stone of Legend', ...Array(6).fill('Mystic Tomato')], deckTop: ['Blue-Eyes White Dragon', ...filler], st: [{ n: 'Call of the Haunted', pos: 'set' }] }, { st: [{ n: 'Dust Tornado', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  let saw = false, ws = false, own = false;
  run(g, g => g.turnNo >= 2, (g, p) => {
    if (g.chain.some(l => E.name(l.c) === 'The White Stone of Legend')) { ws = true; if (offer(g, 1, 'Dust Tornado')) saw = true; if (offer(g, 0, 'Call of the Haunted')) own = true; }
    if (p.type === 'pick' && p.p === 0 && /discard|hand/i.test(p.text || '')) return pickNamed(g, /White Stone/);
    return null;
  });
  const got = g.log.some(l => /A added Blue-Eyes White Dragon/.test(l)), dis = has(g, 0, 'gy', 'The White Stone of Legend');
  ws = ws || g.log.some(l => /A activated The White Stone of Legend/.test(l));   // with nobody able to respond, the chain resolves without a window
  return { ok: dis && ws && got && !saw && !own, msg: `White Stone discarded ${dis}; its search on a chain ${ws}, Blue-Eyes added ${got} (want true); B offered Dust Tornado ${saw}, A offered its own Call of the Haunted ${own} (want false, false)` };
});
report('  control: Peten\'s effect IS offered when Dark Hole destroys it', () => {
  const g = duel({ hand: ['Dark Hole'], m: ['Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Dark Hole/, 0);
  let saw = false; run(g, g => idleA(g) || saw, () => { if (offer(g, 0, 'Peten the Dark Clown') || (g.prompt.type === 'yesno' && g.prompt.p === 0 && /Peten/.test(g.prompt.text))) saw = true; return null; });
  return { ok: saw, msg: `Peten offered: ${saw} (want true)` };
});
report('Hand-size discard: Peten the Dark Clown\'s effect can\'t activate', () => {
  const g = duel({ hand: ['Peten the Dark Clown', ...Array(6).fill('Mystic Tomato')], deckTop: ['Peten the Dark Clown', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle');
  let saw = false, dis = false;
  run(g, g => g.turnNo >= 2, (g, p) => {
    if (has(g, 0, 'gy', 'Peten the Dark Clown')) { dis = true; if (offer(g, 0, 'Peten the Dark Clown') || (p.type === 'yesno' && p.p === 0 && /Peten/.test(p.text || ''))) saw = true; }
    if (p.type === 'pick' && p.p === 0 && /discard|hand/i.test(p.text || '')) return pickNamed(g, /Peten/);
    return null;
  });
  const summoned = has(g, 0, 'm', 'Peten the Dark Clown'); dis = dis || g.log.some(l => /A discarded Peten the Dark Clown/.test(l));   // the discard is often the last thing before the next turn, with no prompt after it
  return { ok: dis && !saw && !summoned, msg: `Peten discarded ${dis}; its effect offered ${saw}, Peten summoned from Deck ${summoned} (want false, false)` };
});

// 6. One Field Spell (compendium, Single Field Spell): the opponent's Field Spell is destroyed only when the new one resolves, and stays if
// the new one is negated; your own old Field Spell goes as you activate the new one (the Geartown and Earthbound Immortal examples)
const fieldCase = (mst) => {
  const g = duel({ hand: ['Sogen'] }, { fz: 'Mountain', st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Sogen').key]);
  let oldDuring = null;
  run(g, idleA, (g, p) => {
    if (p.p === 1 && p.type === 'respond' && oldDuring === null) { oldDuring = names(g, 1, 'gy').includes('Mountain') ? false : true; const o = offer(g, 1, 'Mystical Space Typhoon'); if (mst && o) return [o.key]; }
    return null;
  });
  return { g, oldDuring };
};
report("Field Spells: the opponent's Mountain stays until Sogen resolves, then is destroyed", () => {
  const { g, oldDuring } = fieldCase(false);
  const mtnGy = has(g, 1, 'gy', 'Mountain');
  return { ok: oldDuring === true && mtnGy, msg: `Mountain still on the field while B could respond ${oldDuring} (want true); Mountain in GY after ${mtnGy} (want true)` };
});
report("Field Spells: Sogen destroyed by MST in response, the opponent's Mountain stays", () => {
  const { g, oldDuring } = fieldCase(true);
  const mtnGy = has(g, 1, 'gy', 'Mountain'), sogGy = has(g, 0, 'gy', 'Sogen');
  return { ok: sogGy && !mtnGy, msg: `Sogen in GY ${sogGy} (want true); Mountain in GY ${mtnGy} (want false); Mountain on field during the window ${oldDuring}` };
});
report('Field Spells: your own old Field Spell goes as you activate the new one', () => {
  const g = duel({ hand: ['Sogen'], fz: 'Mountain' }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Sogen').key]);
  let gone = null;
  run(g, idleA, (g, p) => { if (p.p === 1 && p.type === 'respond' && gone === null) gone = has(g, 0, 'gy', 'Mountain'); return null; });
  return { ok: gone === true, msg: `Mountain already in the GY while B could respond ${gone} (want true)` };
});

// 7. Both/those: Pot of Avarice with one target gone shuffles none and draws none; Icarus Attack still destroys the target left
const avarice = (crow) => {
  const gy = ['Sangan', 'Vorse Raider', 'Dupe Frog', 'Mystic Tomato', 'Swap Frog'];
  const g = duel({ hand: ['Pot of Avarice'], gy }, { hand: crow ? ['D.D. Crow'] : [] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Pot of Avarice').key]);
  if (g.prompt.type === 'pick') E.act(g, g.prompt.opts.slice(0, 5).map(o => o.key));
  let crowed = false;
  run(g, idleA, (g, p) => { const o = offer(g, 1, 'D.D. Crow'); if (crow && o && !crowed) { crowed = true; return [o.key]; } return null; });
  return { g, crowed, gy: g.p[0].gy.filter(c => E.name(c) !== 'Pot of Avarice').length, ban: g.p[0].ban.length, hand: g.p[0].hand.length };
};
report('  control: Pot of Avarice with all 5 targets shuffles them and draws 2', () => {
  const r = avarice(false); return { ok: r.gy === 0 && r.hand === 2, msg: `monsters left in GY ${r.gy} (want 0), hand ${r.hand} (want 2)` };
});
report('Both/those: D.D. Crow banishes 1 Pot of Avarice target, nothing is shuffled or drawn', () => {
  const r = avarice(true);
  if (!r.crowed) return { ok: false, msg: 'B never offered D.D. Crow' };
  return { ok: r.ban === 1 && r.gy === 4 && r.hand === 0, msg: `banished ${r.ban} (want 1), monsters left in GY ${r.gy} (want 4), hand ${r.hand} (want 0)` };
});
report('Both/those: Icarus Attack still destroys the target left after the other left the field', () => {
  const g = duel({ m: ['Sacred Crane'], st: [{ n: 'Icarus Attack', pos: 'set' }, { n: 'Call of the Haunted', pos: 'set' }] }, { m: ['Vorse Raider'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }, { n: 'Royal Decree', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Icarus Attack').key]);
  let dt = false;
  run(g, idleA, (g, p) => {
    if (p.type === 'pick' && p.p === 0) return pickNamed(g, /Sacred Crane/) && /[Tt]ribute|[Rr]elease/.test(p.text || '') ? pickNamed(g, /Sacred Crane/) : (pickNamed(g, /Vorse Raider|Royal Decree/) ? p.opts.filter(o => /Vorse Raider|Royal Decree/.test(H.name(g, o.u))).slice(0, Math.max(p.min, 1)).map(o => o.key) : null);
    const o = offer(g, 1, 'Mystical Space Typhoon'); if (o && !dt) { dt = true; return [o.key]; }
    if (p.type === 'pick' && p.p === 1) return pickNamed(g, /Royal Decree/);
    return null;
  });
  const vr = has(g, 1, 'gy', 'Vorse Raider'), rd = has(g, 1, 'gy', 'Royal Decree'), tg = g.log.filter(l => /Royal Decree was destroyed/.test(l)).length;
  if (!dt) return { ok: false, msg: 'B never chained MST: ' + g.log.slice(-6).join(' / ') };
  return { ok: vr && rd && tg === 1, msg: `Royal Decree destroyed by MST first ${rd}; Vorse Raider still destroyed by Icarus ${vr} (want true); log: ${g.log.slice(-6).join(' / ')}` };
});

// 8. Conjunction "and": Quickdraw Synchron sending Peten: Peten activates on a new chain, Torrential can answer the summon
report('Conjunction "and": Quickdraw Synchron sends Peten; Peten\'s effect and Torrential Tribute are both offered', () => {
  const g = duel({ hand: ['Quickdraw Synchron', 'Peten the Dark Clown'], deckTop: ['Peten the Dark Clown', ...filler] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  const q = g.prompt.opts.find(o => H.name(g, o.u) === 'Quickdraw Synchron' && (o.kind === 'act' || /^sp/.test(o.key)));
  if (!q) return { ok: false, msg: 'no Quickdraw Synchron summon: ' + H.show(g) };
  E.act(g, [q.key]);
  let peten = false, torr = false, qsUp = false;
  run(g, idleA, (g, p) => {
    if (has(g, 0, 'm', 'Quickdraw Synchron')) qsUp = true;
    if (offer(g, 0, 'Peten the Dark Clown') || (p.type === 'yesno' && p.p === 0 && /Peten/.test(p.text || ''))) peten = true;
    if (qsUp && offer(g, 1, 'Torrential Tribute')) torr = true;
    if (p.type === 'pick' && p.p === 0) return pickNamed(g, /Peten/);
    return null;
  });
  return { ok: peten && torr, msg: `Quickdraw summoned ${qsUp}; Peten's effect offered ${peten} (want true); Torrential offered after the summon ${torr} (want true)` };
});
if (bad) process.exit(1);
