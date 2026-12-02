// Edison card rulings, batch 29 (play/.audit/edison-rules/batch-29.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-29.mjs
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
// activate card n for player p (from idle), then answer target picks with the named cards
const activate = (g, p, n, ...targets) => { toIdle(g, p); E.act(g, [actKey(g, n)]); for (const t of targets) if (g.prompt && g.prompt.type === 'pick') pickName(g, t); };
const atkOpts = g => g.prompt.opts.filter(o => o.key.startsWith('atk:')).map(o => `${H.name(g, o.u)}->${o.label}`);
// Tribute Summon n, tributing the named cards
const tribute = (g, n, ...ts) => { toIdle(g); E.act(g, [optKey(g, 'ns:', n)]); for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'idle'; i++) { if (g.prompt.type === 'pick' && g.prompt.opts.some(o => ts.includes(H.name(g, o.u)))) { const ks = g.prompt.opts.filter(o => ts.includes(H.name(g, o.u))).slice(0, Math.max(g.prompt.max || ts.length, 1)).map(o => o.key); E.act(g, ks); } else if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(o => /atk|attack/i.test(o.label)) || g.prompt.opts[0]; E.act(g, [o.key]); } else E.act(g, dflt(g)); } toIdle(g); };
const toMP2 = (g, p) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); const o = g.prompt.opts.find(o => o.key === 'endbp' || /Main Phase 2|End Battle/i.test(o.label)); if (!o) throw new Error('no end of Battle Phase: ' + H.show(g)); E.act(g, [o.key]); toIdle(g, p); };
const phaseName = g => String(g.phase);
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const toBattleP = (g, p) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); };

