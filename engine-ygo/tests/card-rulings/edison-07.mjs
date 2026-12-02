// Edison card rulings, batch 07 (play/.audit/edison-rules/batch-07.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-07.md.
//   node play/engine-ygo/tests/card-rulings/edison-07.mjs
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
const lp = (g, p) => g.p[p].lp;
const summon = (g, n, p = 0) => { toIdle(g, p); E.act(g, [optKey(g, 'ns:', n)]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); };

// ---------- Neo-Spacian Glow Moss ----------
report('Glow Moss: attacked face-up it triggers; attacked face-down it does not', () => {
  const up = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Neo-Spacian Glow Moss', pos: 'atk' }] });
  toBattle(up); declare(up, 'Vorse Raider', 'Glow Moss'); run(up, () => null, idleOf(0)); const a = up.log.some(l => /activated Neo-Spacian Glow Moss/.test(l));
  const dn = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Neo-Spacian Glow Moss', pos: 'set' }] });
  toBattle(dn); declare(dn, 'Vorse Raider'); run(dn, () => null, idleOf(0)); const b = dn.log.some(l => /activated Neo-Spacian Glow Moss/.test(l));
  return { ok: a && !b, msg: `face-up trigger ${a} (want true); face-down trigger ${b} (want false)` };
});

// ---------- Convert Contact ----------
report('Convert Contact: needs 3+ cards in the Deck', () => {
  const two = duel({ hand: ['Convert Contact', 'Neo-Spacian Air Hummingbird'], deckTop: ['Neo-Spacian Dark Panther', 'Mystic Tomato'] }, {});
  toIdle(two); const a = offered(two, 0, 'Convert Contact');
  const three = duel({ hand: ['Convert Contact', 'Neo-Spacian Air Hummingbird'], deckTop: ['Neo-Spacian Dark Panther', 'Mystic Tomato', 'Mystic Tomato'] }, {});
  toIdle(three); const b = offered(three, 0, 'Convert Contact');
  return { ok: !a && b, msg: `2-card Deck offered ${a} (want false); 3-card Deck offered ${b} (want true)` };
});

// ---------- Gallis the Star Beast ----------
report('Gallis: cannot activate under Vanity\'s Fiend; can under Macro Cosmos', () => {
  const c = duel({ hand: ['Gallis the Star Beast'] }, {}); toIdle(c); const ctl = offered(c, 0, 'Gallis the Star Beast');
  const v = duel({ hand: ['Gallis the Star Beast'] }, { m: ['Vanity\'s Fiend'] }); toIdle(v); const vf = offered(v, 0, 'Gallis the Star Beast');
  const m = duel({ hand: ['Gallis the Star Beast'], st: [{ n: 'Macro Cosmos', pos: 'up' }] }, {}); toIdle(m); const mc = offered(m, 0, 'Gallis the Star Beast');
  return { ok: ctl && !vf && mc, msg: `control ${ctl}; under Vanity's Fiend ${vf} (want false); under Macro Cosmos ${mc} (want true)` };
});

// ---------- The End of Anubis ----------
report('The End of Anubis: Mystic Tomato\'s Graveyard trigger is negated', () => {
  const g = duel({ m: ['Vorse Raider', 'The End of Anubis'] }, { m: ['Mystic Tomato'], deckTop: ['Sangan', ...filler] });
  toBattle(g); declare(g, 'Vorse Raider', 'Mystic Tomato');
  run(g, g => g.prompt.p === 1 && g.prompt.type === 'yesno' ? ['y'] : offered(g, 1, 'Mystic Tomato') ? [actKey(g, 'Mystic Tomato')] : null, idleOf(0));
  const b = zone(g, 1, 'm');
  return { ok: b.length === 0, msg: `B's monsters after the battle [${b}] (want none)` };
});

