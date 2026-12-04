// The computer's must-do and learned rules (build/test_root.js AI5-AI11) on the YGOPro engine. Run: node play/engine-ygo/tests/ai-guards.mjs
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// Split per brain (brain split step 3, 2026-12-01): shared guards (must-do plays and rules every format follows), Edison guards and
// Goat guards. Each format engine runs its own set with the shared one: node ai-guards.mjs edison | goat | shared | all (default all).
const ONLY = (process.argv[2] || 'all').toLowerCase(), RUN = grp => ONLY === 'all' || grp === 'shared' || ONLY === grp;
const F = ctx.FORMATS.edison; E.init(F.cards, { format: 'edison' });
const FILL = 'Gene-Warped Warwolf', id = n => F.cards.find(c => c.n === n).id, mk = () => ({ name: 't', main: Array(40).fill(id(FILL)), extra: [] });
const dz = b => E.newDuel({ decks: [mk(), mk()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: b });
const optX = (g, re) => g.prompt.opts.find(o => re.test(o.key) || re.test(o.label));
const passMine = (g, p) => { for (let i = 0; i < 30 && g.prompt && g.prompt.type === 'respond' && g.prompt.p === p; i++) E.act(g, ['pass']); };
const LV = AI.LEVELS, N = lv => lv === 'beginner' ? 20 : 2;
if (RUN('shared')) { // shared
// AI5: Gravekeeper's Spy is Set, never Normal Summoned face-up
for (const lv of LV) { let up = 0; for (let i = 0; i < N(lv); i++) { const g = dz([{ hand: ["Gravekeeper's Spy"] }, {}]); const u = g.p[0].hand.find(c => E.name(c) === "Gravekeeper's Spy").u; if (AI.decide(g, 0, lv)[0] === 'ns:' + u) up++; } ok(!up, `AI5 ${lv}: Gravekeeper's Spy never Normal Summoned face-up (${up})`); }
}
if (RUN('shared')) { // shared
// AI6: Mirror Force against a lethal attack
var lethal = () => { const g = dz([{ m: [FILL] }, { lp: 1900, st: [{ n: 'Mirror Force', pos: 'set' }] }]); E.act(g, ['bp']); passMine(g, 0); E.act(g, [optX(g, /^atk:\d+:d$/).key]); passMine(g, 0); return g; };
for (const lv of LV) { let miss = 0; for (let i = 0; i < N(lv); i++) { const g = lethal(); const mf = g.p[1].st.find(Boolean); if (AI.decide(g, 1, lv)[0] !== optX(g, new RegExp('^a:' + mf.u + ':')).key) miss++; } ok(!miss, `AI6 ${lv}: Mirror Force against a lethal attack (missed ${miss})`); }
}
if (RUN('shared')) { // shared
// AI7: take the win
for (const lv of LV) { let miss = 0; for (let i = 0; i < N(lv); i++) { const g = dz([{ m: [FILL] }, { lp: 1500 }]); E.act(g, ['bp']); passMine(g, 0); if (!/^atk:/.test(AI.decide(g, 0, lv)[0])) miss++; } ok(!miss, `AI7 ${lv}: attacks for the win (missed ${miss})`); }
}
if (RUN('shared')) { // shared
// AI8: chain it or lose it (a Set Scapegoat targeted by Mystical Space Typhoon)
for (const lv of LV) { let miss = 0; for (let i = 0; i < N(lv); i++) {
  const g = dz([{ hand: ['Mystical Space Typhoon'] }, { m: [FILL], st: [{ n: 'Scapegoat', pos: 'set' }] }]); const sg = g.p[1].st.find(Boolean);
  E.act(g, [optX(g, new RegExp('^a:' + g.p[0].hand[0].u + ':')).key]); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(o => o.u === sg.u).key]); passMine(g, 0);
  const o = optX(g, new RegExp('^a:' + sg.u + ':')); if (!o || AI.decide(g, 1, lv)[0] !== o.key) miss++; } ok(!miss, `AI8 ${lv}: chains the Set Scapegoat Mystical Space Typhoon targets (missed ${miss})`); }
}
if (RUN('shared')) { // shared
// AI9: a low-ATK monster Special Summoned with a choice of position goes to Defense (Treeborn Frog coming back)
for (const lv of LV) { let atk = 0, asked = 0; for (let i = 0; i < N(lv); i++) {
  const g = dz([{ m: [FILL] }, { gy: ['Treeborn Frog'] }]); E.act(g, ['end']);
  for (let k = 0; k < 30 && g.prompt && !(g.prompt.type === 'choose' && /which position/.test(g.prompt.text)) && g.phase !== 'main1'; k++) { const pr = g.prompt; E.act(g, [pr.type === 'yesno' ? 'y' : pr.type === 'respond' ? 'pass' : pr.opts[0].key]); }
  if (g.prompt && g.prompt.type === 'choose' && /Treeborn Frog: which position/.test(g.prompt.text)) { asked++; const k = AI.decide(g, 1, lv)[0]; if (!/Defense/.test(g.prompt.opts.find(o => o.key === k).label)) atk++; } }
  ok(asked > 0 && !atk, `AI9 ${lv}: Treeborn Frog comes back in Defense Position (Attack ${atk}, asked ${asked}; at least one asked case required)`); }
}
if (RUN('shared')) { // shared
// AI10: a card it could play now is not paid as a discard cost
for (const lv of LV) { let bad = 0; for (let i = 0; i < N(lv); i++) {
  const g = dz([{ hand: ['Tribute to the Doomed', 'Mystical Space Typhoon', 'Gemini Elf'] }, { m: [FILL], st: [{ n: 'Mirror Force', pos: 'set' }] }]);
  const mst = g.p[0].hand.find(c => E.name(c) === 'Mystical Space Typhoon'), ttd = g.p[0].hand.find(c => E.name(c) === 'Tribute to the Doomed');
  AI.decide(g, 0, lv); E.act(g, [optX(g, new RegExp('^a:' + ttd.u + ':')).key]);
  for (let k = 0; k < 5 && g.prompt && !(g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => o.u === mst.u)); k++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.opts[0].key]);
  if (!g.prompt || g.prompt.type !== 'pick') { bad++; continue; } if (AI.decide(g, 0, lv).includes('u' + mst.u)) bad++; } ok(!bad, `AI10 ${lv}: keeps the live Mystical Space Typhoon when paying a discard (${bad})`); }
}
if (RUN('shared')) { // shared
// AI11: the Hint plays what Tournament plays
{ const random = Math.random; Math.random = () => 0.5; try { const g1 = lethal(), g2 = lethal(); ok(AI.best(g1, 1, 'tournament').keys.join() === AI.decide(g2, 1, 'tournament').join(), 'AI11: the Hint and Tournament agree'); } finally { Math.random = random; } }
}
if (RUN('shared')) { // shared
// AI12: a floodgate like Jinzo is never Set when it can be Summoned face-up (Zack, 2026-12-01: "jinzo should never be set"), both formats
for (const fmt of ['edison', 'goat']) { const Fm = ctx.FORMATS[fmt]; E.init(Fm.cards, { format: fmt }); const idf = n => Fm.cards.find(c => c.n === n).id;
  const mkf = () => ({ name: 't', main: Array(40).fill(idf(fmt === 'goat' ? 'Mystic Tomato' : 'Gene-Warped Warwolf')), extra: [] });
  for (const lv of LV) { let set = 0; for (let i = 0; i < N(lv); i++) {
    const g = E.newDuel({ decks: [mkf(), mkf()], seed: 1 + i, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ m: ['Sangan'], hand: ['Jinzo', 'Mystical Space Typhoon'] }, {}] });
    const j = g.p[0].hand.find(c => E.name(c) === 'Jinzo'); if (!optX(g, new RegExp('^set:' + j.u + '$'))) { set = -1; break; }
    if (AI.decide(g, 0, lv)[0] === 'set:' + j.u) set++; if (i === 0 && lv === 'tournament' && AI.best(g, 0, 'tournament').keys[0] === 'set:' + j.u) set++; }
    ok(set === 0, `AI12 ${fmt} ${lv}: Jinzo is never Set off Sangan (${set < 0 ? 'no Set option offered' : set})`); } }
}
if (RUN('goat')) { // goat
// AI13: a Set monster isn't worth its face-up effect (the root of AI12): face-up Jinzo scores well above a Set one; Set Sangan keeps its worth
{ const Fm = ctx.FORMATS.goat; E.init(Fm.cards, { format: 'goat' }); const idf = n => Fm.cards.find(c => c.n === n).id; const mkf = () => ({ name: 't', main: Array(40).fill(idf('Mystic Tomato')), extra: [] });
  const v = (n, pos) => AI.evaluate(E.newDuel({ decks: [mkf(), mkf()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ m: [{ n, pos }] }, {}] }), 0);
  const jz = v('Jinzo', 'atk') - v('Jinzo', 'set'), sg = v('Sangan', 'atk') - v('Sangan', 'set');
  ok(jz > 800, `AI13: face-up Jinzo is worth more than a Set one (by ${Math.round(jz)})`); ok(sg < 400, `AI13: a Set Sangan keeps its search's worth (gap ${Math.round(sg)})`); }
}
if (RUN('goat')) { // goat
// AI14: Zack's Goat demo turn (2026-12-01): Jinzo first, Black Luster Soldier banishes Spirit Reaper (battle can't remove it), Jinzo runs
// over Airknight Parshath, and Mystical Space Typhoon isn't spent on a Trap that Jinzo already shuts off
{ const Fm = ctx.FORMATS.goat; E.init(Fm.cards, { format: 'goat' }); const idf = n => Fm.cards.find(c => c.n === n).id; const mkf = () => ({ name: 't', main: Array(40).fill(idf('Mystic Tomato')), extra: [] });
  const random = Math.random; Math.random = () => 0.5;
  try { for (const lv of ['advanced', 'tournament']) {
    const g = E.newDuel({ decks: [mkf(), mkf()], seed: 3, first: 0, noShuffle: true, names: ['A', 'B'], board: [
      { hand: ['Black Luster Soldier - Envoy of the Beginning', 'Jinzo', 'Mystical Space Typhoon', 'Sinister Serpent'], m: ['Sangan'], gy: ['Shining Angel', 'Mystic Tomato'], turn: 2 },
      { m: ['Airknight Parshath', { n: 'Spirit Reaper', pos: 'def' }], st: [{ n: 'Sakuretsu Armor', pos: 'set' }], hand: ['Scapegoat', 'Book of Moon'] }] });
    const nm = u => { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy']) for (const c of P[z]) if (c && c.u === u) return E.name(c); return ''; };
    const plays = [];
    for (let i = 0; i < 40 && g.prompt && g.tp === 0 && g.winner == null; i++) { const p = g.prompt.p, k = AI.decide(g, p, lv); const o = g.prompt.opts && g.prompt.opts.find(x => x.key === k[0]);
      if (p === 0 && o && g.prompt.type === 'idle') plays.push(o.label.split(' ')[0] + ':' + nm(o.u)); E.act(g, k); }
    const first = plays.find(x => /^(Tribute|Special|Normal)/.test(x));
    ok(first === 'Tribute:Jinzo' && g.p[1].ban.some(c => E.name(c) === 'Spirit Reaper') && !g.p[1].m.some(Boolean) && !plays.includes('Activate:Mystical Space Typhoon'),
      `AI14 ${lv}: Jinzo first, Reaper banished, their field empty, MST kept (${plays.join(', ')})`); } } finally { Math.random = random; } }
}
if (RUN('goat')) { // goat
// AI15: timing principles from the player sweep (2026-12-01): draws, revivals and steals before the Normal Summon; Call of the Haunted
// waits past their Main Phase; Trap Dustshoot goes off at its first chance on their turn
{ const Fm = ctx.FORMATS.goat; E.init(Fm.cards, { format: 'goat' }); const idf = n => Fm.cards.find(c => c.n === n).id;
  const mkf = () => ({ name: 't', main: Array(40).fill(idf('Mystic Tomato')), extra: [] }); const random = Math.random; Math.random = () => 0.5;
  const nmf = (g, u) => { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy']) for (const c of P[z]) if (c && c.u === u) return E.name(c); return ''; };
  try {
    for (const [card, b] of [['Graceful Charity', [{ hand: ['Graceful Charity', 'Breaker the Magical Warrior', 'Sinister Serpent'] }, {}]],
      ['Premature Burial', [{ hand: ['Premature Burial', 'Sangan'], gy: ['Jinzo'] }, {}]], ['Snatch Steal', [{ hand: ['Snatch Steal', 'Sangan'] }, { m: ['Airknight Parshath'] }]]]) {
      const g = E.newDuel({ decks: [mkf(), mkf()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: b }); const k = AI.decide(g, 0, 'tournament');
      ok(nmf(g, +k[0].split(':')[1]) === card && /^a:/.test(k[0]), `AI15: ${card} before the Normal Summon (${k[0]})`); }
    const run = (b, want) => { const g = E.newDuel({ decks: [mkf(), mkf()], seed: 1, first: 1, noShuffle: true, names: ['A', 'B'], board: b }); const seen = [];
      for (let i = 0; i < 60 && g.prompt && g.turnNo <= 1; i++) { const p = g.prompt.p; let k;
        if (p === 0) { k = AI.decide(g, 0, 'tournament'); if (g.prompt.type === 'respond' && g.prompt.opts.some(o => /^a:/.test(o.key) && nmf(g, o.u) === want)) seen.push(g.phase + ':' + (/^a:/.test(k[0]) ? 'used' : 'held')); }
        else k = g.prompt.type === 'respond' ? ['pass'] : AI.decide(g, 1, 'intermediate'); E.act(g, k); } return seen; };
    const coth = run([{ st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Jinzo'], m: ['Sangan'] }, { m: ['Breaker the Magical Warrior'], hand: ['Mystic Tomato', 'Sangan', 'Sinister Serpent', 'Book of Moon'] }], 'Call of the Haunted');
    ok(!coth.some(x => /^main1:used/.test(x)), `AI15: Call of the Haunted held through their Main Phase (${coth.join(', ')})`);
    const dust = run([{ st: [{ n: 'Trap Dustshoot', pos: 'set' }], m: ['Sangan'] }, { hand: ['Jinzo', 'Breaker the Magical Warrior', 'Sangan', 'Book of Moon', 'Sinister Serpent'] }], 'Trap Dustshoot');
    ok(dust[0] === 'main1:used' || /used/.test(dust[0] || ''), `AI15: Trap Dustshoot at its first chance (${dust.join(', ')})`);
  } finally { Math.random = random; } }
}
if (RUN('shared')) { // shared
// AI16: every level goes to battle against an open field (a player's report R-1034, 2026-11-30: Intermediate never attacked).
// Beginner still slips at its usual rate, so it only needs to attack most of the time.
{ E.init(F.cards, { format: 'edison' }); const random = Math.random;
  try { for (const lv of LV) { let bp = 0; const n = lv === 'beginner' ? 20 : 4;
    // Beginner's slips are random by design: a fixed seed makes the guard repeatable (2026-12-01: it passed at exactly its bar unseeded)
    let sd = 12345; const seeded = () => { sd = (sd * 1103515245 + 12345) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < n; i++) { if (lv !== 'beginner') Math.random = () => 0.5; else Math.random = seeded;
      const g = dz([{ m: [FILL, 'Junk Synchron'], turn: 2 }, {}]); for (let k = 0; k < 10 && g.prompt && g.prompt.type !== 'idle'; k++) E.act(g, ['pass']);
      if (AI.decide(g, 0, lv)[0] === 'bp') bp++; }
    ok(lv === 'beginner' ? bp >= n * 0.5 : bp === n, `AI16 ${lv}: goes to the Battle Phase against an empty field (${bp}/${n})`); } } finally { Math.random = random; } }
}
if (RUN('edison')) { // edison
// AI17-19: a player's Dragon Turbo report (2026-12-01). One turn of player A's, at every level but Beginner (its slips are by design).
{ const Fm = ctx.FORMATS.edison; E.init(Fm.cards, { format: 'edison' }); const idf = n => Fm.cards.find(c => c.n === n).id;
  const mkf = () => ({ name: 't', main: Array(40).fill(idf('Gene-Warped Warwolf')), extra: [] });
  const QP = n => (Fm.cards.find(c => c.n === n) || {}).sub === 'Quick-Play';
  const turn = (board, lv) => { const g = E.newDuel({ decks: [mkf(), mkf()], seed: 7, first: 0, noShuffle: true, names: ['A', 'B'], board }); const did = [];
    const nm = u => { for (const P of g.p) for (const z of ['hand', 'm', 'st']) for (const c of P[z]) if (c && c.u === u) return E.name(c); return ''; };
    for (let n = 0; n < 60 && g.prompt && g.winner == null && g.turnNo <= 1; n++) { const p = g.prompt.p, k = AI.decide(g, p, lv); if (p === 0) did.push(k[0].split(':')[0] + ':' + nm(+k[0].split(':')[1])); E.act(g, k); }
    return { g, did }; };
  const random = Math.random; Math.random = () => 0.5;
  try { for (const lv of LV.filter(l => l !== 'beginner')) {
    // AI17: a Spell that isn't a Quick-Play is played or kept in hand, never Set for nothing (Heavy Storm only takes it)
    const a = turn([{ hand: ['Trade-In', 'Future Fusion', 'Cards of Consonance', 'Gene-Warped Warwolf'] }, {}], lv);
    const sets = a.did.filter(x => /^setst:/.test(x) && !QP(x.split(':')[1]));
    ok(!sets.length, `AI17 ${lv}: no Spell Set for nothing (${sets.join(', ') || 'none'})`);
    // AI18: Debris Dragon isn't Normal Summoned with no monster of 500 or less ATK in the Graveyard to bring back
    const b = turn([{ hand: ['Debris Dragon', 'Super Rejuvenation'], turn: 3 }, { m: ['Elemental HERO Stratos', 'Gladiator Beast Bestiari'] }], lv);
    ok(!b.did.includes('ns:Debris Dragon'), `AI18 ${lv}: Debris Dragon not summoned with nothing to revive (${b.did.join(', ')})`);
    // AI19: Super Rejuvenation only with a Dragon discarded or Tributed this turn, and then before the turn ends
    const c0 = turn([{ st: ['Super Rejuvenation'], hand: ['Gene-Warped Warwolf'], turn: 2 }, {}], lv);
    ok(!c0.did.includes('a:Super Rejuvenation'), `AI19 ${lv}: Super Rejuvenation kept with no Dragon discarded (${c0.did.join(', ')})`);
    const c1 = turn([{ st: ['Super Rejuvenation'], hand: ['Trade-In', 'Blue-Eyes White Dragon'], turn: 2 }, {}], lv);
    const ti = c1.did.indexOf('a:Trade-In'), sr = c1.did.indexOf('a:Super Rejuvenation');
    ok(ti >= 0 && sr > ti, `AI19 ${lv}: Super Rejuvenation activated after Trade-In discards Blue-Eyes (${c1.did.join(', ')})`); } } finally { Math.random = random; } }
}
if (RUN('shared')) { // shared
// AI20: an attack is worth whatever ending the battle after it leads to (2026-12-01, from every player decision: Tournament ended its
// Battle Phase into an empty field because only "end battle" reached its Main Phase 2 Synchro in the lookahead). A behavior check: the
// saved-duel positions that showed the bug replay only from local duel data (play/.duels, ids 3609 and others)
{ E.init(F.cards, { format: 'edison' }); const random = Math.random; Math.random = () => 0.5;
  try { const g = dz([{ m: ['Junk Synchron', 'Gene-Warped Warwolf'], extra: ['Black Rose Dragon'] }, { lp: 8000 }]); E.act(g, ['bp']);
    const k = AI.decide(g, 0, 'tournament'); ok(/^atk:/.test(k[0]), `AI20 tournament: attacks the empty field before its Main Phase 2 Synchro (${k.join(' ')})`); }
  finally { Math.random = random; } }
}
if (RUN('shared')) { // shared
// AI21: no pointless switch to Attack Position (a player's report R-1044, 2026-12-01: a Scapegoat Sheep Token turned to Attack Position for
// no reason; it tied the best move, so every level picked it often). A Defense Position Sangan facing Airknight Parshath beats nothing
{ E.init(F.cards, { format: 'edison' });
  for (const lv of LV) { let bad = 0, tried = 0; for (let i = 0; i < N(lv) * 2; i++) {
    const g = dz([{ m: [{ n: 'Sangan', pos: 'def' }], hand: [FILL] }, { m: ['Airknight Parshath'] }]); const o = optX(g, /^pos:/); if (!o) continue; tried++;
    if (AI.decide(g, 0, lv)[0] === o.key) bad++; }
  ok(tried && !bad, `AI21 ${lv}: no pointless switch to Attack Position (${bad} of ${tried})`); } }
}
if (RUN('shared')) { // shared
// AI22: reading their Set cards (readSets, 2026-12-02, Zack: "if the player... has already played Mirror Force, it should take that into its
// decision making"). Jinzo, then Dark Armed Dragon, then its effect, against a Set Torrential Tribute: with readSets the Set-card check looks
// as deep as the deeper re-check, so Jinzo goes first (rubric E-SEQ-2)
{ E.init(F.cards, { format: 'edison' }); const random = Math.random; Math.random = () => 0.5;
  try { const g = dz([{ m: ['Gene-Warped Warwolf'], hand: ['Jinzo', 'Dark Armed Dragon'], gy: ['Blackwing - Kalut the Moon Shadow', 'Blackwing - Bora the Spear', 'Blackwing - Shura the Blue Flame'] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] }]);
    const L = { setRisk: 1, readSets: 1 }, sc = AI.scoreMoves(g, 0, L).sort((a, b) => b.v - a.v), top = g.prompt.opts.find(o => o.key === sc[0].k[0]);
    ok(top && /Jinzo/.test(E.name(g.p[0].hand.find(c => c.u === top.u) || {})), `AI22 readSets: Jinzo before Dark Armed Dragon into a Set Torrential (${top && top.label})`); }
  finally { Math.random = random; } }
// AI23: card counting: with their only Mirror Force (Limited) already in their Graveyard, Mirror Force drops out of the guesses, and the
// computer attacks into their one Set card that it otherwise fears (Goat: the guess list is Mirror Force, Sakuretsu, Torrential)
{ const G = ctx.FORMATS.goat; E.init(G.cards, { format: 'goat' }); const random = Math.random; Math.random = () => 0.5;
  const gid = n => G.cards.find(c => c.n === n).id, gk = () => ({ name: 't', main: Array(40).fill(gid('Mystic Tomato')), extra: [] });
  const gz = b => E.newDuel({ decks: [gk(), gk()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: b });
  try { const score = gy => { const g = gz([{ m: ['Jinzo #7', 'Mystic Tomato'] }, { st: [{ n: 'Mirror Force', pos: 'set' }], gy }]); E.act(g, ['bp']); passMine(g, 0);
      const sc = AI.scoreMoves(g, 0, { readSets: 1 }), atk = sc.filter(s => /^atk:/.test(s.k[0])).reduce((m, s) => Math.max(m, s.v), -Infinity), end = (sc.find(s => s.k[0] === 'endbp') || {}).v; return atk - end; };
    const fresh = score([]), used = score(['Mirror Force', 'Sakuretsu Armor', 'Sakuretsu Armor']);
    ok(used > fresh, `AI23 readSets: attacking scores better once their Mirror Force and Sakuretsus are used (${Math.round(fresh)} -> ${Math.round(used)})`); }
  finally { Math.random = random; E.init(F.cards, { format: 'edison' }); } }
// AI24: my battling monster's Damage Step effect inside a line (dmgStep): Injection Fairy Lily attacks a 2000 ATK monster
{ E.init(F.cards, { format: 'edison' }); const random = Math.random; Math.random = () => 0.5;
  try { const g = dz([{ m: ['Injection Fairy Lily'] }, { m: ['Gene-Warped Warwolf'] }]); E.act(g, ['bp']); passMine(g, 0);
    const sc = AI.scoreMoves(g, 0, { dmgStep: 1 }), atk = (sc.find(s => /^atk:/.test(s.k[0])) || {}).v, end = (sc.find(s => s.k[0] === 'endbp') || {}).v;
    ok(atk > end, `AI24 dmgStep: Injection Fairy Lily attacks, counting her own boost (attack ${Math.round(atk)}, end battle ${Math.round(end)})`); }
  finally { Math.random = random; } }
}
if (RUN('goat')) { // goat
// AI25: a slip never plays a card that only hurts the computer (a player's report R-1099, 2026-12-03: Intermediate's slip used Tribute to
// the Doomed with two of its own Berserk Gorillas and nothing on the other side, so it destroyed its own). Without the check the levels
// below pick it 10 to 33 times in 200 here; with it, never.
{ const G = ctx.FORMATS.goat; E.init(G.cards, { format: 'goat' });
  const gid = n => G.cards.find(c => c.n === n).id, gk = () => ({ name: 't', main: Array(40).fill(gid('Mystic Tomato')), extra: [] });
  try { for (const lv of ['beginner', 'intermediate']) { let bad = 0, n = 0;
      for (let i = 0; i < 100; i++) {
        const g = E.newDuel({ decks: [gk(), gk()], seed: 1 + i, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ hand: ['Tribute to the Doomed', 'Nobleman of Crossout', 'Nobleman of Crossout'], m: ['Berserk Gorilla', 'Berserk Gorilla'] }, {}] });
        const t = g.prompt.opts.find(o => /^a:/.test(o.key) && /Tribute to the Doomed/.test(E.name(g.p[0].hand.find(c => c.u === o.u) || {})));
        if (!t) continue; n++; if (AI.decide(g, 0, lv)[0] === t.key) bad++; }
      ok(n > 0 && !bad, `AI25 ${lv}: no slip uses Tribute to the Doomed on its own monster (${bad} of ${n})`); } }
  finally { E.init(F.cards, { format: 'edison' }); } }
}
console.log(fails ? `${fails} failed` : `Computer guards passed on YGOPro (${ONLY === 'all' ? 'all' : ONLY === 'shared' ? 'shared' : 'shared + ' + ONLY}).`); process.exit(fails ? 1 : 0);
