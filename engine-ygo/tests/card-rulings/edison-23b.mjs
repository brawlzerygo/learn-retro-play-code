// Edison card rulings, batch 23b: Edison period scripts for Gladiator Beast Secutor and Wolf in Sheep's Clothing with too few open Monster Zones.
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here.
//   node play/engine-ygo/tests/card-rulings/edison-23b.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && g.winner == null && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => H.passUntil(g, P => P.type === 'idle' && P.p === p);
const toBattle = (g, p = 0) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
// run until stop; when player p is offered card n, take it once (yes / activate), and pick names from picks in order at its pick prompts
const take = (g, p, n, stop, picks = []) => { let took = false, seen = false; run(g, g => { if (offered(g, p, n)) { seen = true; if (!took) { took = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } if (took && g.prompt.type === 'pick' && g.prompt.p === p && picks.length) { const want = picks.shift(); const o = g.prompt.opts.find(o => H.name(g, o.u) === want); if (o) return [o.key]; } return null; }, stop); return { took, seen }; };
const watch = (g, p, n, stop) => { let seen = false; run(g, g => { if (offered(g, p, n)) { seen = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, stop); return seen; };

// ---- Wolf in Sheep's Clothing: 1 open zone, you pick which to Summon, the other goes to the GY ----
report("Wolf in Sheep's Clothing: with 1 open Monster Zone you pick one to Summon and the other goes to the GY", () => {
  const four = Array(4).fill({ n: 'Mystic Tomato', pos: 'def' });
  const g = duel({ m: four, hand: ['Cyber Valley'], st: [{ n: "Wolf in Sheep's Clothing", pos: 'set' }], deckTop: ['Cyber Valley', ...filler] }, { m: ['Inaba White Rabbit'] }, 1);
  toBattle(g, 1); declare(g, 'Inaba White Rabbit');
  const r = take(g, 0, "Wolf in Sheep's Clothing", idleOf(1), ['Cyber Valley', 'Cyber Valley']);
  if (!r.took) return { ok: false, msg: "Wolf never offered: " + H.show(g) };
  const onF = zone(g, 0, 'm').filter(n => n === 'Cyber Valley').length, inGy = zone(g, 0, 'gy').filter(n => n === 'Cyber Valley').length;
  return { ok: onF === 1 && inGy === 1, msg: `Cyber Valley on field ${onF} (want 1), in GY ${inGy} (want 1); A monsters [${zone(g, 0, 'm')}]` };
});

// ---- Gladiator Beast Secutor: 1 open zone, pick 2, Summon 1, the other is destroyed ----
report('Gladiator Beast Secutor: with 1 open Monster Zone you still pick 2, Summon 1 and the other is destroyed', () => {
  const three = Array(3).fill({ n: 'Mystic Tomato', pos: 'def' });
  const gb = ['Gladiator Beast Laquari', 'Gladiator Beast Hoplomus', 'Gladiator Beast Andal'];
  const g = duel({ m: ['Gladiator Beast Bestiari', ...three], deckTop: ['Mystic Tomato', 'Gladiator Beast Secutor', ...gb, ...filler] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }], deckTop: Array(20).fill('Waboku') });
  toBattle(g); declare(g, 'Gladiator Beast Bestiari', 'Mystic Tomato');
  run(g, () => null, g => idleOf(0)(g) && g.prompt.opts.some(o => o.key === 'endbp') && !g.prompt.opts.some(o => o.key.startsWith('atk:')));
  E.act(g, ['endbp']);
  // tag out Bestiari into Secutor
  take(g, 0, 'Gladiator Beast Bestiari', g => idleOf(0)(g) || g.turnNo > 1, ['Gladiator Beast Secutor']);
  if (!zone(g, 0, 'm').includes('Gladiator Beast Secutor')) return { ok: false, msg: 'setup: Secutor not tagged in; A monsters [' + zone(g, 0, 'm') + ']' };
  run(g, () => null, g => g.turnNo >= 3 && idleOf(0)(g), 200);
  if (g.turnNo !== 3) return { ok: false, msg: 'setup: not at turn 3 ' + H.show(g) };
  toBattle(g);
  const t = g.p[1].m.filter(Boolean).length ? 'Mystic Tomato' : undefined;
  declare(g, 'Gladiator Beast Secutor', t);
  run(g, () => null, g => idleOf(0)(g) && g.prompt.opts.some(o => o.key === 'endbp') && !g.prompt.opts.some(o => o.key.startsWith('atk:')));
  E.act(g, ['endbp']);
  const gy0 = zone(g, 0, 'gy').filter(n => gb.includes(n)).length;
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? g.prompt.opts.filter(o => gb.includes(H.name(g, o.u))).slice(0, Math.max(g.prompt.min, 1)).map(o => o.key) : null, g => idleOf(0)(g) || g.turnNo > 3);
  const onF = zone(g, 0, 'm').filter(n => gb.includes(n)).length, inGy = zone(g, 0, 'gy').filter(n => gb.includes(n)).length - gy0;
  return { ok: onF === 1 && inGy === 1, msg: `Gladiator Beasts Summoned ${onF} (want 1), destroyed to GY ${inGy} (want 1); A monsters [${zone(g, 0, 'm')}]; A GY [${zone(g, 0, 'gy')}]` };
});

// ---- the shared helper (aux.EdisonZoneOverflow, edison-engine 2026-12-01): with room for both, Wolf Summons both ----
report("Wolf in Sheep's Clothing: with enough open Monster Zones both are Summoned, none go to the GY", () => {
  const g = duel({ m: [{ n: 'Mystic Tomato', pos: 'def' }], hand: ['Cyber Valley'], st: [{ n: "Wolf in Sheep's Clothing", pos: 'set' }], deckTop: ['Cyber Valley', ...filler] }, { m: ['Inaba White Rabbit'] }, 1);
  toBattle(g, 1); declare(g, 'Inaba White Rabbit');
  const r = take(g, 0, "Wolf in Sheep's Clothing", idleOf(1), ['Cyber Valley']);
  if (!r.took) return { ok: false, msg: "Wolf never offered: " + H.show(g) };
  const onF = zone(g, 0, 'm').filter(n => n === 'Cyber Valley').length, inGy = zone(g, 0, 'gy').filter(n => n === 'Cyber Valley').length;
  return { ok: onF === 2 && inGy === 0, msg: `Cyber Valley on field ${onF} (want 2), in GY ${inGy} (want 0)` };
});
console.log(`
${good} ok, ${bad} FAIL`);
if (bad) process.exit(1);
