// Edison card rulings, batch 08 (play/.audit/edison-rules/batch-08.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-08.md.
//   node play/engine-ygo/tests/card-rulings/edison-08.mjs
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

const toBattle1 = g => { toIdle(g, 1); H.pick(g, /Battle/, 1); toIdle(g, 1); };

// Nightmare Wheel: can target a face-down monster; stays on the field when its target is flipped face-down
report('Nightmare Wheel can target a face-down monster', () => {
  const g = duel({ st: ['Nightmare Wheel'] }, { m: [{ n: 'Mystic Tomato', pos: 'set' }, 'Vorse Raider'] });
  toIdle(g); if (!offered(g, 0, 'Nightmare Wheel')) return { ok: false, msg: 'Wheel not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Nightmare Wheel')]);
  if (g.prompt.type !== 'pick') return { ok: false, msg: 'no target pick: ' + H.show(g) };
  const names = g.prompt.opts.map(o => H.name(g, o.u));
  return { ok: names.includes('Mystic Tomato') && names.includes('Vorse Raider'), msg: `targets offered [${names}] (want the Set Tomato and Vorse)` };
});
report('Nightmare Wheel stays when its target is flipped face-down by Book of Moon', () => {
  const g = duel({ st: ['Nightmare Wheel', 'Book of Moon'] }, { m: ['Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Nightmare Wheel')]); if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider'); run(g, () => null, idleOf(0));
  const on1 = zone(g, 0, 'st').includes('Nightmare Wheel');
  E.act(g, [actKey(g, 'Book of Moon')]); if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider'); run(g, () => null, idleOf(0));
  const fd = g.p[1].m.find(c => c && E.name(c) === 'Vorse Raider');
  return { ok: on1 && fd && zone(g, 0, 'st').includes('Nightmare Wheel'), msg: `Wheel on after activation ${on1}; Vorse on field ${!!fd}; A S/T after Book [${zone(g, 0, 'st')}], A GY [${zone(g, 0, 'gy')}] (want Wheel still on the field)` };
});

