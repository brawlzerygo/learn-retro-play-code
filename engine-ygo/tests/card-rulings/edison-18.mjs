// Edison card rulings, batch 18 (play/.audit/edison-rules/batch-18.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-18.mjs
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
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && g.winner == null && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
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

// ---- Green Baboon, Defender of the Forest ----
report('Green Baboon: can\'t activate when a Beast is destroyed by battle (Damage Step)', () => {
  const g = duel({ m: ['Big Koala'], hand: ['Green Baboon, Defender of the Forest'] }, { m: ['Blue-Eyes White Dragon'] });
  toBattle(g); declare(g, 'Big Koala', 'Blue-Eyes White Dragon');
  const s = watch(g, 0, ['Green Baboon, Defender of the Forest'], idleOf(0));
  const gone = zone(g, 0, 'gy').includes('Big Koala');
  return { ok: gone && !s['Green Baboon, Defender of the Forest'] && !zone(g, 0, 'm').includes('Green Baboon, Defender of the Forest'), msg: `Koala in GY: ${gone}; Baboon offered: ${!!s['Green Baboon, Defender of the Forest']} (want false); A monsters [${zone(g, 0, 'm')}]` };
});
report('Green Baboon: offered when a Beast is destroyed by a card effect outside battle (control)', () => {
  const g = duel({ m: ['Big Koala'], hand: ['Green Baboon, Defender of the Forest'] }, { hand: ['Fissure'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Fissure')]);
  if (g.prompt.type === 'pick') pickName(g, 'Big Koala');
  const seen = run(g, () => null, idleOf(1));
  const s = seen.filter(x => /Baboon|1000|Special/.test(x));
  return { ok: zone(g, 0, 'm').includes('Green Baboon, Defender of the Forest') || s.length > 0, msg: `A monsters [${zone(g, 0, 'm')}]; Baboon prompts: ${s.join(' / ').slice(0, 300)}` };
});
report('Green Baboon: misses the timing when the Beast is destroyed at Chain Link 2 (Upstart Goblin resolves after)', () => {
  const g = duel({ m: ['Big Koala'], hand: ['Green Baboon, Defender of the Forest'] }, { hand: ['Upstart Goblin', 'Offerings to the Doomed'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Upstart Goblin')]);
  let chained = false;
  for (let i = 0; i < 6 && g.prompt && !chained; i++) {
    if (g.prompt.p === 1 && offered(g, 1, 'Offerings to the Doomed')) { E.act(g, [actKey(g, 'Offerings to the Doomed')]); if (g.prompt.type === 'pick') pickName(g, 'Big Koala'); chained = true; break; }
    E.act(g, dflt(g));
  }
  if (!chained) return { ok: false, msg: 'B could not chain Offerings: ' + H.show(g) };
  const s = watch(g, 0, ['Green Baboon, Defender of the Forest'], idleOf(1));
  return { ok: zone(g, 0, 'gy').includes('Big Koala') && !s['Green Baboon, Defender of the Forest'], msg: `Koala in GY: ${zone(g, 0, 'gy').includes('Big Koala')}; Baboon offered: ${!!s['Green Baboon, Defender of the Forest']} (want false)` };
});

// ---- Getsu Fuhma ----
report('Getsu Fuhma: destroyed by battle with a Zombie, its effect still destroys the Zombie', () => {
  const g = duel({ m: ['Getsu Fuhma'] }, { m: ['Vampire Lord'] });
  toBattle(g); declare(g, 'Getsu Fuhma', 'Vampire Lord'); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'gy').includes('Getsu Fuhma') && zone(g, 1, 'gy').includes('Vampire Lord'), msg: `A GY [${zone(g, 0, 'gy')}], B GY [${zone(g, 1, 'gy')}], B field [${zone(g, 1, 'm')}] (want both in GY)` };
});

// ---- Guardian Angel Joan ----
report('Guardian Angel Joan: no LP gain when she is destroyed too (Joan vs Joan)', () => {
  const g = duel({ m: ['Guardian Angel Joan'] }, { m: ['Guardian Angel Joan'] });
  toBattle(g); declare(g, 'Guardian Angel Joan', 'Guardian Angel Joan'); run(g, () => null, idleOf(0));
  return { ok: g.p[0].lp === 8000 && g.p[1].lp === 8000 && zone(g, 0, 'gy').length === 1, msg: `LP A ${g.p[0].lp}, B ${g.p[1].lp} (want 8000 / 8000); A GY [${zone(g, 0, 'gy')}]` };
});
report('Guardian Angel Joan: gains LP when she survives (control)', () => {
  const g = duel({ m: ['Guardian Angel Joan'] }, { m: ['Vorse Raider'] });
  toBattle(g); declare(g, 'Guardian Angel Joan', 'Vorse Raider'); run(g, () => null, idleOf(0));
  return { ok: g.p[0].lp === 9900, msg: `LP A ${g.p[0].lp} (want 9900)` };
});

// ---- Exodia ----
const EX = ['Exodia the Forbidden One', 'Left Arm of the Forbidden One', 'Right Arm of the Forbidden One', 'Left Leg of the Forbidden One', 'Right Leg of the Forbidden One'];
report('Exodia: drawing the last 2 pieces with Graceful Charity, then discarding 2, is not a win', () => {
  const g = duel({ hand: ['Graceful Charity', ...EX.slice(0, 3)], deckTop: [...EX.slice(3), ...filler] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Graceful Charity')]);
  const seen = run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? g.prompt.opts.filter(o => EX.includes(H.name(g, o.u))).slice(0, g.prompt.min || 2).map(o => o.key) : null, idleOf(0));
  return { ok: g.winner == null, msg: `winner ${g.winner} (want none, ${g.why || ''}); A hand [${zone(g, 0, 'hand')}]` };
});
report('Exodia: both players drawing all 5 pieces at once (Card Destruction) is a draw', () => {
  const junk = Array(5).fill('Mystic Tomato');
  const g = duel({ hand: ['Card Destruction', ...junk], deckTop: [...EX, ...filler] }, { hand: junk, deckTop: [...EX, ...filler] });
  toIdle(g); E.act(g, [actKey(g, 'Card Destruction')]); run(g, () => null, idleOf(0));
  return { ok: g.winner === -1, msg: `winner ${g.winner} (want -1, a draw); ${g.why || ''}; hands A ${zone(g, 0, 'hand').length} B ${zone(g, 1, 'hand').length}` };
});

// ---- Fire Princess + Gryphon's Feather Duster ----
report('Gryphon\'s Feather Duster: LP gained as one lump sum, Fire Princess deals 500 once', () => {
  const g = duel({ m: ['Fire Princess'], hand: ["Gryphon's Feather Duster"], st: [{ n: 'Gravity Bind', pos: 'up' }, { n: 'Swords of Revealing Light', pos: 'up' }] }, {});
  toIdle(g); E.act(g, [actKey(g, "Gryphon's Feather Duster")]);
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? g.prompt.opts.filter(o => ['Gravity Bind', 'Swords of Revealing Light'].includes(H.name(g, o.u))).map(o => o.key) : null, idleOf(0));
  return { ok: g.p[1].lp === 7500 && g.p[0].lp === 9000, msg: `LP A ${g.p[0].lp} (want 9000), B ${g.p[1].lp} (want 7500)` };
});

// ---- Gladiator Beast's Respite ----
report('Gladiator Beast\'s Respite: any "Gladiator Beast" card (Battle Halberd) counts', () => {
  const g = duel({ hand: ["Gladiator Beast's Respite", "Gladiator Beast's Battle Halberd", 'Gladiator Beast Laquari'] }, {});
  toIdle(g); const o = offered(g, 0, "Gladiator Beast's Respite");
  if (o) { E.act(g, [actKey(g, "Gladiator Beast's Respite")]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? g.prompt.opts.slice(0, 2).map(o => o.key) : null, idleOf(0)); }
  return { ok: o && zone(g, 0, 'hand').length === 3, msg: `offered ${o}; A hand after [${zone(g, 0, 'hand')}] (want 3 new cards)` };
});

// ---- Gaap the Divine Soldier ----
report('Gaap: a monster Set while Gaap is face-up turns face-up Attack Position', () => {
  const g = duel({ m: ['Gaap the Divine Soldier'], hand: ['Vorse Raider'] }, {});
  toIdle(g); E.act(g, [optKey(g, 'set:', 'Vorse Raider')]); run(g, () => null, idleOf(0));
  const v = H.find(g, 0, 'm', 'Vorse Raider');
  return { ok: !!v && /atk/i.test(String(v.pos)) && !/down|set/i.test(String(v.pos)), msg: `Vorse Raider pos ${v && JSON.stringify(v.pos)} (want face-up Attack)` };
});

// ---- Fire Sorcerer ----
report('Fire Sorcerer: the 2 hand cards are removed on resolution, not as a cost', () => {
  const g = duel({ m: [{ n: 'Fire Sorcerer', pos: 'set' }], hand: ['Vorse Raider', 'Sangan'] }, { st: ['Book of Moon'] });
  toIdle(g); const o = g.prompt.opts.find(o => /^flip:/.test(o.key) && H.name(g, o.u) === 'Fire Sorcerer');
  if (!o) return { ok: false, msg: 'no Flip Summon: ' + H.show(g) };
  E.act(g, [o.key]);
  let atWindow = null;
  for (let i = 0; i < 20 && g.prompt && !idleOf(0)(g); i++) { if (g.chain.length && g.prompt.type === 'respond' && atWindow == null) atWindow = zone(g, 0, 'ban').length; E.act(g, dflt(g)); }
  return { ok: atWindow === 0 && zone(g, 0, 'ban').length === 2 && g.p[1].lp === 7200, msg: `banished while the effect waited on the chain: ${atWindow} (want 0); banished after: ${zone(g, 0, 'ban').length} (want 2); B LP ${g.p[1].lp} (want 7200)` };
});
console.log(`${good} ok, ${bad} FAIL`); if (bad) process.exit(1);
