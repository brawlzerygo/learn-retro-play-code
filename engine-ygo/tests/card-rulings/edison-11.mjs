// Edison card rulings, batch 11 (play/.audit/edison-rules/batch-11.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-11.md.
//   node play/engine-ygo/tests/card-rulings/edison-11.mjs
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

const ns = (g, n) => { E.act(g, [optKey(g, 'ns:', n)]); if (g.prompt && g.prompt.type === 'choose' && g.prompt.p === 0) E.act(g, [g.prompt.opts[0].key]); };
const endFrom = g => { for (let i = 0; i < 6 && g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0; i++) { const o = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => /^(endbp|m2)/.test(o.key) || /Main Phase 2|End Battle/i.test(o.label || '')); if (!o) throw new Error('cannot end: ' + H.show(g)); E.act(g, [o.key]); if (o.key === 'end') return; toIdle(g); } };
const lastLog = (g, k = 6) => g.log.slice(-k).join(' / ');

// Forced Back: can't be activated on a Set; a Flip Summon it negates means the Flip Effect never activates
report('Forced Back: offered on a Normal Summon, not on a Set', () => {
  const g = duel({ hand: ['Vorse Raider'] }, { st: ['Forced Back'] });
  toIdle(g); ns(g, 'Vorse Raider'); let ctl = false; run(g, g => { if (offered(g, 1, 'Forced Back')) ctl = true; return null; }, idleOf(0));
  const g2 = duel({ hand: ['Vorse Raider'] }, { st: ['Forced Back'] });
  toIdle(g2); E.act(g2, [optKey(g2, 'set:', 'Vorse Raider')]); let set = false; run(g2, g => { if (offered(g, 1, 'Forced Back')) set = true; return null; }, idleOf(0));
  return { ok: ctl && !set, msg: `on Normal Summon ${ctl} (want true); on Set ${set} (want false)` };
});
report('Forced Back on a Flip Summoned Man-Eater Bug: back to hand, Flip Effect never activates', () => {
  const g = duel({ m: [{ n: 'Man-Eater Bug', pos: 'set' }] }, { m: ['Vorse Raider'], st: ['Forced Back'] });
  toIdle(g); const o = g.prompt.opts.find(o => o.key.startsWith('flip:') && H.name(g, o.u) === 'Man-Eater Bug'); if (!o) return { ok: false, msg: 'no Flip Summon: ' + H.show(g) };
  E.act(g, [o.key]); let fb = false, bug = false;
  run(g, g => { if (!fb && offered(g, 1, 'Forced Back')) { fb = true; return [actKey(g, 'Forced Back')]; } if (g.chain.some(l => E.name(l.c) === 'Man-Eater Bug')) bug = true; if (g.prompt.type === 'yesno' && /Man-Eater/.test(g.prompt.text || '')) bug = true; return null; }, idleOf(0));
  return { ok: fb && !bug && zone(g, 0, 'hand').includes('Man-Eater Bug') && zone(g, 1, 'm').includes('Vorse Raider'), msg: `Forced Back used ${fb}; Bug effect seen ${bug} (want false); A hand [${zone(g, 0, 'hand')}]; B field [${zone(g, 1, 'm')}]` };
});

// Fossil Excavation: no Dinosaur in the Graveyard = can't activate, even by discarding one
report('Fossil Excavation: not offered when the only Dinosaur is the card you would discard', () => {
  const g = duel({ st: ['Fossil Excavation'], hand: ['Sabersaurus'] }, {}); toIdle(g); const no = offered(g, 0, 'Fossil Excavation');
  const c = duel({ st: ['Fossil Excavation'], hand: ['Sabersaurus'], gy: ['Sabersaurus'] }, {}); toIdle(c); const yes = offered(c, 0, 'Fossil Excavation');
  return { ok: yes && !no, msg: `with a Dinosaur in GY ${yes} (want true); only in hand ${no} (want false)` };
});

