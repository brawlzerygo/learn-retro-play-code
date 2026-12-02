// Edison card rulings, batch 31 (play/.audit/edison-rules/batch-31.json, edisonformat.com card rulings): Shooting Star Bow - Ceal to Toll.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-31.mjs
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
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const watch = (g, p, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };
const attack = (g, who, tgt) => { const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === who); if (!a) throw new Error('no attack for ' + who + ' ' + H.show(g)); E.act(g, [a.key]); if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { const t = g.prompt.opts.find(o => tgt == null ? /direct/i.test(o.label) : nm(g, o.u) === tgt) || g.prompt.opts[0]; E.act(g, [t.key]); } };
const settled = g => idle0(g) && g.chain.length === 0;

// ---------------------------------------------------------------- Spell Absorption
report('Spell Absorption #0: Life Points are gained when the Spell is activated, before anyone responds', () => {
  const g = start(duel({ hand: ['Pot of Greed'], st: [{ n: 'Spell Absorption', pos: 'up' }] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Pot of Greed')]);
  let atWindow = null; run(g, g => { if (atWindow == null && g.prompt.type === 'respond' && g.chain.length >= 1) atWindow = g.p[0].lp; return null; }, settled);
  return { ok: atWindow === 8500 && g.p[0].lp === 8500, msg: `A's LP at the first response window ${atWindow} (want 8500), after the chain ${g.p[0].lp} (want 8500)` };
});

// ---------------------------------------------------------------- Spirit of the Pot of Greed
report('Spirit of the Pot of Greed #0: its effect does not chain to Pot of Greed; it activates after Pot resolves', () => {
  const g = start(duel({ hand: ['Pot of Greed'], m: ['Spirit of the Pot of Greed'] }, {}));
  E.act(g, [actKey(g, 'Pot of Greed')]);
  let chained = false, maxLen = 0;
  run(g, g => { const ns = g.chain.map(l => E.name(l.c)); maxLen = Math.max(maxLen, ns.length); if (ns.includes('Pot of Greed') && ns.includes('Spirit of the Pot of Greed')) chained = true; return g.prompt.type === 'yesno' ? ['y'] : null; }, settled);
  return { ok: !chained && g.p[0].hand.length === 3, msg: `Spirit chained above Pot of Greed ${chained} (want false); A's hand ${g.p[0].hand.length} (want 3: 2 for Pot, 1 for Spirit)` };
});

// ---------------------------------------------------------------- Spatial Collapse
report('Spatial Collapse #3: with Spatial Collapse on your field you can’t activate Scapegoat (1 + Scapegoat + 4 Tokens = 6)', () => {
  const ctl = start(duel({ hand: ['Scapegoat'] }, {}));
  const c = offered(ctl, 0, 'Scapegoat');
  const g = start(duel({ hand: ['Scapegoat'], st: [{ n: 'Spatial Collapse', pos: 'up' }] }, {}));
  const w = offered(g, 0, 'Scapegoat');
  return { ok: c && !w, msg: `Scapegoat offered without Spatial Collapse ${c} (want true), with it ${w} (want false)` };
});
report('Spatial Collapse #4: with 4 cards on your field you can’t activate Change of Heart', () => {
  const ctl = start(duel({ hand: ['Change of Heart'], m: ['Mystic Tomato', 'Mystic Tomato'], st: [{ n: 'Spatial Collapse', pos: 'up' }] }, { m: ['Vorse Raider'] }));
  const c = offered(ctl, 0, 'Change of Heart');
  const g = start(duel({ hand: ['Change of Heart'], m: ['Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'], st: [{ n: 'Spatial Collapse', pos: 'up' }] }, { m: ['Vorse Raider'] }));
  const w = offered(g, 0, 'Change of Heart');
  return { ok: c && !w, msg: `Change of Heart offered with 3 cards ${c} (want true), with 4 cards ${w} (want false)` };
});

// ---------------------------------------------------------------- Tactical Espionage Expert
report('Tactical Espionage Expert #0: Trap Hole can’t answer its Normal Summon (control: Vorse Raider)', () => {
  const ctl = start(duel({ hand: ['Vorse Raider'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] }));
  E.act(ctl, [opt(ctl, 'ns:', 'Vorse Raider').key]);
  const c = watch(ctl, 1, 'Trap Hole', null, settled);
  const g = start(duel({ hand: ['Tactical Espionage Expert'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Tactical Espionage Expert').key]);
  const w = watch(g, 1, 'Trap Hole', null, settled);
  return { ok: c && !w, msg: `Trap Hole offered vs Vorse Raider ${c} (want true), vs Tactical Espionage Expert ${w} (want false)` };
});
report('Tactical Espionage Expert #2: Solemn Judgment can negate its Normal Summon', () => {
  const g = start(duel({ hand: ['Tactical Espionage Expert'] }, { st: [{ n: 'Solemn Judgment', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Tactical Espionage Expert').key]);
  let sol = false;
  run(g, g => { if (!sol && offered(g, 1, 'Solemn Judgment')) { sol = true; return [actKey(g, 'Solemn Judgment')]; } return null; }, settled);
  return { ok: sol && names(g, 0, 'gy').includes('Tactical Espionage Expert'), msg: `Solemn offered ${sol}; Expert in the GY ${names(g, 0, 'gy').includes('Tactical Espionage Expert')} (want both true)` };
});

// ---------------------------------------------------------------- Swift Gaia the Fierce Knight
report('Swift Gaia #3: Trap Hole can answer its Normal Summon without Tribute', () => {
  const g = start(duel({ hand: ['Swift Gaia the Fierce Knight'] }, { st: [{ n: 'Trap Hole', pos: 'set' }] }));
  const ns = g.prompt.opts.filter(o => /^ns:/.test(o.key) && nm(g, o.u) === 'Swift Gaia the Fierce Knight');
  if (!ns.length) return { ok: false, msg: 'no Normal Summon offered: ' + H.show(g) };
  E.act(g, [ns[0].key]);
  const saw = watch(g, 1, 'Trap Hole', g => g.prompt.p === 1 && offered(g, 1, 'Trap Hole') ? [actKey(g, 'Trap Hole')] : null, settled);
  return { ok: saw && names(g, 0, 'gy').includes('Swift Gaia the Fierce Knight'), msg: `Trap Hole offered ${saw}; Swift Gaia destroyed ${names(g, 0, 'gy').includes('Swift Gaia the Fierce Knight')} (want both true)` };
});

// ---------------------------------------------------------------- Time Machine
report('Time Machine #2: a face-down Defense monster destroyed by battle comes back in face-up Defense Position', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Gemini Elf', pos: 'set' }], st: [{ n: 'Time Machine', pos: 'set' }] });
  toBattle(g); attack(g, 'Vorse Raider', 'Gemini Elf');
  let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Time Machine')) { used = true; return [actKey(g, 'Time Machine')]; } return null; }, settled);
  const c = g.p[1].m.find(c => c && E.name(c) === 'Gemini Elf');
  return { ok: used && c && /def/i.test(String(c.pos)) && !/set|down/i.test(String(c.pos)), msg: `Time Machine offered ${used}; Gemini Elf back on B's field in pos ${c && c.pos} (want face-up Defense)` };
});
report('Time Machine #10: no activation when both monsters destroy each other', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Vorse Raider'], st: [{ n: 'Time Machine', pos: 'set' }] });
  toBattle(g); attack(g, 'Vorse Raider', 'Vorse Raider');
  const saw = watch(g, 1, 'Time Machine', null, settled);
  return { ok: !saw && names(g, 1, 'gy').includes('Vorse Raider'), msg: `Time Machine offered ${saw} (want false)` };
});

// ---------------------------------------------------------------- Toll
report('Toll #0 control: with one Toll, an attack costs 500 Life Points', () => {
  const g = duel({ m: ['Vorse Raider'] }, { st: [{ n: 'Toll', pos: 'up' }] });
  toBattle(g); attack(g, 'Vorse Raider'); run(g, null, settled);
  return { ok: g.p[0].lp === 7500 && g.p[1].lp === 6100, msg: `A LP ${g.p[0].lp} (want 7500), B LP ${g.p[1].lp} (want 6100)` };
});
report('Toll #0: with two Tolls, an attack costs 1000 Life Points', () => {
  const g = duel({ m: ['Vorse Raider'] }, { st: [{ n: 'Toll', pos: 'up' }, { n: 'Toll', pos: 'up' }] });
  toBattle(g); attack(g, 'Vorse Raider'); run(g, g => g.prompt.type === 'yesno' && g.prompt.p === 0 ? ['y'] : null, settled);
  return { ok: g.p[0].lp === 7000 && g.p[1].lp === 6100, msg: `A LP ${g.p[0].lp} (want 7000), B LP ${g.p[1].lp} (want 6100)` };
});

if (bad) process.exit(1);
