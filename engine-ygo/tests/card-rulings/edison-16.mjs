// Edison card rulings, batch 16 (play/.audit/edison-rules/batch-16.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-16.mjs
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
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => H.passUntil(g, P => P.type === 'idle' && P.p === p);
const toBattle = g => { toIdle(g); H.pick(g, /Battle/, 0); toIdle(g); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
// pick the option(s) naming card n at a pick prompt
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));

const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };

// watch: run to stop, recording which of player p's cards in names were offered (and whether a chain was open); passes / declines them unless take says otherwise
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { const t = take[n]; delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u)) : [];
// pick prompt for player p: choose the named card if offered
const pickFor = (p, ...ns) => g => { if (g.prompt.type !== 'pick' || g.prompt.p !== p) return null; const ks = ns.map(n => g.prompt.opts.find(o => H.name(g, o.u) === n)).filter(Boolean).map(o => o.key); return ks.length ? ks.slice(0, Math.max(g.prompt.max || 1, 1)) : null; };
const policy = (...fs) => g => { for (const f of fs) { const r = f(g); if (r) return r; } return null; };
// activate card n for player p once, when first offered
const once = (p, n, when = () => true) => { let done = false; const f = g => { if (!done && g.prompt.p === p && offered(g, p, n) && when(g)) { done = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } return null; }; f.done = () => done; return f; };

// ---- Chaos Emperor Dragon - Envoy of the End ----
report('Chaos Emperor Dragon: damage counts every card both players send, itself included (300 each)', () => {
  const g = duel({ m: ['Chaos Emperor Dragon - Envoy of the End'], hand: ['Mystic Tomato', 'Sangan'], st: ['Mystical Space Typhoon'] }, { m: ['Vorse Raider'], hand: ['Giant Rat'], st: ['Barrel Behind the Door'] });
  toIdle(g); if (!offered(g, 0, 'Chaos Emperor Dragon - Envoy of the End')) return { ok: false, msg: 'effect not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Chaos Emperor Dragon - Envoy of the End')]); let barrel = false;
  run(g, g => { if (offered(g, 1, 'Barrel Behind the Door')) { barrel = true; return ['pass']; } return null; }, idleOf(0));
  const sent = zone(g, 0, 'gy').length + zone(g, 1, 'gy').length;
  return { ok: g.p[1].lp === 8000 - 300 * 7 && barrel, msg: `cards sent ${sent}; B LP ${g.p[1].lp} (want ${8000 - 2100}: 7 cards x 300); Barrel Behind the Door offered in response: ${barrel} (want true)` };
});
report('Chaos Emperor Dragon: can still be used after activating another card this turn', () => {
  const g = duel({ m: ['Chaos Emperor Dragon - Envoy of the End'], hand: ['Mystical Space Typhoon', 'Sangan'] }, { m: ['Vorse Raider'], st: ['Magic Jammer'] });
  toIdle(g); const before = offered(g, 0, 'Chaos Emperor Dragon - Envoy of the End');
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, policy(pickFor(0, 'Magic Jammer')), idleOf(0));
  const after = offered(g, 0, 'Chaos Emperor Dragon - Envoy of the End');
  return { ok: before && after, msg: `offered before MST: ${before} (control); after MST resolved: ${after} (want true; today's errata forbids it)` };
});