// Fox Fire: must be face-up when the attack was declared; a face-down Fox Fire destroyed by battle is not revived
const foxRun = pos => { const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Fox Fire', pos }] }); toBattle(g); declare(g, 'Vorse Raider'); run(g, () => null, idleOf(0)); toIdle(g); endFrom(g); run(g, () => null, g => g.turnNo >= 2 && idleOf(1)(g)); return g; };
report('Fox Fire: revived in the End Phase only if it was face-up when attacked', () => {
  const up = foxRun('atk'), down = foxRun('set');
  const u = zone(up, 1, 'm').includes('Fox Fire'), d = zone(down, 1, 'm').includes('Fox Fire');
  return { ok: u && !d, msg: `face-up Fox Fire back on field ${u} (want true); face-down one back ${d} (want false; B GY [${zone(down, 1, 'gy')}])` };
});

// Freed the Matchless General: a Spell that targets it can be activated, but is negated and destroyed
report('Freed: Book of Moon targeting it is negated; Freed stays face-up', () => {
  const g = duel({ hand: ['Book of Moon'] }, { m: ['Freed the Matchless General'] });
  toIdle(g); if (!offered(g, 0, 'Book of Moon')) return { ok: false, msg: 'Book of Moon not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Book of Moon')]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? [g.prompt.opts.find(o => H.name(g, o.u) === 'Freed the Matchless General').key] : null, idleOf(0));
  const f = g.p[1].m.find(c => c && E.name(c) === 'Freed the Matchless General');
  return { ok: f && !f.fd && !/set|fd/.test(f.pos || '') && zone(g, 0, 'gy').includes('Book of Moon'), msg: `Freed ${f ? JSON.stringify({ pos: f.pos, fd: f.fd }) : 'gone'}; A GY [${zone(g, 0, 'gy')}]; ${lastLog(g, 4)}` };
});

// Fusion Sage: can't activate with no Polymerization in the Deck
report('Fusion Sage: offered only with Polymerization in the Deck', () => {
  const g = duel({ hand: ['Fusion Sage'] }, {}); toIdle(g); const no = offered(g, 0, 'Fusion Sage');
  const c = duel({ hand: ['Fusion Sage'], deckTop: ['Polymerization', ...filler] }, {}); toIdle(c); const yes = offered(c, 0, 'Fusion Sage');
  return { ok: yes && !no, msg: `with Poly ${yes} (want true); without ${no} (want false)` };
});

// Gateway to Dark World: can't be activated after a Normal Summon that turn; a Set is fine
report('Gateway to Dark World: still offered after a Set, not after a Normal Summon', () => {
  const mk = () => duel({ hand: ['Gateway to Dark World', 'Vorse Raider'], gy: ['Broww, Huntsman of Dark World'] }, {});
  const a = mk(); toIdle(a); E.act(a, [optKey(a, 'set:', 'Vorse Raider')]); toIdle(a); const afterSet = offered(a, 0, 'Gateway to Dark World');
  const b = mk(); toIdle(b); ns(b, 'Vorse Raider'); run(b, () => null, idleOf(0)); const afterNs = offered(b, 0, 'Gateway to Dark World');
  return { ok: afterSet && !afterNs, msg: `after Set ${afterSet} (want true); after Normal Summon ${afterNs} (want false)` };
});

