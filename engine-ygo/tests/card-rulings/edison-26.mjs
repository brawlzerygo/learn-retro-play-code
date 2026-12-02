// Edison card rulings, batch 26 (play/.audit/edison-rules/batch-26.json, edisonformat.com card rulings): Dimensional Inversion to Flashbang.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-26.mjs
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
const watch = (g, p, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };
const pickAny = g => { const p = g.prompt; return p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : null; };
const inLog = (g, from, re) => g.log.slice(from).some(l => re.test(typeof l === 'string' ? l : JSON.stringify(l)));

// ---------------------------------------------------------------- Disappear
report('Disappear #1: chained to Monster Reborn, it banishes the target and Reborn does nothing', () => {
  const g = start(duel({ hand: ['Monster Reborn'], gy: ['Vorse Raider'] }, { st: [{ n: 'Disappear', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Monster Reborn')]);
  let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Disappear') && g.chain.length) { used = true; return [actKey(g, 'Disappear')]; } return pickPref(['Vorse Raider'])(g); }, idle0);
  const on = names(g, 0, 'm').includes('Vorse Raider'), ban = names(g, 0, 'ban').includes('Vorse Raider');
  return { ok: used && !on && ban, msg: `Disappear used ${used}; Vorse banished ${ban}, on field ${on} (want banished, not on field)` };
});

// ---------------------------------------------------------------- Double Summon
report('Double Summon #2: a second copy can still be activated (it just gives no more summons)', () => {
  const g = start(duel({ hand: ['Double Summon', 'Double Summon'] }, {}));
  E.act(g, [actKey(g, 'Double Summon')]); run(g, null, idle0);
  const o = offered(g, 0, 'Double Summon');
  return { ok: o, msg: `second Double Summon offered after the first resolved ${o} (want true)` };
});

// ---------------------------------------------------------------- Eagle Eye
report('Eagle Eye #1: Trap Hole can’t be activated on its Normal Summon', () => {
  const g = start(duel({ hand: ['Eagle Eye'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Eagle Eye').key]);
  const saw = watch(g, 1, 'Trap Hole', null, idle0);
  return { ok: !saw, msg: `B offered Trap Hole ${saw} (want false)` };
});
report('Eagle Eye control: Trap Hole is offered on Vorse Raider’s Normal Summon', () => {
  const g = start(duel({ hand: ['Vorse Raider'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Vorse Raider').key]);
  const saw = watch(g, 1, 'Trap Hole', null, idle0);
  return { ok: saw, msg: `B offered Trap Hole ${saw} (want true)` };
});

// ---------------------------------------------------------------- Emergency Provisions
report('Emergency Provisions #2: chained to your own Raigeki, Raigeki is sent as cost and still resolves', () => {
  const g = start(duel({ hand: ['Raigeki'], st: [{ n: 'Emergency Provisions', pos: 'set' }] }, { m: ['Vorse Raider'] }));
  E.act(g, [actKey(g, 'Raigeki')]);
  let used = false;
  run(g, g => { if (!used && g.chain.length && offered(g, 0, 'Emergency Provisions')) { used = true; return [actKey(g, 'Emergency Provisions')]; } return pickPref(['Raigeki'])(g); }, g => idle0(g) && !g.chain.length);
  const lp = g.p[0].lp, gone = !names(g, 1, 'm').includes('Vorse Raider');
  return { ok: used && lp === 9000 && gone, msg: `Provisions chained ${used}; A LP ${lp} (want 9000); Vorse destroyed ${gone} (want true)` };
});
report('Emergency Provisions #6: sending Premature Burial as cost doesn’t destroy the equipped monster', () => {
  const g = start(duel({ hand: ['Premature Burial'], gy: ['Vorse Raider'], st: [{ n: 'Emergency Provisions', pos: 'set' }] }, {}));
  E.act(g, [actKey(g, 'Premature Burial')]); run(g, pickPref(['Vorse Raider']), g => idle0(g) && !g.chain.length);
  if (!names(g, 0, 'm').includes('Vorse Raider')) return { ok: false, msg: 'setup: Burial did not summon ' + H.show(g) };
  E.act(g, [actKey(g, 'Emergency Provisions')]); run(g, pickPref(['Premature Burial']), g => idle0(g) && !g.chain.length);
  const on = names(g, 0, 'm').includes('Vorse Raider'), bg = names(g, 0, 'gy').includes('Premature Burial');
  return { ok: on && bg, msg: `Burial in GY ${bg}; Vorse still on field ${on} (want true); A LP ${g.p[0].lp}` };
});

// ---------------------------------------------------------------- Fiend's Hand Mirror
report('Fiend’s Hand Mirror #2: the opponent’s MST on their own card can be redirected to Fiend’s Hand Mirror itself', () => {
  const g = start(duel({ hand: ['Upstart Goblin'], st: [{ n: "Fiend's Hand Mirror", pos: 'set' }] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }, { n: 'Mirror Force', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Upstart Goblin')]);
  let mst = false, mir = false, opts = '';
  run(g, g => {
    const p = g.prompt;
    if (!mst && offered(g, 1, 'Mystical Space Typhoon')) { mst = true; return [actKey(g, 'Mystical Space Typhoon')]; }
    if (p.type === 'pick' && p.p === 1) return pickPref(['Mirror Force'])(g);
    if (mst && !mir && offered(g, 0, "Fiend's Hand Mirror")) { mir = true; return [actKey(g, "Fiend's Hand Mirror")]; }
    if (p.type === 'pick' && p.p === 0 && mir && !opts) { opts = p.opts.map(o => nm(g, o.u)).join(', ') || 'none'; return pickPref(["Fiend's Hand Mirror"])(g); }
    return null;
  }, g => idle0(g) && !g.chain.length);
  const mf = names(g, 1, 'st').includes('Mirror Force');
  if (!mst) return { ok: false, msg: 'setup: B never offered MST' };
  return { ok: mir && /Fiend's Hand Mirror/.test(opts) && mf, msg: `Mirror offered ${mir}; redirect choices [${opts}] (want Fiend's Hand Mirror); Mirror Force survives ${mf}` };
});

// ---------------------------------------------------------------- Drastic Drop Off
report('Drastic Drop Off #1: can’t be activated off Graceful Charity (it discarded after drawing)', () => {
  const g = start(duel({ hand: ['Graceful Charity', 'Vorse Raider', 'Vorse Raider'] }, { st: [{ n: 'Drastic Drop Off', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Graceful Charity')]);
  const saw = watch(g, 1, 'Drastic Drop Off', pickPref(['Vorse Raider']), g => idle0(g) && !g.chain.length);
  return { ok: !saw, msg: `B offered Drastic Drop Off ${saw} (want false)` };
});
report('Drastic Drop Off control: offered after Pot of Greed', () => {
  const g = start(duel({ hand: ['Pot of Greed'] }, { st: [{ n: 'Drastic Drop Off', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Pot of Greed')]);
  const saw = watch(g, 1, 'Drastic Drop Off', null, g => idle0(g) && !g.chain.length);
  return { ok: saw, msg: `B offered Drastic Drop Off ${saw} (want true)` };
});

// ---------------------------------------------------------------- Flashbang
report('Flashbang #2: activated on Don Zaloog’s direct attack, Zaloog’s effect misses the timing', () => {
  const g = duel({ m: ['Don Zaloog'] }, { hand: ['Vorse Raider', 'Vorse Raider'], st: [{ n: 'Flashbang', pos: 'set' }] });
  toBattle(g);
  const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Don Zaloog');
  if (!a) return { ok: false, msg: 'no attack ' + H.show(g) };
  E.act(g, [a.key]);
  let fb = false, zal = false, order = '';
  const seen = run(g, g => {
    const p = g.prompt;
    if (!fb && offered(g, 1, 'Flashbang')) { fb = true; return [actKey(g, 'Flashbang')]; }
    if (p.p === 0 && offered(g, 0, 'Don Zaloog')) { zal = true; order = g.chain.map(l => E.name(l.c)).join(' > ') || 'empty chain'; return p.type === 'yesno' ? ['y'] : [actKey(g, 'Don Zaloog')]; }
    if (p.p === 0 && p.type === 'choose') return [p.opts[0].key];
    return null;
  }, g => (g.prompt && g.prompt.type === 'idle') || g.turnNo > 1, 60);
  const hand = g.p[1].hand.length, gy = g.p[1].gy.length;
  const zres = names(g, 1, 'gy').some(n => n === 'Vorse Raider' || n === 'Mystic Tomato');
  if (!fb) return { ok: false, msg: 'setup: Flashbang never offered; ' + seen.slice(-3).join(' || ') };
  return { ok: !zres, msg: `B GY [${names(g, 1, 'gy')}], turn ${g.turnNo}; Flashbang used; Zaloog offered ${zal} (chain then: ${order}); Zaloog's effect resolved ${zres} (B hand ${hand}, B GY ${gy}) (want not resolved); phase ${g.phase}` };
});

// ---------------------------------------------------------------- Earthbound Immortal Wiraqocha Rasca
report('Wiraqocha Rasca #9: with the opponent’s hand empty its effect can’t be activated', () => {
  const g = start(duel({ hand: ['Earthbound Immortal Wiraqocha Rasca'], m: ['Mystic Tomato', 'Vorse Raider'], st: [{ n: 'Mirror Force', pos: 'set' }], fz: 'Umi' }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }));
  const o = opt(g, 'ns:', 'Earthbound Immortal Wiraqocha Rasca'); if (!o) return { ok: false, msg: 'no ns ' + H.show(g) };
  E.act(g, [o.key]);
  let onChain = false;
  run(g, g => { if (g.chain.some(l => E.name(l.c) === 'Earthbound Immortal Wiraqocha Rasca')) onChain = true; return pickPref(['Mystic Tomato', 'Vorse Raider'])(g); }, idle0);
  const on = names(g, 0, 'm').includes('Earthbound Immortal Wiraqocha Rasca');
  if (!on) return { ok: false, msg: 'setup: not summoned ' + H.show(g) };
  return { ok: !onChain, msg: `Wiraqocha effect went on a chain with B's hand empty ${onChain} (want false)` };
});

// ---------------------------------------------------------------- Embodiment of Apophis
report('Embodiment of Apophis #13/#5/#10: Torrential answers its Summon; Heavy Storm destroys it; Monster Reborn can’t revive it', () => {
  const g = start(duel({ hand: ['Heavy Storm', 'Monster Reborn'], st: [{ n: 'Embodiment of Apophis', pos: 'set' }] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] }));
  if (!offered(g, 0, 'Embodiment of Apophis')) return { ok: false, msg: 'Apophis not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Embodiment of Apophis')]);
  const tor = watch(g, 1, 'Torrential Tribute', null, idle0);
  const asMon = names(g, 0, 'm').includes('Embodiment of Apophis');
  E.act(g, [actKey(g, 'Heavy Storm')]); run(g, null, g => idle0(g) && !g.chain.length);
  const inGy = names(g, 0, 'gy').includes('Embodiment of Apophis');
  const rb = offered(g, 0, 'Monster Reborn');
  return { ok: tor && asMon && inGy && !rb, msg: `Torrential offered ${tor} (want true); Apophis a monster ${asMon}; Heavy Storm sent it to GY ${inGy} (want true); Reborn offered ${rb} (want false)` };
});

if (bad) process.exit(1);
