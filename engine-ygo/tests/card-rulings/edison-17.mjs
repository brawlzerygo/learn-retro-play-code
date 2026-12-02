// Edison card rulings, batch 17 (play/.audit/edison-rules/batch-17.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-17.md.
//   node play/engine-ygo/tests/card-rulings/edison-17.mjs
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

const posOf = (g, p, n) => { const c = H.find(g, p, 'm', n); return c ? JSON.stringify({ pos: c.pos, fu: c.fu, faceup: c.faceup, up: c.up }) : 'gone'; };
const atkOf = (g, p, n) => { const c = H.find(g, p, 'm', n); return c ? (E.atk ? E.atk(g, c) : c.atk) : null; };

// ---- Darkness Approaches: Set but keep the Battle Position ----
report('Darkness Approaches: an Attack Position target stays in Attack Position (face-down), so an equal-ATK attack destroys both', () => {
  // the engine layer shows any face-down monster as 'set', so read the position from battle: face-down Attack Position flips to 1900 ATK and trades; face-down Defense uses its 1200 DEF
  const g = duel({ hand: ['Darkness Approaches', 'Mystic Tomato', 'Sangan'], m: ['Vorse Raider'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] }); toIdle(g);
  if (!offered(g, 0, 'Darkness Approaches')) return { ok: false, msg: 'not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Darkness Approaches')]);
  run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => o.u === g.p[1].m.find(Boolean).u); if (o) return [o.key]; } return null; }, idleOf(0));
  toBattle(g); declare(g, 'Vorse Raider', null);
  run(g, () => null, g => idleOf(0)(g) && g.phase === 'battle' && !g.inDmg);
  const mine = zone(g, 0, 'm').includes('Vorse Raider'), theirs = zone(g, 1, 'm').includes('Vorse Raider');
  return { ok: !mine && !theirs, msg: `A's Vorse Raider survived: ${mine}, B's: ${theirs} (want both destroyed, as a face-down Attack Position 1900 is flipped face-up in Attack Position) :: ${g.log.slice(-5).join(' / ').slice(0, 220)}` };
});

// ---- Darkblaze Dragon + Shrink ----
report('Darkblaze Dragon: Shrink after its doubling makes its ATK 600', () => {
  const g = duel({ hand: ['Premature Burial', 'Shrink'], gy: ['Darkblaze Dragon'] }, {}); toIdle(g);
  E.act(g, [actKey(g, 'Premature Burial')]); run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Darkblaze Dragon'); if (o) return [o.key]; } return null; }, idleOf(0));
  const before = atkOf(g, 0, 'Darkblaze Dragon');
  E.act(g, [actKey(g, 'Shrink')]); run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Darkblaze Dragon'); if (o) return [o.key]; } return null; }, idleOf(0));
  const after = atkOf(g, 0, 'Darkblaze Dragon');
  return { ok: before === 2400 && after === 600, msg: `ATK after revival ${before} (want 2400), after Shrink ${after} (want 600)` };
});