// A Cat of Ill Omen: with Necrovalley face-up but negated by Imperial Order, the Trap can still go to the hand
const catTest = (io) => {
  const g = duel({ m: [{ n: 'A Cat of Ill Omen', pos: 'set' }], fz: 'Necrovalley', deckTop: ['Trap Hole', ...filler] }, { m: ['Vorse Raider'], st: io ? [{ n: 'Imperial Order', pos: 'up' }] : [] }, 1);
  toBattle1(g); declare(g, 'Vorse Raider'); let asked = false;
  run(g, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { asked = true; return ['y']; } if (g.prompt.p === 0 && g.prompt.type === 'pick') { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Trap Hole'); return [o ? o.key : g.prompt.opts[0].key]; } return null; }, g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 1 && !g.chain.length, 60);
  return { asked, hand: zone(g, 0, 'hand') };
};
report('A Cat of Ill Omen: Necrovalley negated by Imperial Order still lets the Trap go to the hand', () => {
  const c = catTest(false), t = catTest(true);
  return { ok: c.hand.includes('Trap Hole') && t.hand.includes('Trap Hole'), msg: `control (no Order) hand [${c.hand}] asked ${c.asked}; with Imperial Order hand [${t.hand}] asked ${t.asked} (want Trap Hole in hand both times)` };
});

// Allure Queen LV3: Book of Moon chained to its equip effect -> the target is destroyed, the Queen stays face-down
report('Allure Queen LV3 flipped face-down by a chained Book of Moon: the target is destroyed', () => {
  const g = duel({ m: ['Allure Queen LV3'] }, { m: ['Sangan'], st: ['Book of Moon'] });
  toIdle(g); E.act(g, [actKey(g, 'Allure Queen LV3')]); if (g.prompt.type === 'pick') pickName(g, 'Sangan');
  let bom = false;
  run(g, g => { if (!bom && offered(g, 1, 'Book of Moon')) { bom = true; return [actKey(g, 'Book of Moon')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1 && bom) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Allure Queen LV3'); if (o) return [o.key]; } return null; }, idleOf(0));
  return { ok: bom && zone(g, 1, 'gy').includes('Sangan') && zone(g, 0, 'm').includes('Allure Queen LV3'), msg: `Book chained ${bom}; B GY [${zone(g, 1, 'gy')}], B field [${zone(g, 1, 'm')}]; A field [${zone(g, 0, 'm')}], A GY [${zone(g, 0, 'gy')}], A S/T [${zone(g, 0, 'st')}] (want Sangan in B GY, Queen on A field)` };
});

// Fake Trap chained to Heavy Storm: Traps protected, Spells still destroyed
report('Fake Trap vs Heavy Storm: Mirror Force stays, the Set Spell is destroyed', () => {
  const g = duel({ hand: ['Heavy Storm'] }, { st: ['Fake Trap', 'Mirror Force', 'Mystical Space Typhoon'] });
  toIdle(g); E.act(g, [actKey(g, 'Heavy Storm')]); let ft = false;
  run(g, g => { if (!ft && offered(g, 1, 'Fake Trap')) { ft = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Fake Trap')]; } return null; }, idleOf(0));
  return { ok: ft && zone(g, 1, 'st').includes('Mirror Force') && zone(g, 1, 'gy').includes('Mystical Space Typhoon') && zone(g, 1, 'gy').includes('Fake Trap'), msg: `Fake Trap used ${ft}; B S/T [${zone(g, 1, 'st')}], B GY [${zone(g, 1, 'gy')}]` };
});

// Ancient Gear Engineer: a Trap that targets it can be activated but is negated and destroyed
report('Ancient Gear Engineer targeted by Compulsory Evacuation Device: negated and destroyed', () => {
  const g = duel({ m: ['Ancient Gear Engineer'] }, { st: ['Compulsory Evacuation Device'] }, 1);
  toIdle(g, 1); if (!offered(g, 1, 'Compulsory Evacuation Device')) return { ok: false, msg: 'CED not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Compulsory Evacuation Device')]); if (g.prompt.type === 'pick') pickName(g, 'Ancient Gear Engineer');
  run(g, () => null, idleOf(1));
  return { ok: zone(g, 0, 'm').includes('Ancient Gear Engineer') && zone(g, 1, 'gy').includes('Compulsory Evacuation Device'), msg: `A field [${zone(g, 0, 'm')}], A hand [${zone(g, 0, 'hand')}]; B GY [${zone(g, 1, 'gy')}]` };
});

// XX-Saber Fulhelmknight: negates an attack only once while face-up
report('XX-Saber Fulhelmknight negates one attack, not a second one', () => {
  const g = duel({ m: [{ n: 'XX-Saber Fulhelmknight', pos: 'def' }] }, { m: ['Vorse Raider', 'Dark Grepher'] }, 1);
  toBattle1(g); declare(g, 'Vorse Raider', 'XX-Saber Fulhelmknight'); let first = false;
  run(g, g => { if (offered(g, 0, 'XX-Saber Fulhelmknight')) { first = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'XX-Saber Fulhelmknight')]; } return null; }, idleOf(1));
  const lp1 = g.p[0].lp, alive1 = zone(g, 0, 'm').includes('XX-Saber Fulhelmknight');
  declare(g, 'Dark Grepher', 'XX-Saber Fulhelmknight'); let second = false;
  run(g, g => { if (offered(g, 0, 'XX-Saber Fulhelmknight')) { second = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, idleOf(1));
  return { ok: first && alive1 && !second, msg: `1st attack: offered ${first}, Fulhelm alive ${alive1}; 2nd attack offered ${second} (want false)` };
});

// A Feather of the Phoenix: the card discarded for the cost can be the target
report('A Feather of the Phoenix can target the card it discarded', () => {
  const g = duel({ hand: ['A Feather of the Phoenix', 'Vorse Raider'], gy: ['Mystic Tomato'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'A Feather of the Phoenix')]);
  let names = null;
  run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { const ns = g.prompt.opts.map(o => H.name(g, o.u)); if (ns.includes('Mystic Tomato') && !names) { names = ns; const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); return [(o || g.prompt.opts[0]).key]; } const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); return [(o || g.prompt.opts[0]).key]; } return null; }, idleOf(0));
  const top = E.name(g.p[0].deck[g.p[0].deck.length - 1]) + '|' + E.name(g.p[0].deck[0]);
  return { ok: !!names && names.includes('Vorse Raider'), msg: `targets [${names}] (want Vorse among them); deck ends ${top}` };
});

// Double Snare can be activated against Jinzo and destroys it
report('Double Snare destroys Jinzo', () => {
  const g = duel({ st: ['Double Snare'], hand: ['Mystic Tomato'] }, { m: ['Jinzo'] });
  toIdle(g); if (!offered(g, 0, 'Double Snare')) return { ok: false, msg: 'Double Snare not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Double Snare')]); if (g.prompt.type === 'pick') pickName(g, 'Jinzo'); run(g, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Jinzo'), msg: `B GY [${zone(g, 1, 'gy')}], B field [${zone(g, 1, 'm')}]` };
});

// Archlord Zerato: the effect can be activated (cost paid) without The Sanctuary in the Sky; it just does nothing
report('Archlord Zerato can activate its effect without The Sanctuary in the Sky', () => {
  const g = duel({ m: ['Archlord Zerato'], hand: ['Lyla, Lightsworn Sorceress'], fz: 'The Sanctuary in the Sky' }, { m: ['Vorse Raider'] });
  toIdle(g); const ctl = offered(g, 0, 'Archlord Zerato');
  const g2 = duel({ m: ['Archlord Zerato'], hand: ['Lyla, Lightsworn Sorceress'] }, { m: ['Vorse Raider'] });
  toIdle(g2); const no = offered(g2, 0, 'Archlord Zerato');
  return { ok: ctl && no, msg: `with Sanctuary offered ${ctl} (control); without Sanctuary offered ${no} (ruling: true)` };
});

console.log(`\n${good} passed, ${bad} failed`);