// ---------- Morphtronic Celfon / Remoten (Skill Drain, no target) ----------
report('Morphtronic Celfon: Attack Position effect not usable under Skill Drain', () => {
  const c = duel({ m: [{ n: 'Morphtronic Celfon', pos: 'atk' }], deckTop: ['Morphtronic Remoten', ...filler] }, {}); toIdle(c); const ctl = offered(c, 0, 'Morphtronic Celfon');
  const s = duel({ m: [{ n: 'Morphtronic Celfon', pos: 'atk' }], st: [{ n: 'Skill Drain', pos: 'up' }], deckTop: ['Morphtronic Remoten', ...filler] }, {}); toIdle(s); const sd = offered(s, 0, 'Morphtronic Celfon');
  return { ok: ctl && !sd, msg: `control ${ctl}; under Skill Drain ${sd} (want false)` };
});
report('Morphtronic Remoten: Defense Position effect needs a Morphtronic in the Graveyard', () => {
  const c = duel({ m: [{ n: 'Morphtronic Remoten', pos: 'def' }], hand: ['Morphtronic Celfon'], gy: ['Morphtronic Celfon'] }, {}); toIdle(c); const ctl = offered(c, 0, 'Morphtronic Remoten');
  const n = duel({ m: [{ n: 'Morphtronic Remoten', pos: 'def' }], hand: ['Morphtronic Celfon'] }, {}); toIdle(n); const no = offered(n, 0, 'Morphtronic Remoten');
  return { ok: ctl && !no, msg: `with Celfon in GY ${ctl}; empty GY ${no} (want false)` };
});
report('Morphtronic Remoten: under Macro Cosmos the Defense effect can be used but adds nothing', () => {
  const g = duel({ m: [{ n: 'Morphtronic Remoten', pos: 'def' }], hand: ['Morphtronic Celfon'], gy: ['Morphtronic Celfon'], st: [{ n: 'Macro Cosmos', pos: 'up' }] }, {}); toIdle(g);
  if (!offered(g, 0, 'Morphtronic Remoten')) return { ok: false, msg: 'Remoten Defense effect not offered under Macro Cosmos: ' + H.show(g) };
  E.act(g, [actKey(g, 'Morphtronic Remoten')]); run(g, () => null, idleOf(0));
  return { ok: !zone(g, 0, 'hand').includes('Morphtronic Celfon') && zone(g, 0, 'ban').includes('Morphtronic Celfon'), msg: `A hand [${zone(g, 0, 'hand')}] (want no Celfon); banished [${zone(g, 0, 'ban')}] (want Celfon)` };
});
report('Morphtronic Remoten: D.D. Crow on the targeted Graveyard monster stops the search', () => {
  const g = duel({ m: [{ n: 'Morphtronic Remoten', pos: 'atk' }], gy: ['Morphtronic Celfon'], deckTop: ['Morphtronic Celfon', ...filler] }, { hand: ['D.D. Crow'] });
  toIdle(g); E.act(g, [actKey(g, 'Morphtronic Remoten')]); let crow = false;
  const seen = run(g, g => { if (!crow && offered(g, 1, 'D.D. Crow')) { crow = true; return [actKey(g, 'D.D. Crow')]; } return null; }, idleOf(0));
  return { ok: crow && !zone(g, 0, 'hand').includes('Morphtronic Celfon'), msg: `Crow chained ${crow}; A hand [${zone(g, 0, 'hand')}] (want no Celfon); ban [${zone(g, 0, 'ban')}]` };
});

// ---------- Machine Duplication ----------
report('Machine Duplication: target flipped face-down by Book of Moon still Summons from the Deck', () => {
  const g = duel({ m: [{ n: 'Morphtronic Celfon', pos: 'atk' }], st: ['Machine Duplication'], deckTop: ['Morphtronic Celfon', 'Morphtronic Celfon', ...filler] }, { st: ['Book of Moon'] });
  toIdle(g); E.act(g, [actKey(g, 'Machine Duplication')]); let bom = false;
  run(g, g => { if (!bom && offered(g, 1, 'Book of Moon')) { bom = true; return [actKey(g, 'Book of Moon')]; } if (g.prompt.type === 'pick' && g.prompt.p === 0) return g.prompt.opts.slice(0, g.prompt.max || 2).map(o => o.key); return null; }, idleOf(0));
  const n = zone(g, 0, 'm').filter(x => x === 'Morphtronic Celfon').length;
  return { ok: bom && n === 3, msg: `Book of Moon chained ${bom}; Celfons on field ${n} (want 3)` };
});

// ---------- G.B. Hunter ----------
report('G.B. Hunter: De-Synchro cannot be activated', () => {
  const c = duel({ hand: ['De-Synchro'], m: ['Gaia Knight, the Force of Earth'] }, {}); toIdle(c); const ctl = offered(c, 0, 'De-Synchro');
  const h = duel({ hand: ['De-Synchro'], m: ['Gaia Knight, the Force of Earth'] }, { m: ['G.B. Hunter'] }); toIdle(h); const gb = offered(h, 0, 'De-Synchro');
  return { ok: ctl && !gb, msg: `control ${ctl}; with G.B. Hunter ${gb} (want false)` };
});

// ---------- Morphtronic Forcefield ----------
const ff = (opp, mine = {}) => { const g = duel({ hand: [opp] }, { m: [{ n: 'Morphtronic Celfon', pos: 'atk' }], st: ['Morphtronic Forcefield'], deckTop: ['Morphtronic Remoten', ...filler], ...mine }); toIdle(g); E.act(g, [actKey(g, opp)]); let o = false; run(g, g => { if (offered(g, 1, 'Morphtronic Forcefield')) o = true; return null; }, g => o || idleOf(0)(g)); return o; };
report('Morphtronic Forcefield: chains to Dark Hole, not to Fissure, not with Thunder King Rai-Oh out', () => {
  const dh = ff('Dark Hole'), fi = ff('Fissure');
  const g = duel({ hand: ['Dark Hole'], m: ['Thunder King Rai-Oh'] }, { m: [{ n: 'Morphtronic Celfon', pos: 'atk' }], st: ['Morphtronic Forcefield'], deckTop: ['Morphtronic Remoten', ...filler] }); toIdle(g); E.act(g, [actKey(g, 'Dark Hole')]); let rai = false; run(g, g => { if (offered(g, 1, 'Morphtronic Forcefield')) rai = true; return null; }, g => rai || idleOf(0)(g));
  return { ok: dh && !fi && !rai, msg: `vs Dark Hole ${dh} (want true); vs Fissure ${fi} (want false); with Rai-Oh ${rai} (want false)` };
});

