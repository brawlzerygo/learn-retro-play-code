// Goat guards ported from Edison's card-ruling guards (goat-engine, 2026-12-02; Zack: "if it's the same card that had the same text in
// both 2005 and 2010, like it needs to apply to both"). Each card's Goat script in scripts/goat/ is ported from its Edison one, and the
// goatformat.com rulings say the same. One section per source file, each with that file's own helpers.
//   node play/engine-ygo/tests/goat-from-edison.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
let BAD = 0;

/* ===== from card-rulings/edison-08.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const toBattle1 = g => { toIdle(g, 1); H.pick(g, /Battle/, 1); toIdle(g, 1); };
const catTest = (io) => {
  const g = duel({ m: [{ n: 'A Cat of Ill Omen', pos: 'set' }], fz: 'Necrovalley', deckTop: ['Trap Hole', ...filler] }, { m: ['Vorse Raider'], st: io ? [{ n: 'Imperial Order', pos: 'up' }] : [] }, 1);
  toBattle1(g); declare(g, 'Vorse Raider'); let asked = false;
  run(g, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { asked = true; return ['y']; } if (g.prompt.p === 0 && g.prompt.type === 'pick') { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Trap Hole'); return [o ? o.key : g.prompt.opts[0].key]; } return null; }, g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 1 && !g.chain.length, 60);
  return { asked, hand: zone(g, 0, 'hand') };
};
report('Archlord Zerato can activate its effect without The Sanctuary in the Sky', () => {
  const g = duel({ m: ['Archlord Zerato'], hand: ['Mystical Elf'], fz: 'The Sanctuary in the Sky' }, { m: ['Vorse Raider'] });
  toIdle(g); const ctl = offered(g, 0, 'Archlord Zerato');
  const g2 = duel({ m: ['Archlord Zerato'], hand: ['Mystical Elf'] }, { m: ['Vorse Raider'] });
  toIdle(g2); const no = offered(g2, 0, 'Archlord Zerato');
  return { ok: ctl && no, msg: `with Sanctuary offered ${ctl} (control); without Sanctuary offered ${no} (ruling: true)` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-09.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const pickPolicy = (p, ...ns) => g => { const P = g.prompt; if (P.p === p && P.type === 'pick') { const o = P.opts.find(o => ns.includes(H.name(g, o.u))); if (o) return [o.key]; } return null; };
report('Charm of Shabti: can be activated in the Damage Step', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: "Gravekeeper's Spy", pos: 'atk' }], hand: ['Charm of Shabti'] });
  toBattle(g); declare(g, 'Vorse Raider', "Gravekeeper's Spy");
  let inBattleStep = false, inDmg = false;
  run(g, g => { if (offered(g, 1, 'Charm of Shabti')) { if (g.inDmg) inDmg = true; else inBattleStep = true; } return null; }, idleOf(0));
  return { ok: inDmg, msg: `Charm offered in the Battle Step: ${inBattleStep} (control); in the Damage Step: ${inDmg} (want true)` };
});
report('Brain Jacker: destroyed by battle face-down, Flip effect does not activate', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Brain Jacker', pos: 'set' }] });
  toBattle(g); declare(g, 'Vorse Raider');
  const seen = run(g, () => null, idleOf(0));
  const act = g.log.some(l => /Brain Jacker/.test(l) && /activat/i.test(l));
  return { ok: !act && zone(g, 1, 'gy').includes('Brain Jacker'), msg: `Brain Jacker GY: ${zone(g, 1, 'gy')}; activation in log: ${act} (want false); ${g.log.filter(l => /Brain Jacker/.test(l)).join(' | ')}` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-10.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const accept = (g, n) => g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)];
const decline = g => g.prompt.type === 'yesno' ? ['n'] : ['pass'];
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
const nm = (g, u) => H.name(g, u) || (() => { for (const P of g.p) if (P.fz && P.fz.u === u) return E.name(P.fz); return ''; })();
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => nm(g, o.u)) : null;
report('Dark Necrofear: destroyed by Solemn Judgment while being Summoned still equips in the End Phase', () => {
  const g = duel({ hand: ['Dark Necrofear'], gy: ['Sangan', 'Archfiend Soldier', 'Giant Orc'] }, { m: ['Vorse Raider'], st: ['Solemn Judgment'] });
  toIdle(g); const o = g.prompt.opts.find(o => /^sp/.test(o.key) && H.name(g, o.u) === 'Dark Necrofear') || g.prompt.opts.find(o => H.name(g, o.u) === 'Dark Necrofear' && /Summon/i.test(o.label || ''));
  if (!o) return { ok: false, msg: 'no Special Summon of Necrofear offered: ' + H.show(g) };
  E.act(g, [o.key]);
  let sj = false; run(g, g => { if (offered(g, 1, 'Solemn Judgment')) { sj = true; return [actKey(g, 'Solemn Judgment')]; } return null; }, idleOf(0));
  if (!zone(g, 0, 'gy').includes('Dark Necrofear')) return { ok: false, msg: `Solemn ${sj}; Necrofear not in GY: A GY [${zone(g, 0, 'gy')}] field [${zone(g, 0, 'm')}]` };
  E.act(g, ['end']); let trig = false;
  run(g, g => { if (offered(g, 0, 'Dark Necrofear')) { trig = true; return accept(g, 'Dark Necrofear'); } return null; }, idleOf(1));
  return { ok: sj && zone(g, 0, 'st').includes('Dark Necrofear'), msg: `Solemn ${sj}; End Phase: A S/T [${zone(g, 0, 'st')}] A monsters [${zone(g, 0, 'm')}] GY [${zone(g, 0, 'gy')}] (want Necrofear equipped)` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-11.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const ns = (g, n) => { E.act(g, [optKey(g, 'ns:', n)]); if (g.prompt && g.prompt.type === 'choose' && g.prompt.p === 0) E.act(g, [g.prompt.opts[0].key]); };
const endFrom = g => { for (let i = 0; i < 6 && g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0; i++) { const o = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => /^(endbp|m2)/.test(o.key) || /Main Phase 2|End Battle/i.test(o.label || '')); if (!o) throw new Error('cannot end: ' + H.show(g)); E.act(g, [o.key]); if (o.key === 'end') return; toIdle(g); } };
const lastLog = (g, k = 6) => g.log.slice(-k).join(' / ');
const foxRun = pos => { const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Fox Fire', pos }] }); toBattle(g); declare(g, 'Vorse Raider'); run(g, () => null, idleOf(0)); toIdle(g); endFrom(g); run(g, () => null, g => g.turnNo >= 2 && idleOf(1)(g)); return g; };
const seenIn = (g, p, names) => { const s = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) s[n] = (s[n] || '') + (g.phase || '') + ';'; return null; }, g => !g.prompt || (g.turnNo >= 2)); return s; };
report('Gora Turtle vs Snatch Steal: no control change, Snatch Steal stays on the field', () => {
  const g = duel({ hand: ['Snatch Steal'] }, { m: ['Gora Turtle of Illusion'] });
  toIdle(g); if (!offered(g, 0, 'Snatch Steal')) return { ok: false, msg: 'Snatch Steal not offered' };
  E.act(g, [actKey(g, 'Snatch Steal')]); run(g, () => null, idleOf(0));
  return { ok: !zone(g, 0, 'm').includes('Gora Turtle of Illusion') && zone(g, 0, 'st').includes('Snatch Steal'), msg: `A monsters [${zone(g, 0, 'm')}], A S/T [${zone(g, 0, 'st')}] (want Snatch Steal still there), A GY [${zone(g, 0, 'gy')}]` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-12.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { const t = take[n]; delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u)) : [];
const golem = (b = {}) => duel({ hand: ['Lava Golem', 'Vorse Raider'] }, { m: ['Mystic Tomato', 'Sangan'], ...b });
const kaiser = b => duel({ m: ['Vorse Raider'], st: [{ n: 'Kaiser Colosseum', pos: 'up' }] }, b, 1);
report('Maryokutai: negates a Quick-Play Spell activated in the Damage Step', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Rush Recklessly'] }, { m: ['Maryokutai', 'Sangan'] });
  toBattle(g); declare(g, 'Vorse Raider', 'Sangan'); let used = false, inDmg = false, mar = false, marMain = false;
  run(g, g => {
    if (!used && g.prompt.p === 0 && g.prompt.type === 'respond' && g.inDmg && offered(g, 0, 'Rush Recklessly')) { used = true; inDmg = true; return [actKey(g, 'Rush Recklessly')]; }
    if (used && g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); if (o) return [o.key]; }
    if (offered(g, 1, 'Maryokutai')) { mar = true; return ['pass']; } return null;
  }, g => g.phase !== 'battle' || idleOf(0)(g) && used);
  const g2 = duel({ m: ['Vorse Raider'], hand: ['Rush Recklessly'] }, { m: ['Maryokutai'] }); toIdle(g2); E.act(g2, [actKey(g2, 'Rush Recklessly')]);
  run(g2, g => { if (offered(g, 1, 'Maryokutai')) { marMain = true; return ['pass']; } return null; }, idleOf(0));
  return { ok: inDmg && mar && marMain, msg: `Rush Recklessly activated in the Damage Step: ${inDmg}; Maryokutai offered: ${mar} (want true); in Main Phase 1: ${marMain} (control)` };
});
report('Manticore of Darkness: a face-down Beast on the field can be sent as its cost', () => {
  const mk = m => { const g = duel({ hand: ['Card Destruction'], m, deckTop: ['Manticore of Darkness', ...filler] }, { hand: ['Mystic Tomato'] }); return g; };
  // put Manticore in the GY this turn: discard it with Card Destruction from hand
  const play = m => { const g = duel({ hand: ['Card Destruction', 'Manticore of Darkness'], m }, { hand: ['Mystic Tomato'] }); toIdle(g); E.act(g, [actKey(g, 'Card Destruction')]); run(g, () => null, idleOf(0)); if (!zone(g, 0, 'gy').includes('Manticore of Darkness')) throw new Error('Manticore not in GY: ' + zone(g, 0, 'gy')); E.act(g, ['end']); let saw = false; run(g, g => { if (offered(g, 0, 'Manticore of Darkness')) { saw = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, idleOf(1)); return saw; };
  const down = play([{ n: 'Vorse Raider', pos: 'set' }]), up = play([{ n: 'Vorse Raider', pos: 'atk' }]);
  return { ok: down && up, msg: `End Phase effect offered with only a face-down Vorse Raider (Beast-Warrior): ${down} (want true); with it face-up: ${up} (control)` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-15.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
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
const ctrl = (g, n) => [0, 1].find(p => zone(g, p, 'm').includes(n));
const prefer = (...ns) => g => { const P = g.prompt; if (P.type === 'yesno') return ['y']; if (P.type === 'pick') { const o = P.opts.find(o => ns.includes(H.name(g, o.u))); if (o) return [o.key]; } return null; };
const wynn = (resp) => {
  const g = duel({ m: [{ n: 'Wynn the Wind Charmer', pos: 'set' }] }, { m: ['Blackwing - Gale the Whirlwind', 'Mystic Tomato'], st: [resp] });
  toIdle(g); const fs = g.prompt.opts.find(o => /^flip:/.test(o.key) && H.name(g, o.u) === 'Wynn the Wind Charmer'); if (!fs) throw new Error('no Flip Summon: ' + H.show(g));
  E.act(g, [fs.key]); let used = false;
  run(g, g => { const P = g.prompt;
    if (P.p === 0 && P.type === 'pick') { const o = P.opts.find(o => H.name(g, o.u) === 'Blackwing - Gale the Whirlwind'); if (o) return [o.key]; }
    if (P.p === 1 && P.type === 'respond' && !used && g.chain.length && offered(g, 1, resp)) { used = true; return [actKey(g, resp)]; }
    if (P.p === 1 && P.type === 'choose' && resp === 'Enemy Controller') { const o = P.opts.find(o => /control|Tribute/i.test(o.label)); if (o) return [o.key]; }
    if (P.p === 1 && P.type === 'pick') { const want = resp === 'Book of Moon' ? 'Blackwing - Gale the Whirlwind' : (P.text || '').match(/[Tt]ribute|[Rr]elease/) ? 'Mystic Tomato' : 'Wynn the Wind Charmer'; const o = P.opts.find(o => H.name(g, o.u) === want); if (o) return [o.key]; }
    return null; }, idleOf(0));
  return { used, gale: ctrl(g, 'Blackwing - Gale the Whirlwind'), wynn: ctrl(g, 'Wynn the Wind Charmer'), log: g.log.slice(-6).join(' / ') };
};
const rebirth = (decree) => {
  // Gaia Knight must be properly Synchro Summoned first, so it is Synchro Summoned on turn 1 and destroyed in battle
  const g = duel({ m: ['Junk Synchron', 'Sangan'], extra: ['Gaia Knight, the Force of Earth'], st: ['Wicked Rebirth', ...(decree ? ['Royal Decree'] : [])] }, { m: ['Dark Armed Dragon'] });
  toIdle(g); const sy = g.prompt.opts.find(o => H.name(g, o.u) === 'Gaia Knight, the Force of Earth'); if (!sy) throw new Error('no Synchro Summon: ' + H.show(g));
  E.act(g, [sy.key]); run(g, prefer('Junk Synchron', 'Sangan'), idleOf(0));
  if (!zone(g, 0, 'm').includes('Gaia Knight, the Force of Earth')) throw new Error('no Gaia Knight: ' + zone(g, 0, 'm') + ' ' + H.show(g));
  toBattle(g); declare(g, 'Gaia Knight, the Force of Earth', 'Dark Armed Dragon'); run(g, () => null, idleOf(0));
  E.act(g, ['endbp']); toIdle(g); E.act(g, ['end']); run(g, g => g.prompt.p === 1 && g.prompt.type === 'idle' ? ['end'] : null, g => idleOf(0)(g) && g.turnNo >= 3);
  if (!zone(g, 0, 'gy').includes('Gaia Knight, the Force of Earth')) throw new Error('Gaia not in GY: ' + zone(g, 0, 'gy'));
  E.act(g, [actKey(g, 'Wicked Rebirth')]); run(g, prefer('Gaia Knight, the Force of Earth'), idleOf(0));
  if (!zone(g, 0, 'm').includes('Gaia Knight, the Force of Earth')) throw new Error('Rebirth did not summon: ' + H.show(g));
  if (decree) { E.act(g, [actKey(g, 'Royal Decree')]); run(g, () => null, idleOf(0)); }
  toBattle(g); return !!g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Gaia Knight, the Force of Earth');
};
report('Backfire: an opponent’s FIRE monster you control is destroyed', () => {
  const g = duel({ hand: ['Brain Control'], st: [{ n: 'Backfire', pos: 'up' }] }, { m: ['Blazing Inpachi', 'Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Brain Control')]); run(g, prefer('Blazing Inpachi'), idleOf(0));
  if (ctrl(g, 'Blazing Inpachi') !== 0) return { ok: false, msg: 'Brain Control failed: ' + H.show(g) };
  toBattle(g); declare(g, 'Blazing Inpachi', 'Vorse Raider'); run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 7500, msg: `Inpachi in B GY ${zone(g, 1, 'gy').includes('Blazing Inpachi')}; A LP ${g.p[0].lp}; B LP ${g.p[1].lp} (want 7500)` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-16.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { const t = take[n]; delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u)) : [];
const pickFor = (p, ...ns) => g => { if (g.prompt.type !== 'pick' || g.prompt.p !== p) return null; const ks = ns.map(n => g.prompt.opts.find(o => H.name(g, o.u) === n)).filter(Boolean).map(o => o.key); return ks.length ? ks.slice(0, Math.max(g.prompt.max || 1, 1)) : null; };
const policy = (...fs) => g => { for (const f of fs) { const r = f(g); if (r) return r; } return null; };
const once = (p, n, when = () => true) => { let done = false; const f = g => { if (!done && g.prompt.p === p && offered(g, p, n) && when(g)) { done = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } return null; }; f.done = () => done; return f; };
report('Chain Destruction: still destroys the copies if the Summoned monster leaves the field in response', () => {
  const g = duel({ hand: ['Sangan'], st: ['Compulsory Evacuation Device'], deckTop: ['Sangan', 'Sangan', ...filler] }, { st: ['Chain Destruction'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Sangan')]); if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  const cd = once(1, 'Chain Destruction'), ced = once(0, 'Compulsory Evacuation Device', g => g.chain.length > 0);
  run(g, policy(cd, ced, pickFor(1, 'Sangan'), pickFor(0, 'Sangan')), g => idleOf(0)(g) && cd.done());
  const left = g.p[0].deck.filter(c => c && E.name(c) === 'Sangan').length + g.p[0].hand.filter(c => c && E.name(c) === 'Sangan').length;
  return { ok: cd.done() && ced.done() && left === 0, msg: `Chain Destruction used: ${cd.done()}; Compulsory chained: ${ced.done()}; Sangans left in A's hand+Deck: ${left} (want 0); A GY [${zone(g, 0, 'gy')}]` };
});
report('Big Shield Gardna: chain Book of Moon to a Spell targeting it, then it negates the Spell', () => {
  const g = duel({ hand: ['Tribute to the Doomed', 'Mystic Tomato'] }, { m: [{ n: 'Big Shield Gardna', pos: 'def' }], st: ['Book of Moon'] });
  toIdle(g); E.act(g, [actKey(g, 'Tribute to the Doomed')]);
  const bom = once(1, 'Book of Moon', g => g.chain.length > 0);
  run(g, policy(pickFor(0, 'Mystic Tomato'), pickFor(0, 'Big Shield Gardna'), bom, pickFor(1, 'Big Shield Gardna'), g => (g.prompt.p === 1 && offered(g, 1, 'Big Shield Gardna')) ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Big Shield Gardna')]) : null), idleOf(0));
  const c = g.p[1].m.find(c => c && E.name(c) === 'Big Shield Gardna');
  return { ok: bom.done() && !!c, msg: `Book of Moon chained: ${bom.done()}; Big Shield Gardna on the field: ${!!c} (want true, Tribute to the Doomed negated); B GY [${zone(g, 1, 'gy')}]` };
});
const burst = st => { const g = duel({ m: ['Blue-Eyes White Dragon'], hand: ['Burst Stream of Destruction'] }, { m: ['Vorse Raider'], hand: ['Sangan'], st: [st] });
  toIdle(g); E.act(g, [actKey(g, 'Burst Stream of Destruction')]); const t = once(1, st, g => g.chain.length > 0);
  run(g, policy(t, pickFor(1, 'Sangan')), idleOf(0)); const used = t.done(), vorse = zone(g, 1, 'm').includes('Vorse Raider');
  H.pick(g, /Battle/, 0); toIdle(g); const atk = g.prompt.opts.some(o => /^atk:/.test(o.key) && H.name(g, o.u) === 'Blue-Eyes White Dragon');
  return { used, vorse, atk }; };
BAD += bad;
}

/* ===== from card-rulings/edison-17.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { const t = take[n]; delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u)) : [];
const posOf = (g, p, n) => { const c = H.find(g, p, 'm', n); return c ? JSON.stringify({ pos: c.pos, fu: c.fu, faceup: c.faceup, up: c.up }) : 'gone'; };
const atkOf = (g, p, n) => { const c = H.find(g, p, 'm', n); return c ? (E.atk ? E.atk(g, c) : c.atk) : null; };
report('Dark-Eyes Illusionist: attacked face-down and destroyed, its effect doesn\'t activate', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Dark-Eyes Illusionist', pos: 'set' }] });
  toBattle(g); declare(g, 'Vorse Raider', null); let picked = false;
  const seen = run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 1) picked = true; return null; }, g => g.phase !== 'battle' || idleOf(0)(g) && !zone(g, 1, 'm').length);
  const logd = g.log.some(l => /Dark-Eyes/.test(l) && /activat|effect|target/i.test(l));
  return { ok: !picked && !logd, msg: `B asked to pick a target: ${picked}; log mentions its effect: ${logd} (want both false) :: ${g.log.filter(l => /Dark-Eyes/.test(l)).join(' / ').slice(0, 250)}` };
});
const ringAt = (g, target) => { toIdle(g); H.pick(g, /Battle/, 0); let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Ring of Destruction')) { used = true; return [actKey(g, 'Ring of Destruction')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1) { const o = g.prompt.opts.find(o => H.name(g, o.u) === target); if (o) return [o.key]; } return null; }, g => used && idleOf(0)(g)); return used; };
BAD += bad;
}

/* ===== from card-rulings/edison-21.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle0 = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n);
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n).key;
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 120)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => nm(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const toTurn = (g, n) => { for (let i = 0; i < 120 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; if (p.type === 'idle') E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key]); else E.act(g, dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };
const endBattle = g => run(g, null, g => idle0(g) && g.phase !== 'battle' && !/battle/i.test(String(g.phase)), 60);
report('Reasoning #5: can’t be activated after Scapegoat this turn', () => {
  const g = start(duel({ hand: ['Scapegoat', 'Reasoning'] }, {}));
  const ctl = offered(g, 0, 'Reasoning'); if (!ctl) return { ok: false, msg: 'control: Reasoning not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Scapegoat')]); run(g, null, idle0);
  const after = offered(g, 0, 'Reasoning');
  return { ok: !after, msg: `Reasoning offered before ${ctl}, after Scapegoat ${after} (want false)` };
});
const venusJinzo = withVenus => {
  const g = start(duel({ m: withVenus ? ['Splendid Venus'] : [], st: [{ n: 'Gravity Bind', pos: 'set' }] }, { m: ['Mystic Tomato'], hand: ['Jinzo'] }));
  E.act(g, [actKey(g, 'Gravity Bind')]); run(g, null, idle0);
  const up = names(g, 0, 'st').includes('Gravity Bind');
  toTurn(g, 2);
  const ns = opt(g, 'ns:', 'Jinzo'); if (!ns) throw new Error('no Jinzo summon ' + H.show(g));
  E.act(g, [ns.key]); run(g, g => { const p = g.prompt; if (p.type === 'pick') return pickPref(['Mystic Tomato'])(g); if (p.type === 'choose' && p.p === 1) { const o = p.opts.find(o => /atk|attack/i.test(o.label)); return o ? [o.key] : null; } return null; }, g => g.prompt.type === 'idle' && g.prompt.p === 1, 20);
  if (!names(g, 1, 'm').includes('Jinzo')) throw new Error('Jinzo not summoned ' + H.show(g));
  H.pick(g, /Battle/, 1); H.passUntil(g, p => p.type === 'idle' && p.p === 1);
  const can = g.prompt.opts.some(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Jinzo');
  return { up, can };
};
BAD += bad;
}

/* ===== from card-rulings/edison-23.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const take = (g, p, n, stop, picks = []) => { let took = false, seen = false; run(g, g => { if (offered(g, p, n)) { seen = true; if (!took) { took = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } if (took && g.prompt.type === 'pick' && g.prompt.p === p && picks.length) { const want = picks.shift(); const o = g.prompt.opts.find(o => H.name(g, o.u) === want); if (o) return [o.key]; } return null; }, stop); return { took, seen }; };
const watch = (g, p, n, stop) => { let seen = false; run(g, g => { if (offered(g, p, n)) { seen = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, stop); return seen; };
const h2o = ['Hydrogeddon', 'Hydrogeddon', 'Oxygeddon'];
report('Absolute End: activated during an attack, that attack becomes a direct attack', () => {
  const g = duel({ m: [{ n: 'Big Koala', pos: 'def' }], st: [{ n: 'Absolute End', pos: 'set' }] }, { m: ['Vorse Raider'] }, 1);
  toBattle(g, 1); declare(g, 'Vorse Raider', 'Big Koala');
  let used = false; run(g, g => { if (!used && offered(g, 0, 'Absolute End')) { used = true; return [actKey(g, 'Absolute End')]; } return null; }, idleOf(1));
  if (!used) return { ok: false, msg: 'Absolute End not offered at the attack' };
  return { ok: g.p[0].lp === 8000 - 1900 && zone(g, 0, 'm').includes('Big Koala'), msg: `A LP ${g.p[0].lp} (want 6100); A monsters [${zone(g, 0, 'm')}]` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-24.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const activate = (g, p, n, ...targets) => { toIdle(g, p); E.act(g, [actKey(g, n)]); for (const t of targets) if (g.prompt && g.prompt.type === 'pick') pickName(g, t); };
const atkOpts = g => g.prompt.opts.filter(o => o.key.startsWith('atk:')).map(o => `${H.name(g, o.u)}->${o.label}`);
const tribute = (g, n, ...ts) => { toIdle(g); E.act(g, [optKey(g, 'ns:', n)]); for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'idle'; i++) { if (g.prompt.type === 'pick' && g.prompt.opts.some(o => ts.includes(H.name(g, o.u)))) { const ks = g.prompt.opts.filter(o => ts.includes(H.name(g, o.u))).slice(0, Math.max(g.prompt.max || ts.length, 1)).map(o => o.key); E.act(g, ks); } else if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(o => /atk|attack/i.test(o.label)) || g.prompt.opts[0]; E.act(g, [o.key]); } else E.act(g, dflt(g)); } toIdle(g); };
const trooperOffered = g => { endTurn(g, 0); toIdle(g, 1); return offered(g, 1, 'Card Trooper'); };
report('Atomic Firefly: face-down when attacked, no damage', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Atomic Firefly', pos: 'set' }] });
  toBattle(g); const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Vorse Raider'); E.act(g, [o.key]);
  if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  run(g, () => null, idleOf(0));
  return { ok: g.p[0].lp === 8000 && zone(g, 1, 'gy').includes('Atomic Firefly'), msg: `A LP ${g.p[0].lp} (want 8000); Firefly in GY ${zone(g, 1, 'gy').includes('Atomic Firefly')}` };
});
const elmaBoard = () => ({ m: ['Vorse Raider'], hand: ['Butterfly Dagger - Elma', 'Pot of Greed'] });
const equipElma = g => { activate(g, 0, 'Butterfly Dagger - Elma', 'Vorse Raider'); run(g, () => null, idleOf(0)); if (!zone(g, 0, 'st').includes('Butterfly Dagger - Elma')) throw new Error('Elma not equipped: ' + H.show(g)); };
BAD += bad;
}

/* ===== from card-rulings/edison-25.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const attack = (g, who) => { toBattle(g); const a = opt(g, 'atk:', who); if (!a) throw new Error('no attack with ' + who + ': ' + H.show(g)); E.act(g, [a.key]); };
report('D.D. Crazy Beast #2: both destroyed at equal ATK, the other monster goes to the GY (not banished)', () => {
  const g = start(duel({ m: ['D.D. Crazy Beast'] }, { m: ['Mystic Tomato'] }));
  attack(g, 'D.D. Crazy Beast'); run(g, pickPref(['Mystic Tomato']), idle0);
  return { ok: names(g, 1, 'gy').includes('Mystic Tomato') && !names(g, 1, 'ban').includes('Mystic Tomato'), msg: `B GY ${names(g, 1, 'gy')}; B banished ${names(g, 1, 'ban')} (want Tomato in GY); A GY ${names(g, 0, 'gy')}` };
});
report('Cyber Raider #2: with no Equip Spell on the field its effect does not activate', () => {
  const g = start(duel({ hand: ['Cyber Raider'] }, {}));
  E.act(g, [opt(g, 'ns:', 'Cyber Raider').key]);
  let onChain = false; run(g, g => { if (g.chain.some(l => E.name(l.c) === 'Cyber Raider')) onChain = true; return null; }, idle0);
  const logged = g.log.some(l => /Cyber Raider/.test(l) && /activat/i.test(l));
  return { ok: !onChain && !logged, msg: `Cyber Raider effect on a chain ${onChain}; log mentions activation ${logged} (want false)` };
});
BAD += bad;
}

/* ===== from card-rulings/edison-29.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
const activate = (g, p, n, ...targets) => { toIdle(g, p); E.act(g, [actKey(g, n)]); for (const t of targets) if (g.prompt && g.prompt.type === 'pick') pickName(g, t); };
const atkOpts = g => g.prompt.opts.filter(o => o.key.startsWith('atk:')).map(o => `${H.name(g, o.u)}->${o.label}`);
const tribute = (g, n, ...ts) => { toIdle(g); E.act(g, [optKey(g, 'ns:', n)]); for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'idle'; i++) { if (g.prompt.type === 'pick' && g.prompt.opts.some(o => ts.includes(H.name(g, o.u)))) { const ks = g.prompt.opts.filter(o => ts.includes(H.name(g, o.u))).slice(0, Math.max(g.prompt.max || ts.length, 1)).map(o => o.key); E.act(g, ks); } else if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(o => /atk|attack/i.test(o.label)) || g.prompt.opts[0]; E.act(g, [o.key]); } else E.act(g, dflt(g)); } toIdle(g); };
const toMP2 = (g, p) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); const o = g.prompt.opts.find(o => o.key === 'endbp' || /Main Phase 2|End Battle/i.test(o.label)); if (!o) throw new Error('no end of Battle Phase: ' + H.show(g)); E.act(g, [o.key]); toIdle(g, p); };
const phaseName = g => String(g.phase);
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const toBattleP = (g, p) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); };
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
report('Nutrient Z: Kuriboh can\'t be chained to Nutrient Z', () => {
  const g = duel({ st: ['Nutrient Z'], hand: ['Kuriboh'] }, { m: ['Blue-Eyes White Dragon'] });
  endTurn(g, 0); toBattleP(g, 1); declare(g, 'Blue-Eyes White Dragon');
  let nz = false, kAfter = false;
  run(g, g => { if (offered(g, 0, 'Nutrient Z') && !nz) { nz = true; return [actKey(g, 'Nutrient Z')]; } if (g.chain.some(l => E.name(l.c) === 'Nutrient Z') && offered(g, 0, 'Kuriboh')) { kAfter = true; return ['pass']; } return null; }, g => g.winner != null || (g.prompt && g.prompt.type === 'idle' && g.prompt.p === 1));
  return { ok: nz && !kAfter, msg: `Nutrient Z activated: ${nz} (want true); Kuriboh offered in a chain to it: ${kAfter} (want false); A LP ${g.p[0].lp}` };
});
const moraleSetup = (spell) => { const g = duel({ m: ['Vorse Raider'], hand: ['Morale Boost', 'Big Bang Shot', spell] }, {});
  activate(g, 0, 'Morale Boost'); run(g, () => null, idleOf(0)); activate(g, 0, 'Big Bang Shot', 'Vorse Raider'); run(g, () => null, idleOf(0)); return g; };
BAD += bad;
}

/* ===== from card-rulings/edison-30.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle0 = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const settled0 = g => idle0(g) && g.chain.length === 0;
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n); if (!o) throw new Error('no activation of ' + n + ': ' + H.show(g)); return o.key; };
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 200)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = (g, p = 0) => { H.passUntil(g, q => q.type === 'idle' && q.p === p); H.pick(g, /Battle/, p); H.passUntil(g, q => q.type === 'idle' && q.p === p); };
const attack = (g, who) => { const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === who); if (!a) throw new Error('no attack for ' + who + ' ' + H.show(g)); E.act(g, [a.key]); };
const endTurn = g => { for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'end')); i++) E.act(g, dflt(g)); E.act(g, ['end']); };
const toTurn = (g, n, policy) => { for (let i = 0; i < 150 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; const pol = policy && policy(g); if (pol) { E.act(g, pol); continue; } if (p.type === 'idle' && g.turnNo < n) E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts.find(o => o.key === 'endbp') ? 'endbp' : p.opts[0].key]); else E.act(g, dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };
const yesFor = (p, n) => g => { const P = g.prompt; if (P.p !== p) return null; if (P.type === 'yesno' && (P.text || '').includes(n)) return ['y']; if (P.type === 'respond' && offered(g, p, n)) return [actKey(g, n)]; return null; };
const atkOf = (g, p, n) => { const c = g.p[p].m.find(c => c && E.name(c) === n); return c ? E.atk ? E.atk(g, c) : (c.atk ?? c.a) : null; };
const frog = pos => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Poison Draw Frog', pos }] });
  toBattle(g); attack(g, 'Vorse Raider');
  const before = g.p[1].hand.length;
  run(g, g => g.prompt.p === 1 && g.prompt.type === 'yesno' ? ['y'] : (g.prompt.p === 1 && offered(g, 1, 'Poison Draw Frog') ? [actKey(g, 'Poison Draw Frog')] : null), idle0, 40);
  return { drew: g.p[1].hand.length - before, gy: names(g, 1, 'gy') };
};
const destructionOffered = protector => {
  const g = start(duel({ m: protector ? ['Protector of the Sanctuary'] : [], hand: ['Card Destruction', 'Mystic Tomato'] }, { hand: ['Mystic Tomato', 'Mystic Tomato'] }));
  return !!opt(g, 'a:', 'Card Destruction') || offered(g, 0, 'Card Destruction');
};
const sasuke = use => {
  const g = start(duel({ m: ['Sasuke Samurai #2'], st: ['Mystical Space Typhoon'] }, { st: ['Dust Tornado'] }));
  if (use) { E.act(g, [actKey(g, 'Sasuke Samurai #2')]); run(g, null, settled0, 20); }
  const phases = new Set(); let lpPaid = g.p[0].lp;
  for (let i = 0; i < 80 && g.prompt && g.turnNo === 1; i++) {
    if (offered(g, 1, 'Dust Tornado')) phases.add(String(g.phase));
    const p = g.prompt; E.act(g, p.type === 'idle' ? [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key] : dflt(g));
  }
  return { phases: [...phases], lp: lpPaid };
};
report('Sasuke Samurai #2 control: without its effect, B can activate Dust Tornado in A’s End Phase', () => {
  const r = sasuke(false); const end = r.phases.some(p => /end/i.test(p));
  return { ok: end, msg: `Dust Tornado offered in phases [${r.phases}] (want an End Phase among them)` };
});
report('Sasuke Samurai #2 #4: the lock ends when the End Phase starts, so B can activate a Trap during the rest of the End Phase', () => {
  const r = sasuke(true); const end = r.phases.some(p => /end/i.test(p)), early = r.phases.some(p => !/end/i.test(p));
  return { ok: end && !early && r.lp === 7200, msg: `A paid 800 (LP ${r.lp}); Dust Tornado offered in phases [${r.phases}] (want only the End Phase)` };
});
const denial = chain => {
  const g = start(duel({ m: ['Vorse Raider'], st: ['Ruthless Denial', 'Mystical Space Typhoon'] }, { hand: ['Mystic Tomato'], st: chain ? ['Raigeki Break'] : [] }));
  E.act(g, [actKey(g, 'Ruthless Denial')]);
  let rb = false;
  run(g, g => { if (chain && g.prompt.p === 1 && g.chain.some(l => l && l.c && E.name(l.c) === 'Ruthless Denial') && offered(g, 1, 'Raigeki Break')) { rb = true; return [actKey(g, 'Raigeki Break')]; } return pickPref(['Vorse Raider', 'Mystic Tomato', 'Mystical Space Typhoon'])(g) && (g.prompt.p === 0 ? pickPref(['Vorse Raider'])(g) : pickPref(['Mystic Tomato', 'Mystical Space Typhoon'])(g)); }, settled0, 40);
  return { rb, aliveA: names(g, 0, 'm').includes('Vorse Raider'), bGy: names(g, 1, 'gy'), aGy: names(g, 0, 'gy') };
};
report('Secret Pass to the Treasures #3: it cannot be activated on the very first turn', () => {
  const g = start(duel({ m: ['Sangan'], hand: ['Secret Pass to the Treasures'] }, { m: ['Vorse Raider'] }));
  const o = offered(g, 0, 'Secret Pass to the Treasures') || !!opt(g, 'a:', 'Secret Pass to the Treasures');
  return { ok: !o, msg: `Secret Pass offered on turn 1 ${o} (want false)` };
});
const secretPass = boost => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Sangan'], hand: boost ? ['Secret Pass to the Treasures', 'Rush Recklessly'] : ['Secret Pass to the Treasures'] });
  start(g); endTurn(g); toTurn(g, 2);
  E.act(g, [actKey(g, 'Secret Pass to the Treasures')]); toTurn(g, 2, pickPref(['Sangan']));
  if (boost) { E.act(g, [actKey(g, 'Rush Recklessly')]); toTurn(g, 2, pickPref(['Sangan'])); }
  toBattle(g, 1);
  const atks = g.prompt.opts.filter(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Sangan');
  const direct = atks.some(o => /direct/i.test(o.label) || /direct/i.test(o.key));
  return { direct, labels: atks.map(o => `${o.key}=${o.label}`).join(' | '), atk: atkOf(g, 1, 'Sangan') };
};
report('Secret Pass to the Treasures #1: once the selected monster’s ATK rises above 1000 (Rush Recklessly), it cannot attack directly', () => {
  const r = secretPass(true); return { ok: !r.direct, msg: `Sangan ATK ${r.atk}; direct attack offered ${r.direct} (want false); options ${r.labels}` };
});
report('Recycle #1: it can be used more than once in the same Standby Phase while you meet the condition', () => {
  const g = duel({}, { st: [{ n: 'Recycle', pos: 'up' }], gy: ['Mystical Space Typhoon', 'Dust Tornado'] });
  start(g); endTurn(g);
  let used = 0;
  toTurn(g, 2, g => { const r = yesFor(1, 'Recycle')(g); if (r) { used++; return r; } return null; });
  const left = names(g, 1, 'gy').filter(n => n !== 'Recycle');
  return { ok: used >= 2, msg: `Recycle used ${used} times in B's Standby Phase (want 2); B GY left ${left}; B LP ${g.p[1].lp}` };
});
const revenge = icarus => {
  const g = start(duel({ m: ['Vorse Raider'], st: ['Remote Revenge', 'Mystical Space Typhoon'] }, { m: icarus ? ['Harpie Lady', 'Giant Rat'] : ['Giant Rat'], hand: icarus ? [] : ['Mystic Tomato'], st: [icarus ? 'Icarus Attack' : 'Raigeki Break'] }));
  const trap = icarus ? 'Icarus Attack' : 'Raigeki Break';
  let used = false, saw = false;
  H.pick(g, /Battle/, 0);
  run(g, g => {
    const P = g.prompt;
    if (!used && P.p === 1 && offered(g, 1, trap)) { used = true; return [actKey(g, trap)]; }
    if (used && P.p === 0 && g.chain.some(l => l && l.c && E.name(l.c) === trap) && offered(g, 0, 'Remote Revenge')) saw = true;
    if (P.type === 'pick' && P.p === 1) return pickPref(/[Tt]ribute|[Rr]elease/.test(P.text || '') ? ['Harpie Lady'] : ['Vorse Raider', 'Mystical Space Typhoon', 'Mystic Tomato'])(g);
    return null;
  }, g => saw || (used && settled0(g)), 50);
  return { used, saw };
};
BAD += bad;
}

/* ===== from card-rulings/edison-31.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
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
BAD += bad;
}

/* ===== from edison-open-items.mjs ===== */
{
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0, yv = 4) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const drive = (g, stop, each = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (each(g) === 'acted') continue; const p = g.prompt; if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); } };
const idle0 = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const attack = (g, a, d) => { H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'atk', a)]); if (g.prompt && g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === d).key]); };
report('Penumbral Soldier Lady: her +1000 against a LIGHT monster goes on a chain the opponent can answer', () => {
  const g = duel({ m: ['Penumbral Soldier Lady'] }, { m: ['Airknight Parshath'], st: [{ n: 'Rush Recklessly', pos: 'set' }] });   // B holds a Damage Step card, so B gets a window
  attack(g, 'Penumbral Soldier Lady', 'Airknight Parshath');
  let onChain = false, oppAsked = false, atkSeen = 0; const seen = [];
  drive(g, idle0, g => { if (g.chain.some(l => E.name(l.c) === 'Penumbral Soldier Lady')) { onChain = true; if (g.prompt.p === 1 && g.prompt.type === 'respond') oppAsked = true; }
    seen.push(H.show(g).slice(0, 120) + ' chain=' + g.chain.map(l => E.name(l.c)));
    const c = H.find(g, 0, 'm', 'Penumbral Soldier Lady'); if (c) atkSeen = Math.max(atkSeen, E.atk(g, c)); });
  const lady = H.find(g, 0, 'm', 'Penumbral Soldier Lady');
  onChain = onChain || g.log.some(l => /activated Penumbral Soldier Lady's effect/.test(l));
  // Goat: checked as an activation in the log; the Goat Damage Step gives B no window for a Set Rush Recklessly here
  const ok = onChain && g.p[1].lp === 6800 && lady && E.atk(g, lady) === 2100 && names(g, 1, 'gy').includes('Airknight Parshath');
  return { ok, msg: `on a chain ${onChain}, B could respond ${oppAsked}, B LP ${g.p[1].lp} (want 6800: 3100 against 1900), ATK after ${lady ? E.atk(g, lady) : 'gone'} (want 2100), B GY ${names(g, 1, 'gy')}` + (process.env.DEBUG ? '\n' + seen.join('\n') + '\nLOG ' + g.log.slice(-12).join(' / ') : '') };
});
report('Penumbral Soldier Lady: boost also when she is attacked on the opponent\'s turn', () => {
  const g = duel({ m: ['Airknight Parshath'] }, { m: ['Penumbral Soldier Lady'] });
  attack(g, 'Airknight Parshath', 'Penumbral Soldier Lady');
  drive(g, idle0);
  return { ok: names(g, 0, 'gy').includes('Airknight Parshath') && !names(g, 1, 'gy').includes('Penumbral Soldier Lady'), msg: `A GY ${names(g, 0, 'gy')}, B GY ${names(g, 1, 'gy')} (want Airknight Parshath destroyed, Lady safe)` };
});
const playA = (g, onIdle, onAsk = () => false, n = 300) => {
  for (let i = 0; i < n && g.prompt && !g.winner; i++) {
    const p = g.prompt;
    if (p.p === 0 && onAsk(g)) continue;
    if (p.type === 'idle') { if (p.p === 1) { E.act(g, [(p.opts.find(o => o.key === 'end') || p.opts.find(o => o.key === 'endbp') || p.opts[p.opts.length - 1]).key]); continue; } if (onIdle(g) === false) return; continue; }
    if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]);
  }
};
const endTurn = g => E.act(g, [(g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => o.key === 'endbp')).key]);
function lucius(target, bExtra = {}, aExtra = {}) {
  const g = duel({ m: ['Dark Lucius LV4'], deckTop: ['Mystic Tomato', 'Dark Lucius LV6', 'Dark Lucius LV8', ...filler], ...aExtra }, { m: ['Card Trooper', target], ...bExtra });
  let stage = 0, lv8 = false; const trail = [];
  playA(g, g => {
    if (g.turnNo >= 5) return false;
    const atk = n => { const o = g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === n); return o; };
    if (stage === 0) { if (g.phase === 'main1') { H.pick(g, /Battle/, 0); return; } const o = atk('Dark Lucius LV4'); if (o) { E.act(g, [o.key]); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(x => H.name(g, x.u) === 'Card Trooper').key]); stage = 1; return; } }
    if (stage === 2) { if (g.phase === 'main1') { if (aExtra.beforeAttack && aExtra.beforeAttack(g)) return; H.pick(g, /Battle/, 0); return; } const o = atk('Dark Lucius LV6'); if (o) { E.act(g, [o.key]); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(x => H.name(g, x.u) === target).key]); stage = 3; return; } }
    if (stage === 3 && aExtra.afterBattle && g.phase === 'main2' && aExtra.afterBattle(g)) return;
    endTurn(g);
  }, g => {
    const o = g.prompt.opts.find(o => o.kind === 'act' && /^Dark Lucius LV[46]$/.test(H.name(g, o.u)));
    const yn = g.prompt.type === 'yesno' && /Dark Lucius/.test(g.prompt.text || '');
    if (!o && !yn) { if (g.prompt.type === 'pick' && g.prompt.opts.some(x => /Dark Lucius LV6/.test(H.name(g, x.u)))) { E.act(g, [g.prompt.opts.find(x => H.name(g, x.u) === 'Dark Lucius LV6').key]); return true; } return false; }
    const who = o ? H.name(g, o.u) : (H.find(g, 0, 'm', 'Dark Lucius LV6') ? 'Dark Lucius LV6' : 'Dark Lucius LV4');
    trail.push(`t${g.turnNo} ${who}`);
    if (who === 'Dark Lucius LV4' && stage === 1) { E.act(g, [o ? o.key : 'y']); stage = 2; return true; }
    if (who === 'Dark Lucius LV6' && g.turnNo === 5) { lv8 = true; E.act(g, [o ? 'pass' : 'n']); return true; }
    E.act(g, [o ? 'pass' : 'n']); return true;
  });
  return { lv8, stage, g, trail, gy: names(g, 1, 'gy') };
}
const lmsg = r => `LV8 offered ${r.lv8}, reached step ${r.stage}/3, B GY ${r.gy}, asked ${r.trail}`;
const approach = (pos) => {
  const g = duel({ hand: ['Darkness Approaches', 'Mystic Tomato', 'Sangan'] }, { m: [{ n: 'Vorse Raider', pos }] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => /^a:/.test(o.key) && H.name(g, o.u) === 'Darkness Approaches'); if (!o) throw new Error('Darkness Approaches not offered: ' + H.show(g));
  E.act(g, [o.key]); const vr = g.p[1].m.find(Boolean).u;
  drive(g, idle0, g => { const p = g.prompt; if (p.type === 'pick' && p.p === 0 && p.opts.some(x => x.u === vr)) { E.act(g, [p.opts.find(x => x.u === vr).key]); return 'acted'; } });
  return { g, c: g.p[1].m.find(c => c && c.u === vr) };
};
BAD += bad;
}

console.log(`goat-from-edison: ${BAD} FAIL`);
if (BAD) process.exit(1);