// ---- Chain Destruction ----
report('Chain Destruction: still destroys the copies if the Summoned monster leaves the field in response', () => {
  const g = duel({ hand: ['Sangan'], st: ['Compulsory Evacuation Device'], deckTop: ['Sangan', 'Sangan', ...filler] }, { st: ['Chain Destruction'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Sangan')]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  const cd = once(1, 'Chain Destruction'), ced = once(0, 'Compulsory Evacuation Device', g => g.chain.length > 0);
  run(g, policy(cd, ced, pickFor(1, 'Sangan'), pickFor(0, 'Sangan')), g => idleOf(0)(g) && cd.done());
  const left = g.p[0].deck.filter(c => c && E.name(c) === 'Sangan').length + g.p[0].hand.filter(c => c && E.name(c) === 'Sangan').length;
  return { ok: cd.done() && ced.done() && left === 0, msg: `Chain Destruction used: ${cd.done()}; Compulsory chained: ${ced.done()}; Sangans left in A's hand+Deck: ${left} (want 0); A GY [${zone(g, 0, 'gy')}]` };
});

// ---- Big Shield Gardna ----
report('Big Shield Gardna: face-down, negates a Spell that targets only it (control)', () => {
  const g = duel({ hand: ['Tribute to the Doomed', 'Mystic Tomato'] }, { m: [{ n: 'Big Shield Gardna', pos: 'set' }] });
  toIdle(g); E.act(g, [actKey(g, 'Tribute to the Doomed')]);
  run(g, policy(pickFor(0, 'Mystic Tomato'), pickFor(0, 'Big Shield Gardna'), g => (g.prompt.p === 1 && offered(g, 1, 'Big Shield Gardna')) ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Big Shield Gardna')]) : null), idleOf(0));
  return { ok: zone(g, 1, 'm').includes('Big Shield Gardna'), msg: `B monsters [${zone(g, 1, 'm')}] (want Big Shield Gardna still there)` };
});
report('Big Shield Gardna: chain Book of Moon to a Spell targeting it, then it negates the Spell', () => {
  const g = duel({ hand: ['Tribute to the Doomed', 'Mystic Tomato'] }, { m: [{ n: 'Big Shield Gardna', pos: 'def' }], st: ['Book of Moon'] });
  toIdle(g); E.act(g, [actKey(g, 'Tribute to the Doomed')]);
  const bom = once(1, 'Book of Moon', g => g.chain.length > 0);
  run(g, policy(pickFor(0, 'Mystic Tomato'), pickFor(0, 'Big Shield Gardna'), bom, pickFor(1, 'Big Shield Gardna'), g => (g.prompt.p === 1 && offered(g, 1, 'Big Shield Gardna')) ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Big Shield Gardna')]) : null), idleOf(0));
  const c = g.p[1].m.find(c => c && E.name(c) === 'Big Shield Gardna');
  return { ok: bom.done() && !!c, msg: `Book of Moon chained: ${bom.done()}; Big Shield Gardna on the field: ${!!c} (want true, Tribute to the Doomed negated); B GY [${zone(g, 1, 'gy')}]` };
});

// ---- Burst Stream of Destruction ----
const burst = st => { const g = duel({ m: ['Blue-Eyes White Dragon'], hand: ['Burst Stream of Destruction'] }, { m: ['Vorse Raider'], hand: ['Sangan'], st: [st] });
  toIdle(g); E.act(g, [actKey(g, 'Burst Stream of Destruction')]); const t = once(1, st, g => g.chain.length > 0);
  run(g, policy(t, pickFor(1, 'Sangan')), idleOf(0)); const used = t.done(), vorse = zone(g, 1, 'm').includes('Vorse Raider');
  H.pick(g, /Battle/, 0); toIdle(g); const atk = g.prompt.opts.some(o => /^atk:/.test(o.key) && H.name(g, o.u) === 'Blue-Eyes White Dragon');
  return { used, vorse, atk }; };
report('Burst Stream of Destruction: negated by Magic Jammer, Blue-Eyes White Dragon can attack', () => {
  const r = burst('Magic Jammer');
  return { ok: r.used && r.vorse && r.atk, msg: `Jammer used: ${r.used}; Vorse survived: ${r.vorse}; Blue-Eyes attack offered: ${r.atk} (want true)` };
});
report('Burst Stream of Destruction: effect negated by Imperial Order, Blue-Eyes White Dragon can attack', () => {
  const r = burst('Imperial Order');
  return { ok: r.used && r.vorse && r.atk, msg: `Imperial Order chained: ${r.used}; Vorse survived: ${r.vorse}; Blue-Eyes attack offered: ${r.atk} (want true)` };
});

// ---- Black Pendant ----
report('Black Pendant: no damage when its activation is negated by Magic Jammer; 500 when destroyed on the field (control)', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Black Pendant'] }, { st: ['Magic Jammer'], hand: ['Sangan'] });
  toIdle(g); E.act(g, [actKey(g, 'Black Pendant')]); const j = once(1, 'Magic Jammer', g => g.chain.length > 0);
  run(g, policy(j, pickFor(0, 'Vorse Raider'), pickFor(1, 'Sangan')), idleOf(0));
  const g2 = duel({ m: ['Vorse Raider'], st: [{ n: 'Black Pendant', pos: 'set' }], hand: ['Mystical Space Typhoon'] }, {});
  toIdle(g2); E.act(g2, [actKey(g2, 'Mystical Space Typhoon')]); run(g2, policy(pickFor(0, 'Black Pendant')), idleOf(0));
  return { ok: j.done() && g.p[1].lp === 8000 && g2.p[1].lp === 7500, msg: `Jammer used: ${j.done()}; B LP after negated Pendant ${g.p[1].lp} (want 8000); Set Pendant destroyed by MST: B LP ${g2.p[1].lp} (want 7500)` };
});

// ---- Catoblepas and the Witch of Fate + The Shallow Grave ----
report('Catoblepas and the Witch of Fate: destroys the monster the opponent Special Summons with your The Shallow Grave', () => {
  const g = duel({ m: ['Catoblepas and the Witch of Fate'], hand: ['The Shallow Grave'], gy: ['Cyber Eltanin', 'Sangan'] }, { gy: ['Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'The Shallow Grave')]); const cat = once(0, 'Catoblepas and the Witch of Fate');
  run(g, policy(pickFor(0, 'Sangan'), pickFor(1, 'Vorse Raider'), cat, pickFor(0, 'Cyber Eltanin')), idleOf(0));
  return { ok: cat.done() && !zone(g, 1, 'm').includes('Vorse Raider'), msg: `Catoblepas offered: ${cat.done()} (want true); B monsters [${zone(g, 1, 'm')}] (want no Vorse Raider)` };
});

// ---- Changing Destiny vs Total Defense Shogun attacking in Defense Position ----
report('Changing Destiny: can be activated when Total Defense Shogun attacks in Defense Position', () => {
  const mk = (m) => { const g = duel({ m: ['Mystic Tomato'], st: ['Changing Destiny'] }, { m: [m] }, 1); toBattle1(g); return g; };
  const toBattle1 = g => { toIdle(g, 1); H.pick(g, /Battle/, 1); toIdle(g, 1); };
  const att = (m, n) => { const g = mk(m); const o = g.prompt.opts.find(o => /^atk:/.test(o.key) && H.name(g, o.u) === n); if (!o) return 'no attack'; E.act(g, [o.key]); if (g.prompt.type === 'pick' && g.prompt.p === 1) { const x = g.prompt.opts.find(o => H.name(g, o.u) === 'Mystic Tomato'); if (x) E.act(g, [x.key]); }
    let saw = false; run(g, g => { if (offered(g, 0, 'Changing Destiny')) { saw = true; return ['pass']; } return null; }, g => saw || g.phase !== 'battle' || idleOf(1)(g)); return saw; };
  const shogun = att({ n: 'Total Defense Shogun', pos: 'def' }, 'Total Defense Shogun'), vorse = att('Vorse Raider', 'Vorse Raider');
  return { ok: shogun === true && vorse === true, msg: `offered vs Shogun in Defense: ${shogun} (want true); vs Vorse Raider in Attack: ${vorse} (control)` };
});

// ---- Black Luster Soldier - Envoy of the Beginning ----
report('BLS - Envoy of the Beginning: can banish itself', () => {
  const g = duel({ m: ['Black Luster Soldier - Envoy of the Beginning'] }, { m: ['Vorse Raider'] }); toIdle(g);
  E.act(g, [actKey(g, 'Black Luster Soldier - Envoy of the Beginning')]); const p = pickOpts(g);
  return { ok: p.includes('Black Luster Soldier - Envoy of the Beginning'), msg: `targets offered: [${p}] (want BLS itself included)` };
});
report('BLS - Envoy of the Beginning: flipped face-down then face-up, its banish effect can be used again', () => {
  const g = duel({ m: ['Black Luster Soldier - Envoy of the Beginning'], hand: ['Book of Moon', 'Book of Taiyou'] }, { m: ['Vorse Raider', 'Gene-Warped Warwolf'] }); toIdle(g);
  E.act(g, [actKey(g, 'Black Luster Soldier - Envoy of the Beginning')]); run(g, policy(pickFor(0, 'Vorse Raider')), idleOf(0));
  const again0 = offered(g, 0, 'Black Luster Soldier - Envoy of the Beginning');
  E.act(g, [actKey(g, 'Book of Moon')]); run(g, policy(pickFor(0, 'Black Luster Soldier - Envoy of the Beginning')), idleOf(0));
  E.act(g, [actKey(g, 'Book of Taiyou')]); run(g, policy(pickFor(0, 'Black Luster Soldier - Envoy of the Beginning')), idleOf(0));
  const c = g.p[0].m.find(c => c && E.name(c) === 'Black Luster Soldier - Envoy of the Beginning');
  const again = offered(g, 0, 'Black Luster Soldier - Envoy of the Beginning');
  return { ok: !again0 && again, msg: `offered again right after use: ${again0} (want false); after Book of Moon + Book of Taiyou: ${again} (want true); BLS face-up: ${c && c.pos}` };
});
report('BLS - Envoy of the Beginning: destroys the only monster, second attack can go direct', () => {
  const g = duel({ m: ['Black Luster Soldier - Envoy of the Beginning'] }, { m: ['Vorse Raider'] }); toBattle(g);
  declare(g, 'Black Luster Soldier - Envoy of the Beginning', 'Vorse Raider'); const t = once(0, 'Black Luster Soldier - Envoy of the Beginning');
  run(g, policy(t), g => idleOf(0)(g) && g.phase === 'battle' || g.phase !== 'battle');
  const d = g.prompt && g.prompt.opts.find(o => /^atk:/.test(o.key) && H.name(g, o.u) === 'Black Luster Soldier - Envoy of the Beginning');
  if (d) { E.act(g, [d.key]); run(g, () => null, g => idleOf(0)(g) && g.phase !== 'battle' || g.p[1].lp <= 3900); }
  return { ok: t.done() && g.p[1].lp === 3900, msg: `second attack trigger used: ${t.done()}; attack offered after: ${!!d}; B LP ${g.p[1].lp} (want 3900)` };
});

// ---- Cup of Ace ----
report('Cup of Ace: can\'t be activated while a player has 1 card in the Deck', () => {
  const mk = (a, b) => { const g = duel({ hand: ['Cup of Ace'], deckTop: a }, { deckTop: b }); toIdle(g); return offered(g, 0, 'Cup of Ace'); };
  const mine = mk(['Sangan'], filler), theirs = mk(filler, ['Sangan']), both = mk(filler, filler);
  return { ok: !mine && !theirs && both, msg: `offered with 1 card in A's Deck: ${mine} (want false); 1 in B's: ${theirs} (want false); 10 each: ${both} (control)` };
});

// ---- Conscription ----
report('Conscription: with your Monster Zones full, a summonable monster is destroyed and sent to the GY', () => {
  const g = duel({ st: ['Conscription'], m: ['Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'] }, { deckTop: ['Vorse Raider', ...filler] });
  toIdle(g); if (!offered(g, 0, 'Conscription')) return { ok: false, msg: 'not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Conscription')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Vorse Raider'), msg: `B GY [${zone(g, 1, 'gy')}], B hand [${zone(g, 1, 'hand')}], B Deck top ${E.name(g.p[1].deck[g.p[1].deck.length - 1])}/${E.name(g.p[1].deck[0])} (want Vorse Raider in B's GY)` };
});
report('Conscription: can\'t be activated after Scapegoat this turn', () => {
  const g = duel({ hand: ['Scapegoat'], st: ['Conscription'] }, {}); toIdle(g); const pre = offered(g, 0, 'Conscription');
  E.act(g, [actKey(g, 'Scapegoat')]); run(g, () => null, idleOf(0)); const post = offered(g, 0, 'Conscription');
  return { ok: pre && !post, msg: `offered before Scapegoat: ${pre} (control); after: ${post} (want false)` };
});

// ---- Bountiful Artemis ----
report('Bountiful Artemis: Seven Tools negating Magic Jammer draws 1 (Seven Tools), not 2', () => {
  const g = duel({ m: ['Bountiful Artemis'], st: ['Seven Tools of the Bandit'], hand: ['Mystical Space Typhoon'] }, { st: ['Magic Jammer'], hand: ['Sangan'] });
  toIdle(g); const h0 = g.p[0].hand.length; E.act(g, [actKey(g, 'Mystical Space Typhoon')]);
  const j = once(1, 'Magic Jammer', g => g.chain.length > 0), s = once(0, 'Seven Tools of the Bandit', g => g.chain.length > 1);
  run(g, policy(pickFor(0, 'Magic Jammer'), j, pickFor(1, 'Sangan'), s), idleOf(0));
  const drew = g.p[0].hand.length - (h0 - 1);
  return { ok: j.done() && s.done() && drew === 1, msg: `Jammer ${j.done()}, Seven Tools ${s.done()}; A drew ${drew} (want 1)` };
});

// ---- Coffin Seller ----
report('Coffin Seller: several monsters sent at once is 300 damage once', () => {
  const g = duel({ st: [{ n: 'Coffin Seller', pos: 'up' }], hand: ['Dark Hole'] }, { m: ['Vorse Raider', 'Sangan', 'Giant Rat'] });
  toIdle(g); E.act(g, [actKey(g, 'Dark Hole')]); run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 7700, msg: `B LP ${g.p[1].lp} (want 7700)` };
});

// ---- Card of Sanctity ----
report('Card of Sanctity: needs at least 1 other card in hand or field', () => {
  const a = duel({ hand: ['Card of Sanctity'] }, {}); toIdle(a); const alone = offered(a, 0, 'Card of Sanctity');
  const b = duel({ hand: ['Card of Sanctity', 'Sangan'] }, {}); toIdle(b); const two = offered(b, 0, 'Card of Sanctity');
  return { ok: !alone && two, msg: `offered alone: ${alone} (want false); with another card: ${two} (control)` };
});

console.log(`${good} pass, ${bad} fail`);
if (bad) process.exit(1);