// ---------- Ojamagic ----------
report('Ojamagic: discarded as a cost (Lightning Vortex) it still adds the 3 Ojamas', () => {
  const g = duel({ hand: ['Lightning Vortex', 'Ojamagic'], deckTop: ['Ojama Green', 'Ojama Yellow', 'Ojama Black', ...filler] }, { m: ['Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Lightning Vortex')]);
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Ojamagic') ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Ojamagic').key] : g.prompt.type === 'yesno' && g.prompt.p === 0 ? ['y'] : null, idleOf(0));
  const h = zone(g, 0, 'hand');
  return { ok: ['Ojama Green', 'Ojama Yellow', 'Ojama Black'].every(n => h.includes(n)), msg: `A hand [${h}] (want the three Ojamas)` };
});
report('Ojamagic: with only 2 of the 3 Ojamas in the Deck, none are added', () => {
  const g = duel({ hand: ['Lightning Vortex', 'Ojamagic'], deckTop: ['Ojama Green', 'Ojama Yellow', ...filler] }, { m: ['Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Lightning Vortex')]);
  run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Ojamagic') ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Ojamagic').key] : g.prompt.type === 'yesno' && g.prompt.p === 0 ? ['y'] : null, idleOf(0));
  const h = zone(g, 0, 'hand');
  return { ok: !h.includes('Ojama Green') && !h.includes('Ojama Yellow'), msg: `A hand [${h}] (want no Ojamas)` };
});

// ---------- Ojama Country ----------
report('Ojama Country: with an Ojama out, Sangan is 600 ATK / 1000 DEF on both sides', () => {
  const g = duel({ m: [{ n: 'Ojama Green', pos: 'def' }], fz: 'Ojama Country' }, { m: ['Sangan'] });
  toIdle(g); const s = g.p[1].m.find(c => c && E.name(c) === 'Sangan'); const atk = E.atk ? E.atk(g, s) : s.atk, def = E.def ? E.def(g, s) : s.def;
  return { ok: atk === 600 && def === 1000, msg: `Sangan ${atk}/${def} (want 600/1000)` };
});

// ---------- Symbols of Duty ----------
report('Symbols of Duty: the Normal Monster sent as its cost can be the one revived', () => {
  const g = duel({ hand: ['Symbols of Duty'], m: ['Vorse Raider'], gy: ['Sangan'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Symbols of Duty')]); let opts = [];
  run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Sangan')) { opts = g.prompt.opts.map(o => H.name(g, o.u)); const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider') || g.prompt.opts[0]; return [o.key]; } return null; }, idleOf(0));
  return { ok: opts.includes('Vorse Raider') && zone(g, 0, 'm').includes('Vorse Raider'), msg: `targets offered [${opts}] (want Vorse Raider among them); A field [${zone(g, 0, 'm')}]` };
});
report('Symbols of Duty: can be activated with both Graveyards empty (the cost monster becomes the target)', () => {
  const g = duel({ hand: ['Symbols of Duty'], m: ['Vorse Raider'] }, {});
  toIdle(g); const o = offered(g, 0, 'Symbols of Duty');
  return { ok: o, msg: `offered with empty Graveyards ${o} (want true)` };
});
report('Symbols of Duty: cannot be activated under Macro Cosmos (cost sends to the Graveyard)', () => {
  const c = duel({ hand: ['Symbols of Duty'], m: ['Vorse Raider'], gy: ['Sangan'] }, {}); toIdle(c); const ctl = offered(c, 0, 'Symbols of Duty');
  const m = duel({ hand: ['Symbols of Duty'], m: ['Vorse Raider'], gy: ['Sangan'], st: [{ n: 'Macro Cosmos', pos: 'up' }] }, {}); toIdle(m); const mc = offered(m, 0, 'Symbols of Duty');
  return { ok: ctl && !mc, msg: `control ${ctl}; under Macro Cosmos ${mc} (want false)` };
});

