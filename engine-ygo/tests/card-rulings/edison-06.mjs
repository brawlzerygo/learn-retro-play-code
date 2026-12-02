// Edison card rulings, batch 06 (play/.audit/edison-rules/batch-06.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-06.md.
//   node play/engine-ygo/tests/card-rulings/edison-06.mjs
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
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const yesTo = (p, n) => g => g.prompt.type === 'yesno' && g.prompt.p === p && (g.prompt.text || '').includes(n) ? ['y'] : null;
const pickPref = (...ns) => g => { const P = g.prompt; if (P.type !== 'pick') return null; for (const n of ns) { const o = P.opts.find(o => H.name(g, o.u) === n); if (o) return [o.key]; } return null; };
const both = (...fs) => g => { for (const f of fs) { const r = f(g); if (r) return r; } return null; };
const activate = n => g => (g.prompt.type === 'respond' || g.prompt.type === 'yesno') && offered(g, g.prompt.p, n) ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]) : null;

// Flying Kamakiri 1 / Mother Grizzly: the floater's Special Summon happens in the Damage Step (no Torrential), and the new monster can still attack
report('Flying Kamakiri 1: summoned monster can attack; Torrential not offered', () => {
  const g = duel({ m: ['Flying Kamakiri 1'], deckTop: ['Flying Kamakiri 1', ...filler] }, { m: ['Vorse Raider'], st: ['Torrential Tribute'] });
  toBattle(g); declare(g, 'Flying Kamakiri 1'); let tt = false;
  run(g, both(g => { if (offered(g, 1, 'Torrential Tribute')) tt = true; return null; }, activate('Flying Kamakiri 1'), pickPref('Flying Kamakiri 1')), idleOf(0));
  const atk = g.prompt && g.prompt.opts.some(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Flying Kamakiri 1');
  return { ok: !tt && atk && zone(g, 0, 'm').includes('Flying Kamakiri 1'), msg: `Torrential offered ${tt} (want false); new Kamakiri on field ${zone(g, 0, 'm')}, can attack ${atk} (want true)` };
});

// A Legendary Ocean: Level 5 WATER in hand is Level 4, so it is Normal Summoned without a Tribute
report('A Legendary Ocean: Level 5 WATER Normal Summoned without Tribute', () => {
  const c = duel({ hand: ['Bottom Dweller'] }, {}); toIdle(c); const ctl = c.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(c, o.u) === 'Bottom Dweller');
  const g = duel({ hand: ['Bottom Dweller'], fz: 'A Legendary Ocean' }, {}); toIdle(g); const o = g.prompt.opts.some(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Bottom Dweller');
  return { ok: !ctl && o, msg: `no Ocean, no Tribute: NS offered ${ctl} (want false); with Ocean ${o} (want true)` };
});
report('Codarus: A Legendary Ocean counts as "Umi" for the cost', () => {
  const g = duel({ m: ['Codarus'], fz: 'A Legendary Ocean' }, { st: ['Mirror Force'], m: ['Vorse Raider'] });
  toIdle(g); return { ok: offered(g, 0, 'Codarus'), msg: `Codarus effect offered: ${offered(g, 0, 'Codarus')} (want true)` };
});

// Crystal Beasts: no Spell/Trap Zone placement under Skill Drain
report('Crystal Beast Sapphire Pegasus: under Skill Drain it goes to the GY, not the Spell & Trap Zone', () => {
  const mk = sd => { const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Crystal Beast Sapphire Pegasus', pos: 'def' }], st: sd ? [{ n: 'Skill Drain', pos: 'up' }] : [] }); toBattle(g); declare(g, 'Vorse Raider'); run(g, yesTo(1, 'Sapphire'), idleOf(0)); return g; };
  const c = mk(false), g = mk(true);
  const ctl = zone(c, 1, 'st').includes('Crystal Beast Sapphire Pegasus'), sd = zone(g, 1, 'st').includes('Crystal Beast Sapphire Pegasus');
  return { ok: ctl && !sd, msg: `control: in S/T ${ctl} (want true); with Skill Drain: in S/T ${sd} (want false), GY [${zone(g, 1, 'gy')}]` };
});
// Amber Mammoth: once one copy has redirected the attack to itself, another copy can't redirect again
report('Crystal Beast Amber Mammoth: a second copy cannot redirect again after the first resolved', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Crystal Beast Amber Mammoth', pos: 'def' }, { n: 'Crystal Beast Amber Mammoth', pos: 'def' }, { n: 'Crystal Beast Sapphire Pegasus', pos: 'def' }] });
  toBattle(g); declare(g, 'Vorse Raider', 'Sapphire'); if (g.prompt && g.prompt.type === 'pick') { const x = g.prompt.opts.find(o => /Sapphire/.test(H.name(g, o.u))); if (x) E.act(g, [x.key]); }
  let first = 0, after = 0;
  run(g, g => { if (offered(g, 1, 'Crystal Beast Amber Mammoth')) { if (!first) { first = 1; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Crystal Beast Amber Mammoth')]; } if (!g.chain.length && g.prompt.type === 'respond') after++; } return null; }, idleOf(0));
  return { ok: first && !after, msg: `first Mammoth used ${!!first}; Mammoth offered again with the chain empty: ${after} times (want 0)` };
});

// Dragon Queen of Tragic Endings: if the opponent sends a card but you can't draw, you lose
report('Dragon Queen of Tragic Endings: opponent discards, empty Deck, you lose', () => {
  const mk = dt => { const g = duel({ m: ['Dragon Queen of Tragic Endings'], deckTop: dt }, { hand: ['Mystic Tomato'] }); toBattle(g); declare(g, 'Dragon Queen of Tragic Endings'); run(g, () => null, idleOf(0)); return g; };
  const c = mk(filler), g = mk([]); const ctl = zone(c, 1, 'gy').includes('Mystic Tomato') && c.p[0].hand.length === 1;
  return { ok: ctl && g.winner === 1, msg: `control (Deck filled): B discarded and A drew ${ctl} (want true); empty Deck: winner ${g.winner} (want 1, B), B hand [${zone(g, 1, 'hand')}]` };
});

// Dark Calling can't be activated under Imperial Iron Wall
report('Dark Calling: not activatable while Imperial Iron Wall is face-up', () => {
  const mk = iw => { const g = duel({ hand: ['Dark Calling'], gy: ['Archfiend Soldier', 'Giant Soldier of Stone'], extra: ['Evil HERO Dark Gaia'], st: iw ? [{ n: 'Imperial Iron Wall', pos: 'up' }] : [] }, {}); toIdle(g); return offered(g, 0, 'Dark Calling'); };
  const ctl = mk(false), iw = mk(true);
  return { ok: ctl && !iw, msg: `control offered ${ctl} (want true); with Iron Wall ${iw} (want false)` };
});
// Evil HERO Dark Gaia: monsters flipped by its attack effect don't activate Flip effects
report('Evil HERO Dark Gaia: flipped Man-Eater Bug does not activate', () => {
  const g = duel({ m: ['Evil HERO Dark Gaia'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  toBattle(g); declare(g, 'Evil HERO Dark Gaia'); let flip = false, used = false;
  run(g, g => { if (!used && offered(g, 0, 'Evil HERO Dark Gaia')) { used = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Evil HERO Dark Gaia')]; } if (offered(g, 1, 'Man-Eater Bug') || g.chain.some(l => E.name(l.c) === 'Man-Eater Bug')) flip = true; return null; }, idleOf(0));
  const up = g.p[1].m.some(c => c && E.name(c) === 'Man-Eater Bug') || zone(g, 1, 'gy').includes('Man-Eater Bug');
  return { ok: used && !flip && up, msg: `Gaia effect used ${used}; Man-Eater flip effect ${flip} (want false); B GY [${zone(g, 1, 'gy')}]` };
});

// Earthbound Immortals: replacing your own Field Spell leaves a gap (destroyed); replacing the opponent's doesn't
report('Earthbound Immortal Aslla piscu: destroyed when you replace your own Field Spell', () => {
  const g = duel({ m: ['Earthbound Immortal Aslla piscu'], fz: 'Umi', hand: ['A Legendary Ocean'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'A Legendary Ocean')]); run(g, () => null, idleOf(0));
  return { ok: !zone(g, 0, 'm').includes('Earthbound Immortal Aslla piscu'), msg: `Aslla piscu still on field: ${zone(g, 0, 'm').includes('Earthbound Immortal Aslla piscu')} (want false); fz ${g.p[0].fz ? E.name(g.p[0].fz) : '-'}` };
});
report('Earthbound Immortal Aslla piscu: stays when you replace the opponent\'s Field Spell', () => {
  const g = duel({ m: ['Earthbound Immortal Aslla piscu'], hand: ['A Legendary Ocean'] }, { fz: 'Umi' });
  toIdle(g); E.act(g, [actKey(g, 'A Legendary Ocean')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'm').includes('Earthbound Immortal Aslla piscu'), msg: `Aslla piscu still on field: ${zone(g, 0, 'm').includes('Earthbound Immortal Aslla piscu')} (want true)` };
});
// Hardened Armed Dragon: tributed for Aslla piscu with no Field Spell, Aslla piscu is not destroyed by its own effect
report('Hardened Armed Dragon: Tributed for Aslla piscu, no Field Spell, Aslla piscu stays', () => {
  const mk = trib => { const g = duel({ hand: ['Earthbound Immortal Aslla piscu'], m: trib }, {}); toIdle(g); E.act(g, [optKey(g, 'ns:', 'Earthbound Immortal Aslla piscu')]);
    run(g, g => g.prompt.type === 'pick' && g.prompt.min >= 1 ? g.prompt.opts.slice(0, 2).map(o => o.key) : null, idleOf(0)); return zone(g, 0, 'm').includes('Earthbound Immortal Aslla piscu'); };
  const ctl = mk(['Mystic Tomato', 'Mystic Tomato']), had = mk(['Hardened Armed Dragon', 'Mystic Tomato']);
  return { ok: !ctl && had, msg: `control (2 Tomatoes) Aslla stays ${ctl} (want false); with Hardened Armed Dragon ${had} (want true)` };
});

// Fortune Lady Light: returned to the hand by a card effect, its effect can activate
report('Fortune Lady Light: bounced by Compulsory Evacuation Device, it can summon from the Deck', () => {
  const g = duel({ m: ['Fortune Lady Light'], st: ['Compulsory Evacuation Device'], deckTop: ['Fortune Lady Earth', ...filler] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Compulsory Evacuation Device')]); let saw = false;
  run(g, both(pickPref('Fortune Lady Light'), g => { if (offered(g, 0, 'Fortune Lady Light')) { saw = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Fortune Lady Light')]; } return null; }), idleOf(0));
  return { ok: saw && zone(g, 0, 'm').includes('Fortune Lady Earth'), msg: `Light's effect offered ${saw}; A field [${zone(g, 0, 'm')}] (want Fortune Lady Earth)` };
});

// Future Visions: the monster comes back in its controller's next Standby Phase; not a Summon, so no Torrential
report('Future Visions: banished on Normal Summon, returns next Standby, Torrential not offered', () => {
  const g = duel({ hand: ['Vorse Raider'] }, { fz: 'Future Visions', st: ['Torrential Tribute'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  let ttNow = false; run(g, g => { if (offered(g, 1, 'Torrential Tribute') && g.chain.length === 0) ttNow = true; return null; }, idleOf(0));
  const gone = zone(g, 0, 'ban').includes('Vorse Raider');
  E.act(g, ['end']); run(g, () => null, idleOf(1)); E.act(g, ['end']);
  let tt = false; run(g, g => { if (offered(g, 1, 'Torrential Tribute')) tt = true; return null; }, idleOf(0));
  return { ok: gone && zone(g, 0, 'm').includes('Vorse Raider') && !tt, msg: `banished after NS ${gone}; back on A's field turn 3 [${zone(g, 0, 'm')}]; Torrential offered on return ${tt} (want false)` };
});

// Arsenal Bug: alone it is 1000 ATK when Summoned, so Bottomless Trap Hole can't activate
report('Arsenal Bug: Summoned alone, Bottomless not offered (Trap Hole is)', () => {
  const g = duel({ hand: ['Arsenal Bug'] }, { st: ['Bottomless Trap Hole', 'Trap Hole'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Arsenal Bug')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  let bth = false, th = false; run(g, g => { if (offered(g, 1, 'Bottomless Trap Hole')) bth = true; if (offered(g, 1, 'Trap Hole')) th = true; return null; }, idleOf(0));
  return { ok: th && !bth, msg: `Trap Hole offered ${th} (control, want true); Bottomless offered ${bth} (want false)` };
});
// Man-Eater Bug: the only monster on the field when flipped, it destroys itself
report('Man-Eater Bug: flipped as the only monster, it destroys itself', () => {
  const g = duel({ m: [{ n: 'Man-Eater Bug', pos: 'set' }] }, {});
  g.turnNo; toIdle(g); const f = g.prompt.opts.find(o => /^(pos|flip)/.test(o.key) && H.name(g, o.u) === 'Man-Eater Bug');
  if (!f) return { ok: false, msg: 'no Flip Summon offered: ' + H.show(g).slice(0, 300) };
  E.act(g, [f.key]); run(g, both(activate('Man-Eater Bug'), pickPref('Man-Eater Bug')), idleOf(0));
  return { ok: zone(g, 0, 'gy').includes('Man-Eater Bug'), msg: `A GY [${zone(g, 0, 'gy')}], field [${zone(g, 0, 'm')}] (want Man-Eater in GY)` };
});
// Verdant Sanctuary: a face-down Insect destroyed by battle doesn't trigger it
report('Verdant Sanctuary: face-down Insect destroyed by battle, not offered (face-up is)', () => {
  const mk = pos => { const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Insect Knight', pos }], st: [{ n: 'Verdant Sanctuary', pos: 'up' }], deckTop: ['Pinch Hopper', ...filler] }); toBattle(g); declare(g, 'Vorse Raider'); let s = false; run(g, g => { if (offered(g, 1, 'Verdant Sanctuary')) s = true; return null; }, idleOf(0)); return s; };
  const up = mk('def'), down = mk('set');
  return { ok: up && !down, msg: `face-up DEF: offered ${up} (want true); face-down: ${down} (want false)` };
});
// Cross Porter: if it sends itself with its first effect, its second effect can't activate (misses the timing)
report('Cross Porter: sending itself, the search is not offered (destroyed by battle it is)', () => {
  const g = duel({ m: ['Cross Porter'], hand: ['Neo-Spacian Grand Mole'], deckTop: ['Neo-Spacian Air Hummingbird', ...filler] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Cross Porter')]); let s = false;
  run(g, both(pickPref('Cross Porter', 'Neo-Spacian Grand Mole'), g => { if (offered(g, 0, 'Cross Porter')) { s = true; } return null; }), idleOf(0));
  const c = duel({ m: ['Cross Porter'], deckTop: ['Neo-Spacian Air Hummingbird', ...filler] }, { m: ['Vorse Raider'] });
  toBattle(c); declare(c, 'Cross Porter'); let cs = false; run(c, g => { if (offered(g, 0, 'Cross Porter')) cs = true; return null; }, idleOf(0));
  return { ok: cs && !s && zone(g, 0, 'm').includes('Neo-Spacian Grand Mole'), msg: `control (battle) offered ${cs} (want true); self-target: offered ${s} (want false); field [${zone(g, 0, 'm')}]` };
});
// Neo-Spacian Aqua Dolphin: a ? ATK monster can't be matched, so you take 500
report('Neo-Spacian Aqua Dolphin: picks a ? ATK monster, you take 500 and it stays', () => {
  const g = duel({ m: ['Neo-Spacian Aqua Dolphin', 'Vorse Raider'], hand: ['Mystic Tomato'] }, { hand: ['Fortune Lady Earth'] });
  toIdle(g); E.act(g, [actKey(g, 'Neo-Spacian Aqua Dolphin')]); run(g, () => null, idleOf(0));
  return { ok: g.p[0].lp === 7500 && zone(g, 1, 'hand').includes('Fortune Lady Earth'), msg: `A LP ${g.p[0].lp} (want 7500), B LP ${g.p[1].lp}; B hand [${zone(g, 1, 'hand')}]` };
});

console.log(`${good} ok, ${bad} FAIL`);
if (bad) process.exit(1);