// ---- Demise: Book of Moon chained, Demise isn't destroyed by its own effect ----
report('Demise, King of Armageddon: flipped face-down by Book of Moon in a chain, it still isn\'t destroyed', () => {
  const g = duel({ m: ['Demise, King of Armageddon'] }, { m: ['Sangan'], st: ['Book of Moon', 'Mystical Space Typhoon'] }); toIdle(g);
  if (!offered(g, 0, 'Demise, King of Armageddon')) return { ok: false, msg: 'Demise effect not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Demise, King of Armageddon')]); let bom = false;
  run(g, g => { if (!bom && offered(g, 1, 'Book of Moon')) { bom = true; return [actKey(g, 'Book of Moon')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Demise, King of Armageddon'); if (o) return [o.key]; } return null; }, idleOf(0));
  const on = zone(g, 0, 'm').includes('Demise, King of Armageddon');
  return { ok: bom && on && g.p[0].lp === 6000 && !zone(g, 1, 'm').length, msg: `Book of Moon chained: ${bom}; Demise still on the field: ${on} (want true); A LP ${g.p[0].lp}; B monsters [${zone(g, 1, 'm')}]` };
});

// ---- Dark-Eyes Illusionist: attacked face-down and destroyed, no effect ----
report('Dark-Eyes Illusionist: attacked face-down and destroyed, its effect doesn\'t activate', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Dark-Eyes Illusionist', pos: 'set' }] });
  toBattle(g); declare(g, 'Vorse Raider', null); let picked = false;
  const seen = run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 1) picked = true; return null; }, g => g.phase !== 'battle' || idleOf(0)(g) && !zone(g, 1, 'm').length);
  const logd = g.log.some(l => /Dark-Eyes/.test(l) && /activat|effect|target/i.test(l));
  return { ok: !picked && !logd, msg: `B asked to pick a target: ${picked}; log mentions its effect: ${logd} (want both false) :: ${g.log.filter(l => /Dark-Eyes/.test(l)).join(' / ').slice(0, 250)}` };
});

// ---- Elemental HERO Wildedge: no direct attack after attacking monsters ----
report('Elemental HERO Wildedge: can\'t attack directly after attacking a monster', () => {
  const g = duel({ m: ['Elemental HERO Wildedge'] }, { m: [{ n: 'Sangan', pos: 'atk' }] });
  toBattle(g); declare(g, 'Elemental HERO Wildedge', 'Sangan');
  run(g, () => null, g => idleOf(0)(g) && g.phase === 'battle' && !zone(g, 1, 'm').includes('Sangan'));
  const direct = g.prompt.opts.filter(o => /^atk:/.test(o.key)).map(o => o.label);
  return { ok: !direct.length, msg: `attacks still offered after Sangan is destroyed: [${direct}] (want none); B LP ${g.p[1].lp}` };
});

// ---- Des Wombat: Ring of Destruction on your only Wombat still hurts you ----
const ringAt = (g, target) => { toIdle(g); H.pick(g, /Battle/, 0); let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Ring of Destruction')) { used = true; return [actKey(g, 'Ring of Destruction')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1) { const o = g.prompt.opts.find(o => H.name(g, o.u) === target); if (o) return [o.key]; } return null; }, g => used && idleOf(0)(g)); return used; };
report('Des Wombat: destroyed by Ring of Destruction, its controller still takes the damage', () => {
  const g = duel({ m: ['Des Wombat'] }, { st: ['Ring of Destruction'], m: ['Sangan'] }); const used = ringAt(g, 'Des Wombat');
  return { ok: used && g.p[0].lp === 6400 && g.p[1].lp === 6400, msg: `Ring used: ${used}; LP A ${g.p[0].lp}, B ${g.p[1].lp} (want 6400 / 6400)` };
});
report('Des Wombat: protects you from your own effect damage (your Ring of Destruction)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Des Wombat'], st: ['Ring of Destruction'] }); const used = ringAt(g, 'Vorse Raider');
  return { ok: used && g.p[1].lp === 8000 && g.p[0].lp === 6100, msg: `Ring used: ${used}; LP A ${g.p[0].lp} (want 6100), B with Wombat ${g.p[1].lp} (want 8000)` };
});

// ---- Defense Draw: needs battle damage ----
report('Defense Draw: not activatable when the attack deals no battle damage to you', () => {
  const t = pos => { const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Sangan', pos }], st: ['Defense Draw'] }); toBattle(g); declare(g, 'Vorse Raider', 'Sangan');
    return !!watch(g, 1, ['Defense Draw'], g => g.phase !== 'battle' || idleOf(0)(g))['Defense Draw']; };
  const def = t('def'), atk = t('atk');
  return { ok: !def && atk, msg: `offered vs a Defense Position Sangan (no damage): ${def} (want false); vs Attack Position (damage): ${atk} (control)` };
});