// ---------- Power Tool Dragon ----------
const ptd = (killer) => {
  const g = duel({ m: ['Power Tool Dragon'], hand: ['Mage Power'] }, { ...killer }, 0);
  toIdle(g); E.act(g, [actKey(g, 'Mage Power')]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? (pickName(g, 'Power Tool Dragon'), null) : null, idleOf(0));
  E.act(g, ['end']); toIdle(g, 1); return g;
};
report('Power Tool Dragon: substitute vs Dark Hole, but not vs Judgment Dragon (both destroyed at once)', () => {
  const a = ptd({ hand: ['Dark Hole'] }); E.act(a, [actKey(a, 'Dark Hole')]); let sa = false;
  run(a, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { sa = true; return ['y']; } return null; }, idleOf(1));
  const b = ptd({ m: ['Judgment Dragon'] }); E.act(b, [actKey(b, 'Judgment Dragon')]); let sb = false;
  run(b, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { sb = true; return ['y']; } return null; }, idleOf(1));
  return { ok: sa && zone(a, 0, 'm').includes('Power Tool Dragon') && !sb && !zone(b, 0, 'm').includes('Power Tool Dragon'), msg: `Dark Hole: asked ${sa}, PTD survives ${zone(a, 0, 'm').includes('Power Tool Dragon')} (want both); Judgment Dragon: asked ${sb}, PTD survives ${zone(b, 0, 'm').includes('Power Tool Dragon')} (want neither)` };
});
report('Power Tool Dragon: search not usable with Thunder King Rai-Oh out', () => {
  const c = duel({ m: ['Power Tool Dragon'], deckTop: ['Mage Power', 'Big Bang Shot', 'Lightsworn Sabre', ...filler] }, {}); toIdle(c); const ctl = offered(c, 0, 'Power Tool Dragon');
  const r = duel({ m: ['Power Tool Dragon'], deckTop: ['Mage Power', 'Big Bang Shot', 'Lightsworn Sabre', ...filler] }, { m: ['Thunder King Rai-Oh'] }); toIdle(r); const rai = offered(r, 0, 'Power Tool Dragon');
  return { ok: ctl && !rai, msg: `control ${ctl}; with Rai-Oh ${rai} (want false)` };
});

// ---------- Overdrive Teleporter ----------
report('Overdrive Teleporter: needs 2 Level 3 Psychics in the Deck', () => {
  const one = duel({ m: ['Overdrive Teleporter'], deckTop: ['Psychic Commander', ...filler] }, {}); toIdle(one); const a = offered(one, 0, 'Overdrive Teleporter');
  const two = duel({ m: ['Overdrive Teleporter'], deckTop: ['Psychic Commander', 'Mind Protector', ...filler] }, {}); toIdle(two); const b = offered(two, 0, 'Overdrive Teleporter');
  return { ok: !a && b, msg: `1 in Deck ${a} (want false); 2 in Deck ${b} (want true)` };
});

// ---------- Brain Research Lab ----------
report('Brain Research Lab: second Psychic Normal Summon allowed, a second Set is not', () => {
  const g = duel({ hand: ['Psychic Commander', 'Mind Protector'], fz: 'Brain Research Lab' }, {});
  summon(g, 'Psychic Commander'); run(g, () => null, idleOf(0));
  const ns = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Mind Protector'), st = g.prompt.opts.some(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Mind Protector');
  return { ok: ns && !st, msg: `second Normal Summon offered ${ns} (want true); second Set offered ${st} (want false)` };
});
report('Brain Research Lab: a counter replaces Overdrive Teleporter\'s 2000 LP; not when LP is too low; 1000 damage per counter when it leaves', () => {
  const g = duel({ m: ['Overdrive Teleporter'], fz: 'Brain Research Lab', deckTop: ['Psychic Commander', 'Mind Protector', ...filler] }, { hand: ['Mystical Space Typhoon'] });
  toIdle(g); E.act(g, [actKey(g, 'Overdrive Teleporter')]); let asked = false;
  run(g, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno' && /counter|Brain/i.test(g.prompt.text)) { asked = true; return ['y']; } if (g.prompt.p === 0 && g.prompt.type === 'pick') return g.prompt.opts.slice(0, g.prompt.max || 2).map(o => o.key); return null; }, idleOf(0));
  const lp1 = lp(g, 0);
  const low = duel({ m: ['Overdrive Teleporter'], fz: 'Brain Research Lab', lp: 1500, deckTop: ['Psychic Commander', 'Mind Protector', ...filler] }, {}); toIdle(low); const lowOff = offered(low, 0, 'Overdrive Teleporter');
  E.act(g, ['end']); toIdle(g, 1); E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, () => null, idleOf(1));
  return { ok: lp1 === 8000 && !lowOff && lp(g, 0) === 7000, msg: `asked to use a counter ${asked}; LP after Teleporter ${lp1} (want 8000); offered at 1500 LP ${lowOff} (want false); LP after Lab destroyed ${lp(g, 0)} (want 7000)` };
});

// ---------- Hyper Psychic Blaster ----------
report('Hyper Psychic Blaster: piercing damage and LP gain from the defender\'s DEF', () => {
  const g = duel({ m: ['Hyper Psychic Blaster'] }, { m: [{ n: 'Sangan', pos: 'def' }] });
  toBattle(g); declare(g, 'Hyper Psychic Blaster'); run(g, g => g.prompt.type === 'yesno' ? ['y'] : null, idleOf(0));
  return { ok: lp(g, 1) === 5600 && lp(g, 0) === 10400, msg: `B LP ${lp(g, 1)} (want 5600, Sangan DEF 600); A LP ${lp(g, 0)} (want 10400)` };
});