// Gravekeeper's Watcher / Gemini Imps: can't be activated in the Damage Step (Morphing Jar flipped by an attack); can on a Flip Summon
const seenIn = (g, p, names) => { const s = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) s[n] = (s[n] || '') + (g.phase || '') + ';'; return null; }, g => !g.prompt || (g.turnNo >= 2)); return s; };
report('Watcher and Gemini Imps: offered vs a Flip Summoned Morphing Jar (control)', () => {
  const g = duel({ m: [{ n: 'Morphing Jar', pos: 'set' }] }, { hand: ['Gravekeeper\'s Watcher', 'Gemini Imps'] });
  toIdle(g); const o = g.prompt.opts.find(o => o.key.startsWith('flip:') && H.name(g, o.u) === 'Morphing Jar'); if (!o) return { ok: false, msg: 'no Flip Summon: ' + H.show(g) };
  E.act(g, [o.key]); const s = {}; run(g, g => { for (const n of ['Gravekeeper\'s Watcher', 'Gemini Imps']) if (offered(g, 1, n)) s[n] = true; return null; }, idleOf(0));
  return { ok: s['Gravekeeper\'s Watcher'] && s['Gemini Imps'], msg: `offered ${JSON.stringify(s)} (want both)` };
});
// Decided (Zack, 2026-12-01): the card rulings archive says not in the Damage Step, the compendium's Damage Step page says monster effects
// that negate an activation can be used at any point; the engine follows the compendium, so they ARE offered here
report('Watcher and Gemini Imps (decided: compendium): offered vs Morphing Jar flipped by an attack (Damage Step)', () => {
  const g2 = duel({ m: ['Vorse Raider'], hand: ['Gravekeeper\'s Watcher', 'Gemini Imps'] }, { m: [{ n: 'Morphing Jar', pos: 'set' }] });
  toBattle(g2); declare(g2, 'Vorse Raider'); let jar = false; const s = {};
  run(g2, g => { if (g.chain.some(l => E.name(l.c) === 'Morphing Jar')) jar = true; for (const n of ['Gravekeeper\'s Watcher', 'Gemini Imps']) if (offered(g, 0, n)) s[n] = String(g.phase) + '/' + JSON.stringify(g.step ?? g.dstep ?? null); return null; }, idleOf(0));
  return { ok: jar && !!s['Gravekeeper\'s Watcher'] && !!s['Gemini Imps'], msg: `Jar effect on chain ${jar}; offered ${JSON.stringify(s)} (want both, per the compendium)` };
});
report('Gemini Imps: NOT offered vs Don Zaloog\'s battle damage trigger (Damage Step)', () => {
  const g = duel({ m: ['Don Zaloog'] }, { hand: ['Gemini Imps', 'Mystic Tomato'] });
  toBattle(g); declare(g, 'Don Zaloog'); let dz = false, imps = false;
  run(g, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno' && /Zaloog/.test(g.prompt.text || '')) return ['y']; if (g.prompt.p === 0 && g.prompt.type === 'choose') return [g.prompt.opts[0].key]; if (g.chain.some(l => E.name(l.c) === 'Don Zaloog') || g.log.some(l => /activated Don Zaloog/.test(l))) dz = true; if (offered(g, 1, 'Gemini Imps')) imps = true; return null; }, idleOf(0));
  dz = dz || g.log.some(l => /activated Don Zaloog/.test(String(l)));
  return { ok: dz && !imps, msg: `Zaloog effect activated ${dz}; Imps offered ${imps} (want false); ${lastLog(g, 4)}` };
});

// Gemini Summon: doesn't start a chain, can be negated by Solemn Judgment, Torrential Tribute can respond
report('Gemini Summon of Gigaplant: Solemn Judgment and Torrential Tribute offered', () => {
  const g = duel({ m: ['Gigaplant'] }, { st: ['Solemn Judgment', 'Torrential Tribute'] });
  toIdle(g); const gem = g.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Gigaplant'); if (!gem) return { ok: false, msg: 'no Gemini Summon: ' + H.show(g) };
  E.act(g, [gem.key]); const s = {}; run(g, g => { for (const n of ['Solemn Judgment', 'Torrential Tribute']) if (offered(g, 1, n)) s[n] = true; return null; }, idleOf(0));
  return { ok: s['Solemn Judgment'] && s['Torrential Tribute'], msg: `offered ${JSON.stringify(s)} (want both)` };
});

// Gladiator Beast Alexander: can't be revived by Call of the Haunted
report('Gladiator Beast Alexander: not a Call of the Haunted target', () => {
  const g = duel({ hand: ['Call of the Haunted'], st: ['Call of the Haunted'], gy: ['Gladiator Beast Alexander', 'Vorse Raider'] }, {});
  toIdle(g); E.act(g, ['end']); run(g, () => null, g => g.prompt && g.prompt.p === 0 && g.prompt.type === 'respond' && offered(g, 0, 'Call of the Haunted'), 40);
  if (!offered(g, 0, 'Call of the Haunted')) return { ok: false, msg: 'Call never offered' };
  E.act(g, [actKey(g, 'Call of the Haunted')]); run(g, () => null, g => g.prompt.type === 'pick' && g.prompt.p === 0, 10);
  const names = g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u)) : [];
  return { ok: names.includes('Vorse Raider') && !names.includes('Gladiator Beast Alexander'), msg: `targets [${names}] (want Vorse only)` };
});

// Goblin of Greed: stops discarding as a cost (Lightning Vortex), not as an effect (Graceful Charity)
report('Goblin of Greed: Lightning Vortex not offered, Graceful Charity offered', () => {
  const mk = gob => duel({ hand: ['Lightning Vortex', 'Graceful Charity', 'Mystic Tomato'], m: gob ? ['Goblin of Greed'] : [] }, { m: ['Vorse Raider'] });
  const c = mk(false); toIdle(c); const ctl = offered(c, 0, 'Lightning Vortex');
  const g = mk(true); toIdle(g); const lv = offered(g, 0, 'Lightning Vortex'), gc = offered(g, 0, 'Graceful Charity');
  return { ok: ctl && !lv && gc, msg: `no Goblin: Vortex ${ctl}; with Goblin: Vortex ${lv} (want false), Charity ${gc} (want true)` };
});