// ---- Mist Archfiend ----
report('Mist Archfiend: Book of Moon chained to its End Phase effect, it is still destroyed and its controller takes 1000', () => {
  const g = duel({ hand: ['Mist Archfiend'] }, { st: ['Book of Moon'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Mist Archfiend')]);
  for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'idle'; i++) { if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(o => /without|no tribute/i.test(o.label)) || g.prompt.opts[0]; E.act(g, [o.key]); } else E.act(g, dflt(g)); }
  if (!zone(g, 0, 'm').includes('Mist Archfiend')) return { ok: false, msg: 'summon without Tribute failed: ' + H.show(g) };
  toIdle(g); E.act(g, ['end']);
  let used = false;
  run(g, g => { if (offered(g, 1, 'Book of Moon') && g.chain.length && E.name(g.chain[g.chain.length - 1].c) === 'Mist Archfiend') { used = true; const k = actKey(g, 'Book of Moon'); E.act(g, [k]); if (g.prompt && g.prompt.type === 'pick') pickName(g, 'Mist Archfiend'); return null; } return null; }, g => g.turnNo >= 2 && g.prompt && g.prompt.type === 'idle');
  const gone = gyNames(g, 0).includes('Mist Archfiend'), lp = g.p[0].lp;
  return { ok: used && gone && lp === 7000, msg: `Book of Moon chained: ${used}; Mist Archfiend in GY: ${gone} (want true); A LP ${lp} (want 7000)` };
});

// ---- Meteorain ----
report('Meteorain: can be activated in Main Phase 1 (control)', () => {
  const g = duel({}, { st: ['Meteorain'] }); endTurn(g, 0); toIdle(g, 1);
  const o = offered(g, 1, 'Meteorain'); return { ok: o, msg: `offered in MP1: ${o} (want true)` };
});
report('Meteorain: can\'t be activated in Main Phase 2', () => {
  const g = duel({}, { st: ['Meteorain'], m: ['Vorse Raider'] }); endTurn(g, 0); toMP2(g, 1);
  const o = offered(g, 1, 'Meteorain'); return { ok: !o, msg: `offered in ${phaseName(g)} (Main Phase 2): ${o} (want false)` };
});

// ---- Morphtronic Magnen Bar ----
report('Morphtronic Magnen Bar: Attack Position effect offered in Main Phase 1 (control)', () => {
  const g = duel({}, { m: ['Morphtronic Magnen Bar', 'Vorse Raider', 'Gemini Elf'] }); endTurn(g, 0); toIdle(g, 1);
  const o = offered(g, 1, 'Morphtronic Magnen Bar'); return { ok: o, msg: `offered in MP1: ${o} (want true)` };
});
report('Morphtronic Magnen Bar: Attack Position effect can\'t be activated in Main Phase 2', () => {
  const g = duel({}, { m: ['Morphtronic Magnen Bar', 'Vorse Raider', 'Gemini Elf'] }); endTurn(g, 0); toMP2(g, 1);
  const o = offered(g, 1, 'Morphtronic Magnen Bar'); return { ok: !o, msg: `offered in Main Phase 2: ${o} (want false)` };
});

// ---- Narrow Pass ----
report('Narrow Pass: activated with 2 monsters, the player can still Normal Summon (2 more allowed after activation)', () => {
  const g = duel({ m: ['Vorse Raider', 'Gemini Elf'], st: ['Narrow Pass'], hand: ['Sangan'] }, {});
  activate(g, 0, 'Narrow Pass'); run(g, () => null, idleOf(0));
  if (!zone(g, 0, 'st').includes('Narrow Pass')) return { ok: false, msg: 'Narrow Pass not active: ' + H.show(g) };
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Sangan');
  return { ok: ns, msg: `Normal Summon Sangan offered: ${ns} (want true)` };
});
report('Narrow Pass: after 2 Normal Summons since activation, a Set is not allowed either', () => {
  const g = duel({ st: ['Narrow Pass'], hand: ['Vorse Raider', 'Gemini Elf', 'Sangan'] }, {});
  activate(g, 0, 'Narrow Pass'); run(g, () => null, idleOf(0));
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); run(g, () => null, idleOf(0)); endTurn(g, 0); endTurn(g, 1);
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Gemini Elf')]); run(g, () => null, idleOf(0)); endTurn(g, 0); endTurn(g, 1);
  toIdle(g);
  if (zone(g, 0, 'm').length !== 2) return { ok: false, msg: 'setup: monsters ' + zone(g, 0, 'm').join(',') };
  const set = g.prompt.opts.some(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Sangan'), ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Sangan');
  return { ok: !set && !ns, msg: `Set Sangan offered: ${set} (want false); Normal Summon offered: ${ns} (want false)` };
});

// ---- Patroid ----
report('Patroid: flipped face-down and face-up again, its once-per-turn effect can be used again', () => {
  const g = duel({ m: ['Patroid'], hand: ['Book of Moon', 'Book of Taiyou'] }, { st: ['Mirror Force'] });
  activate(g, 0, 'Patroid', 'Mirror Force'); run(g, () => null, idleOf(0));
  const again = offered(g, 0, 'Patroid');
  activate(g, 0, 'Book of Moon', 'Patroid'); run(g, () => null, idleOf(0));
  activate(g, 0, 'Book of Taiyou', 'Patroid'); run(g, () => null, idleOf(0));
  const p = H.find(g, 0, 'm', 'Patroid'); if (!p) return { ok: false, msg: 'Patroid gone' };
  const o = offered(g, 0, 'Patroid');
  return { ok: !again && o, msg: `offered right after first use: ${again} (want false); after face-down and face-up: ${o} (want true)` };
});