// ---------- Relinquished ----------
report('Relinquished: can equip a face-down opponent\'s monster', () => {
  const g = duel({ m: ['Relinquished'] }, { m: [{ n: 'Sangan', pos: 'set' }] });
  toIdle(g); if (!offered(g, 0, 'Relinquished')) return { ok: false, msg: 'Relinquished not offered vs a Set monster: ' + H.show(g) };
  E.act(g, [actKey(g, 'Relinquished')]); run(g, () => null, idleOf(0));
  const r = g.p[0].m.find(c => c && E.name(c) === 'Relinquished');
  // the ATK it gets from a face-down equip (0 here) is not covered by these rulings; noted in findings as a doubt
  return { ok: zone(g, 0, 'st').includes('Sangan'), msg: `A Spell/Trap zone [${zone(g, 0, 'st')}] (want Sangan); Relinquished ATK ${E.atk(g, r)}` };
});

// ---------- Djinn Releaser of Rituals ----------
report('Djinn Releaser of Rituals: banished from the GY as the only Tribute; the opponent then cannot Special Summon', () => {
  const g = duel({ hand: ['Black Illusion Ritual', 'Relinquished'], gy: ['Djinn Releaser of Rituals'] }, { hand: ['Monster Reborn'], gy: ['Vorse Raider'] });
  toIdle(g); if (!offered(g, 0, 'Black Illusion Ritual')) return { ok: false, msg: 'Black Illusion Ritual not offered with Djinn as the only material: ' + H.show(g) };
  E.act(g, [actKey(g, 'Black Illusion Ritual')]); run(g, g => g.prompt.type === 'yesno' && g.prompt.p === 0 ? ['y'] : null, idleOf(0));
  const ok1 = zone(g, 0, 'm').includes('Relinquished') && zone(g, 0, 'ban').includes('Djinn Releaser of Rituals');
  E.act(g, ['end']); toIdle(g, 1); const mr = offered(g, 1, 'Monster Reborn');
  return { ok: ok1 && !mr, msg: `A field [${zone(g, 0, 'm')}], banished [${zone(g, 0, 'ban')}] (want Relinquished, Djinn); B offered Monster Reborn ${mr} (want false)` };
});
report('Djinn Releaser of Rituals: cannot be used under Necrovalley', () => {
  const g = duel({ hand: ['Black Illusion Ritual', 'Relinquished'], gy: ['Djinn Releaser of Rituals'], fz: 'Necrovalley' }, {});
  toIdle(g); const o = offered(g, 0, 'Black Illusion Ritual');
  return { ok: !o, msg: `Black Illusion Ritual offered with Djinn as the only material under Necrovalley ${o} (want false)` };
});