// Gora Turtle of Illusion: an opponent's Equip Spell on it is negated but stays equipped (not destroyed)
report('Gora Turtle vs Snatch Steal: no control change, Snatch Steal stays on the field', () => {
  const g = duel({ hand: ['Snatch Steal'] }, { m: ['Gora Turtle of Illusion'] });
  toIdle(g); if (!offered(g, 0, 'Snatch Steal')) return { ok: false, msg: 'Snatch Steal not offered' };
  E.act(g, [actKey(g, 'Snatch Steal')]); run(g, () => null, idleOf(0));
  return { ok: !zone(g, 0, 'm').includes('Gora Turtle of Illusion') && zone(g, 0, 'st').includes('Snatch Steal'), msg: `A monsters [${zone(g, 0, 'm')}], A S/T [${zone(g, 0, 'st')}] (want Snatch Steal still there), A GY [${zone(g, 0, 'gy')}]` };
});

// Grave Protector: battle-destroyed monsters go to the Deck (Mystic Tomato doesn't activate); Grave Protector itself goes to the Graveyard
report('Grave Protector: Mystic Tomato shuffled into the Deck, no trigger', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato', { n: 'Grave Protector', pos: 'def' }] });
  toBattle(g); declare(g, 'Vorse Raider', 'Mystic Tomato'); let t = false; run(g, g => { if (offered(g, 1, 'Mystic Tomato')) t = true; return null; }, idleOf(0));
  return { ok: !t && !zone(g, 1, 'gy').includes('Mystic Tomato') && !zone(g, 1, 'm').includes('Mystic Tomato'), msg: `Tomato trigger offered ${t} (want false); B GY [${zone(g, 1, 'gy')}], B field [${zone(g, 1, 'm')}]` };
});
report('Grave Protector destroyed by battle itself goes to the Graveyard', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Grave Protector', pos: 'atk' }] });
  toBattle(g); declare(g, 'Vorse Raider'); run(g, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Grave Protector'), msg: `B GY [${zone(g, 1, 'gy')}] (want Grave Protector)` };
});

// Gravekeeper's Vassal: its battle damage is effect damage, so Waboku doesn't stop it
report('Gravekeeper\'s Vassal attacks directly through Waboku: damage still dealt', () => {
  const g = duel({ m: ['Gravekeeper\'s Vassal'] }, { st: ['Waboku'] });
  toBattle(g); declare(g, 'Gravekeeper\'s Vassal'); let w = false;
  run(g, g => { if (!w && offered(g, 1, 'Waboku')) { w = true; return [actKey(g, 'Waboku')]; } return null; }, idleOf(0));
  return { ok: w && g.p[1].lp === 7300, msg: `Waboku used ${w}; B LP ${g.p[1].lp} (want 7300)` };
});

// Great Shogun Shien: the opponent can activate only 1 Spell/Trap per turn
report('Great Shogun Shien: second Mystical Space Typhoon not offered', () => {
  const g = duel({ hand: ['Mystical Space Typhoon', 'Mystical Space Typhoon'] }, { m: ['Great Shogun Shien'], st: ['Waboku', 'Forced Back'] });
  toIdle(g); if (!offered(g, 0, 'Mystical Space Typhoon')) return { ok: false, msg: 'first MST not offered' };
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, () => null, idleOf(0)); const second = offered(g, 0, 'Mystical Space Typhoon');
  return { ok: !second, msg: `second MST offered ${second} (want false); A GY [${zone(g, 0, 'gy')}]` };
});

// Horn of Heaven: can negate Cyber Dragon's built-in Special Summon, not a Monster Reborn Special Summon
report('Horn of Heaven: offered on Cyber Dragon\'s Summon, not on Monster Reborn', () => {
  const a = duel({ hand: ['Cyber Dragon'] }, { m: ['Vorse Raider'], st: ['Horn of Heaven'] });
  toIdle(a); const sp = a.prompt.opts.find(o => o.key.startsWith('sp:') && H.name(a, o.u) === 'Cyber Dragon'); if (!sp) return { ok: false, msg: 'no Cyber Dragon Special Summon: ' + H.show(a) };
  E.act(a, [sp.key]); if (a.prompt && a.prompt.type === 'choose' && a.prompt.p === 0) E.act(a, [a.prompt.opts[0].key]);
  let cd = false; run(a, g => { if (offered(g, 1, 'Horn of Heaven')) cd = true; return null; }, idleOf(0));
  const b = duel({ hand: ['Monster Reborn'], gy: ['Vorse Raider'] }, { m: ['Vorse Raider'], st: ['Horn of Heaven'] });
  toIdle(b); E.act(b, [actKey(b, 'Monster Reborn')]); let mr = false;
  run(b, g => { if (offered(g, 1, 'Horn of Heaven') && !g.chain.length) mr = true; return null; }, idleOf(0));
  return { ok: cd && !mr, msg: `Cyber Dragon ${cd} (want true); after Monster Reborn ${mr} (want false); A field [${zone(b, 0, 'm')}]` };
});