// ---- Nutrient Z ----
report('Nutrient Z: Kuriboh can\'t be chained to Nutrient Z', () => {
  const g = duel({ st: ['Nutrient Z'], hand: ['Kuriboh'] }, { m: ['Blue-Eyes White Dragon'] });
  endTurn(g, 0); toBattleP(g, 1); declare(g, 'Blue-Eyes White Dragon');
  let nz = false, kAfter = false;
  run(g, g => { if (offered(g, 0, 'Nutrient Z') && !nz) { nz = true; return [actKey(g, 'Nutrient Z')]; } if (g.chain.some(l => E.name(l.c) === 'Nutrient Z') && offered(g, 0, 'Kuriboh')) { kAfter = true; return ['pass']; } return null; }, g => g.winner != null || (g.prompt && g.prompt.type === 'idle' && g.prompt.p === 1));
  return { ok: nz && !kAfter, msg: `Nutrient Z activated: ${nz} (want true); Kuriboh offered in a chain to it: ${kAfter} (want false); A LP ${g.p[0].lp}` };
});

// ---- Mirror Wall ----
report('Mirror Wall: 2 copies activated at the attack, Blue-Eyes attacks at 1/4 ATK (750)', () => {
  const g = duel({ st: ['Mirror Wall', 'Mirror Wall'], m: [{ n: 'Sangan', pos: 'def' }] }, { m: ['Blue-Eyes White Dragon'] });
  endTurn(g, 0); toBattleP(g, 1); declare(g, 'Blue-Eyes White Dragon', 'Sangan');
  const b = () => { const c = H.find(g, 1, 'm', 'Blue-Eyes White Dragon'); return c ? E.atk(g, c) : null; };
  let n = 0, seen = [];
  run(g, g => { if (g.prompt.p === 0 && n < 2 && offered(g, 0, 'Mirror Wall')) { n++; return [actKey(g, 'Mirror Wall')]; } return null; }, g => { seen.push(b()); return n === 2 && !g.chain.length; });
  const atk = b();
  return { ok: n === 2 && atk === 750, msg: `Mirror Walls activated: ${n} (want 2); Blue-Eyes ATK after both resolve: ${atk} (want 750)` };
});

// ---- Morale Boost ----
const moraleSetup = (spell) => { const g = duel({ m: ['Vorse Raider'], hand: ['Morale Boost', 'Big Bang Shot', spell] }, {});
  activate(g, 0, 'Morale Boost'); run(g, () => null, idleOf(0)); activate(g, 0, 'Big Bang Shot', 'Vorse Raider'); run(g, () => null, idleOf(0)); return g; };
report('Morale Boost: an Equip Spell destroyed alone inflicts 1000 (control)', () => {
  const g = moraleSetup('Mystical Space Typhoon'); const lp0 = g.p[0].lp;
  activate(g, 0, 'Mystical Space Typhoon', 'Big Bang Shot'); run(g, () => null, idleOf(0));
  return { ok: lp0 === 9000 && g.p[0].lp === 8000, msg: `LP after equip ${lp0} (want 9000), after MST on Big Bang Shot ${g.p[0].lp} (want 8000)` };
});
report('Morale Boost: destroyed together with the Equip Spell (Heavy Storm), no damage', () => {
  const g = moraleSetup('Heavy Storm'); const lp0 = g.p[0].lp;
  activate(g, 0, 'Heavy Storm'); run(g, () => null, idleOf(0));
  const gone = gyNames(g, 0).includes('Morale Boost') && gyNames(g, 0).includes('Big Bang Shot');
  return { ok: gone && g.p[0].lp === lp0, msg: `both destroyed: ${gone}; LP ${lp0} -> ${g.p[0].lp} (want no change)` };
});

// ---- Mataza the Zapper ----
report('Mataza the Zapper: Change of Heart can\'t be used on a face-up Mataza', () => {
  const a = duel({ hand: ['Change of Heart'] }, { m: ['Mataza the Zapper', 'Vorse Raider'] }); toIdle(a);
  const ctl = offered(a, 0, 'Change of Heart');
  const g = duel({ hand: ['Change of Heart'] }, { m: ['Mataza the Zapper'] }); toIdle(g);
  const o = offered(g, 0, 'Change of Heart');
  return { ok: ctl && !o, msg: `offered with Vorse Raider too: ${ctl} (want true); with only Mataza: ${o} (want false)` };
});

console.log(`\n${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