// ---------- Grandmaster of the Six Samurai ----------
report('Grandmaster of the Six Samurai: destroyed by the opponent\'s Dark Hole, it can add itself back', () => {
  const g = duel({ m: ['Grandmaster of the Six Samurai'] }, { hand: ['Dark Hole'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Dark Hole')]); let opts = [];
  run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { opts = g.prompt.opts.map(o => H.name(g, o.u)); return null; } return null; }, idleOf(1));
  return { ok: zone(g, 0, 'hand').includes('Grandmaster of the Six Samurai'), msg: `targets [${opts}]; A hand [${zone(g, 0, 'hand')}] (want Grandmaster)` };
});

// ---------- Six Samurai destroy-instead ----------
report('Six Samurai substitute vs Ring of Destruction: other Samurai destroyed, no damage', () => {
  // Ring of Destruction is fired on A's turn (today's script only allows it on the opponent's turn; see findings)
  const g = duel({ m: ['The Six Samurai - Zanji', 'The Six Samurai - Yaichi'] }, { st: ['Ring of Destruction'] });
  toIdle(g); E.act(g, ['bp']); let asked = false, ring = false;
  run(g, g => { if (!ring && offered(g, 1, 'Ring of Destruction')) { ring = true; return [actKey(g, 'Ring of Destruction')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1) return [g.prompt.opts.find(o => H.name(g, o.u) === 'The Six Samurai - Zanji').key]; if (g.prompt.p === 0 && g.prompt.type === 'yesno') { asked = true; return ['y']; } if (g.prompt.p === 0 && g.prompt.type === 'pick') return [g.prompt.opts.find(o => H.name(g, o.u) === 'The Six Samurai - Yaichi')?.key || g.prompt.opts[0].key]; return null; }, g => ring && !g.chain.length && g.prompt.p === 0 && g.prompt.type === 'idle');
  return { ok: ring && asked && zone(g, 0, 'm').includes('The Six Samurai - Zanji') && lp(g, 0) === 8000 && lp(g, 1) === 8000, msg: `Ring fired ${ring}; asked ${asked}; A field [${zone(g, 0, 'm')}] (want Zanji); LP ${lp(g, 0)}/${lp(g, 1)} (want 8000/8000)` };
});
report('Six Samurai substitute: a face-down Six Samurai cannot be destroyed instead', () => {
  const g = duel({ m: ['The Six Samurai - Zanji', { n: 'The Six Samurai - Yaichi', pos: 'set' }] }, { st: ['Ring of Destruction'] });
  toIdle(g); E.act(g, ['bp']); let asked = false, ring = false;
  run(g, g => { if (!ring && offered(g, 1, 'Ring of Destruction')) { ring = true; return [actKey(g, 'Ring of Destruction')]; } if (g.prompt.type === 'pick' && g.prompt.p === 1) return [g.prompt.opts.find(o => H.name(g, o.u) === 'The Six Samurai - Zanji').key]; if (g.prompt.p === 0 && g.prompt.type === 'yesno') { asked = true; return ['y']; } return null; }, g => ring && !g.chain.length && g.prompt.p === 0 && g.prompt.type === 'idle');
  return { ok: ring && !asked && !zone(g, 0, 'm').includes('The Six Samurai - Zanji'), msg: `Ring fired ${ring}; asked ${asked} (want false); A field [${zone(g, 0, 'm')}] (want no Zanji)` };
});
report('The Six Samurai - Irou: destroys a Set Man-Eater Bug without flipping it (no Flip Effect)', () => {
  const g = duel({ m: ['The Six Samurai - Irou', 'The Six Samurai - Zanji'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  toBattle(g); declare(g, 'The Six Samurai - Irou'); run(g, g => g.prompt.type === 'yesno' ? ['y'] : null, idleOf(0));
  const flip = g.log.some(l => /activated Man-Eater Bug/.test(l));
  return { ok: zone(g, 1, 'gy').includes('Man-Eater Bug') && !flip && zone(g, 0, 'm').length === 2, msg: `B GY [${zone(g, 1, 'gy')}]; Man-Eater effect ${flip} (want false); A field [${zone(g, 0, 'm')}]` };
});
report('The Six Samurai - Zanji: destroys the Defense monster it attacked at the end of the Damage Step', () => {
  const g = duel({ m: ['The Six Samurai - Zanji', 'The Six Samurai - Yaichi'] }, { m: [{ n: 'Gadget Soldier', pos: 'def' }] });
  toBattle(g); declare(g, 'The Six Samurai - Zanji'); run(g, g => g.prompt.type === 'yesno' ? ['y'] : null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Gadget Soldier'), msg: `B GY [${zone(g, 1, 'gy')}] (want Gadget Soldier)` };
});
report('The Six Samurai - Yaichi: destroys a Set Spell/Trap, then cannot attack that turn', () => {
  const g = duel({ m: ['The Six Samurai - Yaichi', 'The Six Samurai - Zanji'] }, { st: ['Sakuretsu Armor'] });
  toIdle(g); E.act(g, [actKey(g, 'The Six Samurai - Yaichi')]); run(g, () => null, idleOf(0));
  toBattle(g); const atk = g.prompt.opts.some(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'The Six Samurai - Yaichi'), zan = g.prompt.opts.some(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'The Six Samurai - Zanji');
  return { ok: zone(g, 1, 'gy').includes('Sakuretsu Armor') && !atk && zan, msg: `B GY [${zone(g, 1, 'gy')}]; Yaichi can attack ${atk} (want false); Zanji can ${zan}` };
});

// ---------- Six Samurai United / Gateway of the Six ----------
report('Six Samurai United: gets a counter when the opponent Summons a Six Samurai', () => {
  const g = duel({ st: [{ n: 'Six Samurai United', pos: 'up' }] }, { hand: ['The Six Samurai - Yaichi'] }, 1);
  toIdle(g, 1); const before = (() => { const c = duel({ st: [{ n: 'Six Samurai United', pos: 'up' }] }, {}); toIdle(c); return offered(c, 0, 'Six Samurai United'); })();
  summon(g, 'The Six Samurai - Yaichi', 1); run(g, () => null, idleOf(1)); E.act(g, ['end']); toIdle(g, 0);
  const after = offered(g, 0, 'Six Samurai United');
  return { ok: !before && after, msg: `draw effect with no counters ${before} (want false); after B Summoned Yaichi ${after} (want true)` };
});
report('Gateway of the Six: no counters when the Summon is negated by Solemn Judgment', () => {
  const mk = solemn => { const g = duel({ m: ['The Six Samurai - Zanji'], hand: ['The Six Samurai - Yaichi'], st: [{ n: 'Gateway of the Six', pos: 'up' }] }, solemn ? { st: ['Solemn Judgment'] } : {});
    summon(g, 'The Six Samurai - Yaichi'); run(g, g => solemn && offered(g, 1, 'Solemn Judgment') ? [actKey(g, 'Solemn Judgment')] : null, idleOf(0)); return g; };
  const c = mk(false), s = mk(true);
  return { ok: offered(c, 0, 'Gateway of the Six') && !offered(s, 0, 'Gateway of the Six') && zone(s, 0, 'gy').includes('The Six Samurai - Yaichi'), msg: `Gateway usable after a Summon ${!!offered(c, 0, 'Gateway of the Six')} (want true); after a negated Summon ${!!offered(s, 0, 'Gateway of the Six')} (want false)` };
});

// ---------- Blue Thunder T-45 ----------
report('Blue Thunder T-45: Thunder Option Token still cannot be Tributed after Skill Drain', () => {
  const g = duel({ m: ['Blue Thunder T-45'], hand: ['Grandmaster of the Six Samurai'] }, { m: [{ n: 'Sangan', pos: 'atk' }], st: ['Skill Drain'] });
  toBattle(g); declare(g, 'Blue Thunder T-45', 'Sangan'); let sd = false;
  run(g, g => { if (g.prompt.p === 1 && g.prompt.type === 'yesno') return ['n']; if (g.prompt.p === 0 && g.prompt.type === 'pick') return [g.prompt.opts[0].key]; return null; }, idleOf(0));
  E.act(g, ['endbp']); run(g, g => { if (!sd && offered(g, 1, 'Skill Drain')) { sd = true; return [actKey(g, 'Skill Drain')]; } return null; }, g => idleOf(0)(g) && g.phase !== 'battle' && /Main/.test(g.prompt.text || ''));
  const tok = zone(g, 0, 'm'); if (!tok.some(n => /Token/.test(n))) return { ok: false, msg: 'no token: A field ' + tok };
  if (!sd) { toIdle(g); }
  E.act(g, [optKey(g, 'ns:', 'Grandmaster of the Six Samurai')]); const pick = g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u) || 'Token') : [];
  return { ok: sd && !pick.some(n => /Token/.test(n)), msg: `Skill Drain activated ${sd}; Tribute choices [${pick}] (want no Token); A field [${tok}]` };
});

// ---------- Jade Knight ----------
const jade = pos => { const g = duel({ m: [{ n: 'Jade Knight', pos }, { n: 'Morphtronic Celfon', pos: 'atk' }], hand: ['Sangan'] }, { st: ['Torrential Tribute'] });
  summon(g, 'Sangan'); let t = false; run(g, g => { if (!t && offered(g, 1, 'Torrential Tribute')) { t = true; return [actKey(g, 'Torrential Tribute')]; } return null; }, idleOf(0)); return [t, zone(g, 0, 'm')]; };
report('Jade Knight: in Attack Position its Machines with 1200 or less ATK survive Torrential Tribute; in Defense Position they do not', () => {
  const [ta, a] = jade('atk'), [td, d] = jade('def');
  return { ok: ta && td && a.includes('Jade Knight') && a.includes('Morphtronic Celfon') && !a.includes('Sangan') && d.length === 0, msg: `Attack Position: field [${a}] (want Jade, Celfon); Defense Position: field [${d}] (want empty)` };
});

// ---------- Lord British Space Fighter ----------
report('Lord British Space Fighter: still gets its effect when both monsters are destroyed by battle', () => {
  const g = duel({ m: ['Lord British Space Fighter'] }, { m: ['Lord British Space Fighter'], st: ['Sakuretsu Armor'] });
  const c = duel({ m: ['Lord British Space Fighter'] }, { m: ['Sangan'] }); toBattle(c); declare(c, 'Lord British Space Fighter', 'Sangan'); run(c, () => null, idleOf(0)); const ctl = c.log.some(l => /A activated Lord British/.test(l));
  toBattle(g); declare(g, 'Lord British Space Fighter', 'Lord British'); let eff = false;
  run(g, g => { if (g.prompt.p === 0 && (g.prompt.type === 'yesno' || g.prompt.type === 'choose') && /Lord British|effect|Token|Set|attack/i.test((g.prompt.text || '') + g.prompt.opts.map(o => o.label).join())) { eff = true; } return null; }, idleOf(0));
  eff = eff || g.log.some(l => /A activated Lord British/.test(l));
  return { ok: ctl && eff, msg: `control (beats Sangan) ${ctl}; Lord British effect activated after the double destruction ${eff} (want true); A GY [${zone(g, 0, 'gy')}]` };
});

// ---------- Creature Swap ----------
report('Creature Swap: needs a monster on both sides', () => {
  const a = duel({ hand: ['Creature Swap'], m: ['Sangan'] }, {}); toIdle(a); const one = offered(a, 0, 'Creature Swap');
  const b = duel({ hand: ['Creature Swap'], m: ['Sangan'] }, { m: ['Vorse Raider'] }); toIdle(b); const both = offered(b, 0, 'Creature Swap');
  return { ok: !one && both, msg: `opponent has no monster ${one} (want false); both have one ${both} (want true)` };
});
report('Creature Swap: a monster taken by Change of Heart can be swapped back, and stays put at the End Phase', () => {
  const g = duel({ hand: ['Change of Heart', 'Creature Swap'], m: ['Sangan'] }, { m: ['Vorse Raider', 'Mystic Tomato'] });
  toIdle(g); E.act(g, [actKey(g, 'Change of Heart')]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider').key] : null, idleOf(0));
  E.act(g, [actKey(g, 'Creature Swap')]);
  run(g, g => { if (g.prompt.type === 'pick') { const want = g.prompt.p === 0 ? 'Vorse Raider' : 'Mystic Tomato'; const o = g.prompt.opts.find(o => H.name(g, o.u) === want); return [o ? o.key : g.prompt.opts[0].key]; } return null; }, idleOf(0));
  E.act(g, ['end']); toIdle(g, 1);
  return { ok: zone(g, 1, 'm').includes('Vorse Raider') && zone(g, 0, 'm').includes('Mystic Tomato'), msg: `A field [${zone(g, 0, 'm')}] (want Sangan, Tomato); B field [${zone(g, 1, 'm')}] (want Vorse)` };
});

// ---------- Macro Cosmos ----------
report('Macro Cosmos: Magic Jammer (discard cost) and Foolish Burial can still be activated', () => {
  const g = duel({ hand: ['Dark Hole', 'Foolish Burial'], m: ['Sangan'], st: [{ n: 'Macro Cosmos', pos: 'up' }] }, { m: ['Vorse Raider'], st: ['Magic Jammer'], hand: ['Mystic Tomato'] });
  toIdle(g); const fb = offered(g, 0, 'Foolish Burial'); E.act(g, [actKey(g, 'Dark Hole')]); let mj = false;
  run(g, g => { if (!mj && offered(g, 1, 'Magic Jammer')) { mj = true; return [actKey(g, 'Magic Jammer')]; } return null; }, idleOf(0));
  return { ok: fb && mj && zone(g, 1, 'm').includes('Vorse Raider') && zone(g, 1, 'ban').includes('Mystic Tomato'), msg: `Foolish Burial offered ${fb}; Magic Jammer offered ${mj}; B field [${zone(g, 1, 'm')}] (want Vorse); B banished [${zone(g, 1, 'ban')}] (want Tomato)` };
});

// ---------- Mage Power ----------
report('Mage Power counts itself and the Field Spell', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Mage Power'], st: ['Sakuretsu Armor'], fz: 'Necrovalley' }, {});
  toIdle(g); E.act(g, [actKey(g, 'Mage Power')]); run(g, () => null, idleOf(0));
  const v = g.p[0].m.find(c => c && E.name(c) === 'Vorse Raider');
  return { ok: E.atk(g, v) === 3400, msg: `Vorse Raider ATK ${E.atk(g, v)} (want 1900 + 3 x 500 = 3400)` };
});

// ---------- The Six Samurai - Kamon ----------
report('The Six Samurai - Kamon: destroys a face-up Spell/Trap, then cannot attack', () => {
  const g = duel({ m: ['The Six Samurai - Kamon', 'The Six Samurai - Zanji'] }, { st: [{ n: 'Gravity Bind', pos: 'up' }] });
  toIdle(g); E.act(g, [actKey(g, 'The Six Samurai - Kamon')]); run(g, () => null, idleOf(0));
  toBattle(g); const atk = g.prompt.opts.some(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'The Six Samurai - Kamon');
  return { ok: zone(g, 1, 'gy').includes('Gravity Bind') && !atk, msg: `B GY [${zone(g, 1, 'gy')}]; Kamon can attack ${atk} (want false)` };
});

// ---------- Preparation of Rites ----------
report('Preparation of Rites: can be activated with no Ritual Spell in the Graveyard', () => {
  const g = duel({ hand: ['Preparation of Rites'], deckTop: ['Relinquished', ...filler] }, {}); toIdle(g);
  if (!offered(g, 0, 'Preparation of Rites')) return { ok: false, msg: 'not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Preparation of Rites')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'hand').includes('Relinquished'), msg: `A hand [${zone(g, 0, 'hand')}] (want Relinquished)` };
});

// ---------- Ojama Blue ----------
report('Ojama Blue: its effect only adds when 2 Ojama cards are in the Deck', () => {
  const mk = deck => { const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Ojama Blue', pos: 'atk' }], deckTop: [...deck, ...filler] }); toBattle(g); declare(g, 'Vorse Raider', 'Ojama Blue'); run(g, g => g.prompt.type === 'yesno' && g.prompt.p === 1 ? ['y'] : null, idleOf(0)); return zone(g, 1, 'hand').filter(n => /Ojama/.test(n)); };
  const two = mk(['Ojama Green', 'Ojama Yellow']), one = mk(['Ojama Green']);
  return { ok: two.length === 2 && one.length === 0, msg: `2 Ojamas in Deck: added [${two}] (want 2); 1 in Deck: added [${one}] (want none)` };
});

// ---------- Grandmaster of the Six Samurai: only one face-up ----------
report('Grandmaster of the Six Samurai: a second one cannot be Special Summoned while one is face-up', () => {
  const c = duel({ m: ['The Six Samurai - Zanji'], hand: ['Grandmaster of the Six Samurai'] }, {}); toIdle(c);
  const ctl = c.prompt.opts.some(o => o.key.startsWith('sp:') && H.name(c, o.u) === 'Grandmaster of the Six Samurai');
  const g = duel({ m: ['The Six Samurai - Zanji', 'Grandmaster of the Six Samurai'], hand: ['Grandmaster of the Six Samurai'] }, {}); toIdle(g);
  const two = g.prompt.opts.some(o => o.key.startsWith('sp:') && H.name(g, o.u) === 'Grandmaster of the Six Samurai');
  return { ok: ctl && !two, msg: `control ${ctl}; with one face-up ${two} (want false)` };
});

console.log(`${good} passed, ${bad} failed`);
if (bad) process.exit(1);
