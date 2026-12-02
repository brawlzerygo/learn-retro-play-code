// Edison card rulings, batch 28 (play/.audit/edison-rules/batch-28.json, edisonformat.com card rulings): Interdimensional Warp to Maju Garzett.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-28.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle0 = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n).key;
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
// watch for player p being offered card n while driving to stop
// watch for player p being offered card n while driving to stop
const watch = (g, p, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };
const lp = (g, p) => g.p[p].lp;
const attack = (g, who) => { const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === who); if (!a) throw new Error('no attack for ' + who + ' ' + H.show(g)); E.act(g, [a.key]); };
const sawChain = (g, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (g.chain && g.chain.some(l => l && l.c && E.name(l.c) === n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };

// ---------------------------------------------------------------- Invasion of Flames
report('Invasion of Flames #1: Trap Hole can’t answer its Normal Summon', () => {
  const g = start(duel({ hand: ['Invasion of Flames'] }, { st: [{ n: 'Trap Hole', pos: 'set' }, { n: 'Solemn Judgment', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Invasion of Flames').key]);
  const th = watch(g, 1, 'Trap Hole', null, g => idle0(g) && g.chain.length === 0);
  return { ok: !th && names(g, 0, 'm').includes('Invasion of Flames'), msg: `Trap Hole offered ${th} (want false)` };
});
report('Invasion of Flames #3: Solemn Judgment can negate its Normal Summon', () => {
  const g = start(duel({ hand: ['Invasion of Flames'] }, { st: [{ n: 'Solemn Judgment', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Invasion of Flames').key]);
  let sol = false;
  run(g, g => { if (!sol && offered(g, 1, 'Solemn Judgment')) { sol = true; return [actKey(g, 'Solemn Judgment')]; } return null; }, g => idle0(g) && g.chain.length === 0);
  const gy = names(g, 0, 'gy').includes('Invasion of Flames');
  return { ok: sol && gy, msg: `Solemn offered ${sol}; Invasion of Flames negated and in the GY ${gy} (want both true)` };
});
report('Invasion of Flames control: Trap Hole answers a plain Normal Summon of Vorse Raider', () => {
  const g = start(duel({ hand: ['Vorse Raider'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Vorse Raider').key]);
  const saw = watch(g, 1, 'Trap Hole', null, g => idle0(g) && g.chain.length === 0);
  return { ok: saw, msg: `Trap Hole offered ${saw} (want true)` };
});
report('Invasion of Flames #2: Trap Hole’s window is gone, but B can still activate a Trap later in the turn (Threatening Roar at Battle Phase)', () => {
  const g = start(duel({ hand: ['Invasion of Flames'] }, { st: [{ n: 'Threatening Roar', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Invasion of Flames').key]); run(g, null, g => idle0(g) && g.chain.length === 0);
  H.pick(g, /Battle/, 0);
  const saw = watch(g, 1, 'Threatening Roar', null, g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0, 20);
  return { ok: saw, msg: `Threatening Roar offered later in the turn ${saw} (want true)` };
});

// ---------------------------------------------------------------- Kishido Spirit
report('Kishido Spirit #1: Defense Position monster with ATK equal to the attacker’s is not destroyed (DEF lower)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Vorse Raider', pos: 'def' }], st: [{ n: 'Kishido Spirit', pos: 'up' }] });
  toBattle(g); attack(g, 'Vorse Raider'); run(g, pickPref(['Vorse Raider']), idle0, 40);
  const alive = names(g, 1, 'm').includes('Vorse Raider');
  return { ok: alive, msg: `B's Defense Vorse Raider (1900/1200) survives an attack by a 1900 ATK monster ${alive} (want true)` };
});

// ---------------------------------------------------------------- Light of Intervention
report('Light of Intervention #5: Book of Moon can’t be activated while it is face-up (control without it)', () => {
  const g1 = start(duel({ hand: ['Book of Moon'], m: ['Vorse Raider'] }, { m: ['Giant Rat'] }));
  const ctl = offered(g1, 0, 'Book of Moon');
  const g2 = start(duel({ hand: ['Book of Moon'], m: ['Vorse Raider'], st: [{ n: 'Light of Intervention', pos: 'up' }] }, { m: ['Giant Rat'] }));
  const w = offered(g2, 0, 'Book of Moon');
  return { ok: ctl && !w, msg: `Book of Moon offered without Light ${ctl} (want true), with Light ${w} (want false)` };
});
report('Light of Intervention #3: a monster can be Normal Summoned in face-up Defense Position, no monster Set', () => {
  const g = start(duel({ hand: ['Vorse Raider'], st: [{ n: 'Light of Intervention', pos: 'up' }] }, {}));
  const setO = opt(g, 'set:', 'Vorse Raider');
  const ns = g.prompt.opts.filter(o => nm(g, o.u) === 'Vorse Raider' && !/^a:/.test(o.key)).map(o => o.key + '=' + o.label);
  const defNs = g.prompt.opts.find(o => nm(g, o.u) === 'Vorse Raider' && /def/i.test(o.key + o.label) && !/^set:/.test(o.key));
  let pos = '';
  if (defNs) { E.act(g, [defNs.key]); run(g, null, idle0); const c = g.p[0].m.find(c => c && E.name(c) === 'Vorse Raider'); pos = c && c.pos; }
  else { const o = opt(g, 'ns:', 'Vorse Raider'); if (o) { E.act(g, [o.key]); const P = g.prompt; if (P && P.p === 0 && P.type !== 'idle') { const d = P.opts.find(o => /def/i.test(o.key + o.label)); ns.push('then ' + H.show(g).slice(0, 160)); if (d) { E.act(g, [d.key]); run(g, null, idle0); const c = g.p[0].m.find(c => c && E.name(c) === 'Vorse Raider'); pos = c && c.pos; } } } }
  return { ok: !setO && /def/.test(String(pos)), msg: `Set offered ${!!setO} (want false); summoned position ${pos || 'none'} (want face-up def); options ${ns.join(' ; ')}` };
});

// ---------------------------------------------------------------- Lightning Punisher
report('Lightning Punisher: a 3-link chain of different cards makes it destroy a card the opponent controls', () => {
  const g = start(duel({ hand: ['Upstart Goblin', 'Mystical Space Typhoon'], m: ['Vorse Raider'] }, { m: ['Lightning Punisher'], st: [{ n: 'Threatening Roar', pos: 'set' }, { n: 'Waboku', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Upstart Goblin')]);
  let roar = false, mst = false;
  const pun = sawChain(g, 'Lightning Punisher', g => {
    if (!roar && offered(g, 1, 'Threatening Roar')) { roar = true; return [actKey(g, 'Threatening Roar')]; }
    if (roar && !mst && g.prompt.p === 0 && g.prompt.type === 'respond' && offered(g, 0, 'Mystical Space Typhoon')) { mst = true; return [actKey(g, 'Mystical Space Typhoon')]; }
    return pickPref(['Waboku', 'Vorse Raider'])(g);
  }, g => idle0(g) && g.chain.length === 0, 80);
  const gone = !names(g, 0, 'm').includes('Vorse Raider');
  return { ok: roar && mst && pun && gone, msg: `chain built (Roar ${roar}, MST ${mst}); Punisher activated ${pun}; Vorse Raider destroyed ${gone} (want all true)` };
});

// ---------------------------------------------------------------- Lekunga
report('Lekunga #1: can’t be activated with no free Monster Zone (5 monsters), control with 4', () => {
  const g1 = start(duel({ m: ['Lekunga', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'], gy: ['Mother Grizzly', 'Mermaid Knight'] }, {}));
  const ctl = offered(g1, 0, 'Lekunga');
  const g2 = start(duel({ m: ['Lekunga', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'], gy: ['Mother Grizzly', 'Mermaid Knight'] }, {}));
  const full = offered(g2, 0, 'Lekunga');
  return { ok: ctl && !full, msg: `offered with a free zone ${ctl} (want true); with all 5 zones full ${full} (want false)` };
});

// ---------------------------------------------------------------- Kazejin
report('Kazejin #2: Set Kazejin that is attacked can use its effect (face-up in the Damage Step)', () => {
  const g = duel({ m: ['Gene-Warped Warwolf'] }, { m: [{ n: 'Kazejin', pos: 'set' }] });
  toBattle(g); attack(g, 'Gene-Warped Warwolf');
  const saw = watch(g, 1, 'Kazejin', null, idle0, 40);
  return { ok: saw, msg: `Kazejin offered after being flipped by the attack ${saw} (want true)` };
});

// ---------------------------------------------------------------- Keldo
const keldo = gy => { const g = duel({ m: ['Vorse Raider'], gy }, { m: ['Keldo'] }); toBattle(g); attack(g, 'Vorse Raider'); run(g, null, idle0, 40); const s = g.log.some(l => /activated Keldo/.test(l)); return { g, s, log: g.log.filter(l => /Keldo/.test(l)).join(' / ').slice(0, 200) }; };
report('Keldo #1: with only 1 card in the opponent’s GY, its effect does not activate', () => {
  const r = keldo(['Sangan']);
  return { ok: !r.s, msg: `Keldo's effect activated ${r.s} (want false); log: ${r.log}` };
});
report('Keldo control: with 2 cards in the opponent’s GY, they are shuffled into the Deck', () => {
  const r = keldo(['Sangan', 'Giant Rat']);
  return { ok: r.s && r.g.p[0].gy.length === 0, msg: `Keldo activated ${r.s}; A GY now ${names(r.g, 0, 'gy')} (want empty)` };
});

// ---------------------------------------------------------------- Level Limit - Area A
report('Level Limit - Area A #1: a Set Level 3 monster attacked is flipped, then switched to Attack before damage', () => {
  const g = duel({ m: ['Vorse Raider'], st: [{ n: 'Level Limit - Area A', pos: 'up' }] }, { m: [{ n: 'Sangan', pos: 'set' }] });
  toBattle(g); attack(g, 'Vorse Raider'); run(g, null, idle0, 40);
  return { ok: lp(g, 1) === 7100, msg: `B LP ${lp(g, 1)} (want 7100: Sangan battled in Attack Position, 1900-1000)` };
});

// ---------------------------------------------------------------- Magical Thorn
report('Magical Thorn #7: Graceful Charity discarding 2 deals 1000', () => {
  const g = start(duel({ hand: ['Graceful Charity', 'Sangan', 'Giant Rat'] }, { st: [{ n: 'Magical Thorn', pos: 'up' }] }));
  E.act(g, [actKey(g, 'Graceful Charity')]); run(g, null, idle0);
  return { ok: lp(g, 0) === 7000, msg: `A LP ${lp(g, 0)} (want 7000)` };
});
report('Magical Thorn #6: chained to Card Destruction, it still punishes the discards', () => {
  const g = start(duel({ hand: ['Card Destruction', 'Sangan', 'Giant Rat'] }, { hand: ['Mother Grizzly'], st: [{ n: 'Magical Thorn', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Card Destruction')]);
  let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Magical Thorn')) { used = true; return [actKey(g, 'Magical Thorn')]; } return null; }, g => idle0(g) && g.chain.length === 0);
  return { ok: used && lp(g, 0) === 7000 && lp(g, 1) === 8000, msg: `Thorn chained ${used}; A LP ${lp(g, 0)} (want 7000), B LP ${lp(g, 1)} (want 8000)` };
});

if (bad) process.exit(1);