// Infernal Dragon: attacked, then flipped face-down, is not destroyed in the End Phase
report('Infernal Dragon flipped face-down after attacking survives the End Phase', () => {
  const g = duel({ m: ['Infernal Dragon'], hand: ['Book of Moon'] }, {});
  toBattle(g); declare(g, 'Infernal Dragon'); run(g, () => null, idleOf(0));
  toIdle(g); const mp2 = g.prompt.opts.find(o => /^(endbp|m2)/.test(o.key) || /Main Phase 2|End Battle/i.test(o.label || '')); if (mp2) { E.act(g, [mp2.key]); toIdle(g); }
  E.act(g, [actKey(g, 'Book of Moon')]); run(g, g => g.prompt.type === 'pick' && g.prompt.p === 0 ? [g.prompt.opts[0].key] : null, idleOf(0));
  const fd = g.p[0].m.find(c => c && E.name(c) === 'Infernal Dragon');
  endFrom(g); run(g, () => null, g => g.turnNo >= 2 && idleOf(1)(g));
  return { ok: zone(g, 0, 'm').includes('Infernal Dragon'), msg: `after Book of Moon pos ${fd && fd.pos}; A field at B's turn [${zone(g, 0, 'm')}], A GY [${zone(g, 0, 'gy')}] (want Dragon on field)` };
});

// Intercept: can't be activated when Jinzo is Tribute Summoned
report('Intercept: offered on Zaborg\'s Tribute Summon, not on Jinzo\'s', () => {
  const t = (mon) => { const g = duel({ hand: [mon], m: ['Mystic Tomato'] }, { st: ['Intercept'] }); toIdle(g); ns(g, mon); let i = false; run(g, g => { if (g.prompt.p === 0 && g.prompt.type === 'pick') return [g.prompt.opts.find(o => H.name(g, o.u) === 'Mystic Tomato')?.key || g.prompt.opts[0].key]; if (offered(g, 1, 'Intercept')) i = true; return null; }, idleOf(0)); return [i, zone(g, 0, 'm')]; };
  const [z, zm] = t('Zaborg the Thunder Monarch'), [j, jm] = t('Jinzo');
  return { ok: z && !j, msg: `Zaborg ${z} (want true) [${zm}]; Jinzo ${j} (want false) [${jm}]` };
});

// Invader of Darkness: the opponent can't activate Quick-Play Spells
report('Invader of Darkness: opponent cannot activate Mystical Space Typhoon', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { m: ['Invader of Darkness'], st: ['Waboku'] }); toIdle(g); const no = offered(g, 0, 'Mystical Space Typhoon');
  const c = duel({ hand: ['Mystical Space Typhoon'] }, { m: ['Vorse Raider'], st: ['Waboku'] }); toIdle(c); const yes = offered(c, 0, 'Mystical Space Typhoon');
  return { ok: yes && !no, msg: `control ${yes}; with Invader ${no} (want false)` };
});

// Guardian Kay'est: can't be attacked; if it's the only monster, direct attacks are allowed
report('Guardian Kay\'est alone: the attacker can attack directly', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Guardian Kay\'est'] }); toBattle(g);
  const atk = g.prompt.opts.filter(o => o.key.startsWith('atk:')).map(o => o.label);
  declare(g, 'Vorse Raider'); if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { const names = g.prompt.opts.map(o => o.label + '/' + H.name(g, o.u)); if (names.some(n => /Kay/.test(n))) return { ok: false, msg: `attack targets [${names}]` }; E.act(g, [g.prompt.opts[0].key]); }
  run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 6100 && zone(g, 1, 'm').includes('Guardian Kay\'est'), msg: `attack options [${atk}]; B LP ${g.p[1].lp} (want 6100)` };
});

console.log(`\n${good} passed, ${bad} failed`);