// ---- Delta Crow - Anti Reverse: from the hand only with exactly 3 Blackwings ----
report('Delta Crow - Anti Reverse: activatable from the hand with exactly 3 Blackwings, not 4', () => {
  const t = m => { const g = duel({ hand: ['Delta Crow - Anti Reverse'], m }, { st: ['Mystical Space Typhoon'] }); toIdle(g); return offered(g, 0, 'Delta Crow - Anti Reverse'); };
  const three = t(['Blackwing - Bora the Spear', 'Blackwing - Gale the Whirlwind', 'Blackwing - Sirocco the Dawn']);
  const four = t(['Blackwing - Bora the Spear', 'Blackwing - Gale the Whirlwind', 'Blackwing - Sirocco the Dawn', 'Blackwing - Blizzard the Far North']);
  return { ok: three && !four, msg: `with 3: ${three} (want true); with 4: ${four} (want false)` };
});

// ---- Dragged Down into the Grave: both players need a card in hand ----
report('Dragged Down into the Grave: not activatable when either hand has no other card', () => {
  const t = (mine, theirs) => { const g = duel({ hand: ['Dragged Down into the Grave', ...mine] }, { hand: theirs }); toIdle(g); return offered(g, 0, 'Dragged Down into the Grave'); };
  const a = t([], ['Sangan']), b = t(['Sangan'], []), c = t(['Sangan'], ['Sangan']);
  return { ok: !a && !b && c, msg: `only it in your hand: ${a}; opponent's hand empty: ${b} (want both false); both have a card: ${c} (control)` };
});

// ---- Destiny HERO - Doom Lord: not after attacking ----
report('Destiny HERO - Doom Lord: can\'t be used in Main Phase 2 after you attacked', () => {
  const g = duel({ m: ['Destiny HERO - Doom Lord', 'Vorse Raider'] }, { m: [{ n: 'Sangan', pos: 'atk' }, 'Mystic Tomato'] }); toIdle(g);
  const mp1 = offered(g, 0, 'Destiny HERO - Doom Lord');
  toBattle(g); declare(g, 'Vorse Raider', 'Sangan'); run(g, () => null, g => idleOf(0)(g) && g.phase === 'battle' && !zone(g, 1, 'm').includes('Sangan'));
  run(g, g => g.prompt.type === 'idle' && g.prompt.p === 0 ? [g.prompt.opts.find(o => o.key === 'endbp' || /End Battle|Main Phase 2/i.test(o.label)).key] : null, g => idleOf(0)(g) && g.phase !== 'battle');
  const mp2 = offered(g, 0, 'Destiny HERO - Doom Lord');
  return { ok: mp1 && !mp2, msg: `offered in MP1: ${mp1} (control); in MP2 after an attack: ${mp2} (want false); phase ${g.phase}` };
});

// ---- Des Kangaroo vs Hyper Hammerhead ----
report('Des Kangaroo vs Hyper Hammerhead: Hammerhead is destroyed and Kangaroo still returns to the hand', () => {
  const g = duel({ m: ['Hyper Hammerhead'] }, { m: [{ n: 'Des Kangaroo', pos: 'def' }] });
  toBattle(g); declare(g, 'Hyper Hammerhead', 'Des Kangaroo');
  run(g, () => null, g => idleOf(0)(g) && g.phase === 'battle' && !g.inDmg);
  const hh = zone(g, 0, 'gy').includes('Hyper Hammerhead'), dk = zone(g, 1, 'hand').includes('Des Kangaroo');
  return { ok: hh && dk, msg: `Hammerhead in A's GY: ${hh}; Kangaroo in B's hand: ${dk} (want both) :: B m [${zone(g, 1, 'm')}] gy [${zone(g, 1, 'gy')}]` };
});

console.log(`${good} pass, ${bad} fail`);
if (bad) process.exit(1);
