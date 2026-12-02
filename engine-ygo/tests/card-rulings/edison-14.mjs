// Edison card rulings, batch 14 (play/.audit/edison-rules/batch-14.json, edisonformat.com card rulings): Spell of Pain to W-Wing Catapult.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-14.mjs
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
const offered = (g, p, n) => acts(g, p).some(x => x === n);
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n).key;
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
// answer prompts with policy(g) (an answer or null for the default) until stop(g)
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 120)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => nm(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const toTurn = (g, n) => { for (let i = 0; i < 120 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; if (p.type === 'idle') E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key]); else E.act(g, dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };

// ---------------------------------------------------------------- Volcanic Scattershot
report('Volcanic Scattershot #3: sent to the GY by Blaze Accelerator, its 500 damage does not activate (Edison UDE ruling)', () => {
  const g = start(duel({ st: [{ n: 'Blaze Accelerator', pos: 'up' }], hand: ['Volcanic Scattershot'] }, { m: ['Vorse Raider'] }));
  const o = g.prompt.opts.find(o => o.kind === 'act' && nm(g, o.u) === 'Blaze Accelerator'); if (!o) return { ok: false, msg: 'control: Blaze Accelerator effect not offered: ' + H.show(g) };
  E.act(g, [o.key]); run(g, pickPref(['Vorse Raider', 'Volcanic Scattershot']), idle0);
  const used = names(g, 0, 'gy').includes('Volcanic Scattershot'), killed = names(g, 1, 'gy').includes('Vorse Raider');
  return { ok: used && killed && g.p[1].lp === 8000, msg: `Scattershot sent ${used}, Vorse destroyed ${killed}, B LP ${g.p[1].lp} (want 8000)` };
});

// ---------------------------------------------------------------- Spellbinding Circle
report('Spellbinding Circle #6: activated on the attacking monster, the attack stops (no damage)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { st: [{ n: 'Spellbinding Circle', pos: 'set' }] });
  toBattle(g); declare(g, 'Vorse Raider');
  let used = false; run(g, g => { if (offered(g, 1, 'Spellbinding Circle') && !used) { used = true; return [actKey(g, 'Spellbinding Circle')]; } return pickPref(['Vorse Raider'])(g); }, g => idle0(g) && !g.inBattle && g.phase !== 'battle' && used, 40);
  return { ok: used && g.p[1].lp === 8000, msg: `Circle activated ${used}; B LP ${g.p[1].lp} (want 8000)` };
});

// ---------------------------------------------------------------- Summon Limit
// Scapegoat's own text forbids other Summons that turn, so "counts as 1 Summon" can only be seen as: all 4 tokens still arrive under Summon Limit
report('Summon Limit #3: Scapegoat is one Summon event, so it still brings out all 4 tokens under Summon Limit', () => {
  const g = start(duel({ hand: ['Scapegoat', 'Mystic Tomato'], st: [{ n: 'Summon Limit', pos: 'up' }] }, {}));
  if (!offered(g, 0, 'Scapegoat')) return { ok: false, msg: 'control: Scapegoat not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Scapegoat')]); run(g, null, idle0);
  const toks = g.p[0].m.filter(Boolean).length;
  return { ok: toks === 4, msg: `tokens ${toks} (want 4)` };
});
report('Summon Limit #5: Summons made before it resolved count; after 2 Summons, Call of the Haunted can’t be used', () => {
  const g = start(duel({ hand: ['Mystic Tomato', 'Monster Reborn'], gy: ['Vorse Raider', 'Sangan'], st: [{ n: 'Summon Limit', pos: 'set' }, { n: 'Call of the Haunted', pos: 'set' }] }, {}));
  E.act(g, [opt(g, 'ns:', 'Mystic Tomato').key]); run(g, null, idle0);
  E.act(g, [actKey(g, 'Monster Reborn')]); run(g, pickPref(['Vorse Raider']), idle0);
  const ctl = offered(g, 0, 'Call of the Haunted'); if (!ctl) return { ok: false, msg: 'control: Call not offered before Summon Limit ' + H.show(g) };
  E.act(g, [actKey(g, 'Summon Limit')]); run(g, null, idle0);
  const after = offered(g, 0, 'Call of the Haunted');
  return { ok: !after, msg: `Call offered before ${ctl}, after Summon Limit ${after} (want false)` };
});

// ---------------------------------------------------------------- The Shallow Grave / Vanity's Ruler
report('The Shallow Grave #2: can’t be activated when the opponent has no monster in the GY', () => {
  const g1 = start(duel({ hand: ['The Shallow Grave'], gy: ['Vorse Raider'] }, { gy: ['Sangan'] }));
  const ctl = offered(g1, 0, 'The Shallow Grave');
  const g2 = start(duel({ hand: ['The Shallow Grave'], gy: ['Vorse Raider'] }, {}));
  const o = offered(g2, 0, 'The Shallow Grave');
  return { ok: ctl && !o, msg: `offered with both GYs ${ctl} (want true), with B's GY empty ${o} (want false)` };
});
report('Vanity\'s Ruler #1: The Shallow Grave can’t be activated while Vanity\'s Ruler is in play', () => {
  const g = start(duel({ hand: ['The Shallow Grave'], gy: ['Vorse Raider'], m: ['Vanity\'s Ruler'] }, { gy: ['Sangan'] }));
  const o = offered(g, 0, 'The Shallow Grave');
  return { ok: !o, msg: `Shallow Grave offered with A's Vanity's Ruler face-up ${o} (want false)` };
});

// ---------------------------------------------------------------- can't be Special Summoned from the GY
report('Ultimate Ancient Gear Golem #3 / Spirit of the Pharaoh #1: Monster Reborn can’t revive them; The Last Warrior #3 stops Monster Reborn', () => {
  const c = start(duel({ hand: ['Monster Reborn'], gy: ['Vorse Raider'] }, {}));
  const ctl = offered(c, 0, 'Monster Reborn');
  const g1 = start(duel({ hand: ['Monster Reborn'], gy: ['Ultimate Ancient Gear Golem'] }, {}));
  const g2 = start(duel({ hand: ['Monster Reborn'], gy: ['Spirit of the Pharaoh'] }, {}));
  const g3 = start(duel({ hand: ['Monster Reborn'], gy: ['Vorse Raider'] }, { m: ['The Last Warrior from Another Planet'] }));
  const a = offered(g1, 0, 'Monster Reborn'), b = offered(g2, 0, 'Monster Reborn'), d = offered(g3, 0, 'Monster Reborn');
  return { ok: ctl && !a && !b && !d, msg: `control ${ctl}; UAGG ${a}, Spirit ${b}, under Last Warrior ${d} (want true, false, false, false)` };
});

// ---------------------------------------------------------------- Torapart
const torapart = (skill) => {
  const g = start(duel({ m: ['Torapart', 'Vorse Raider'], extra: ['Gaia Knight, the Force of Earth'] }, { st: [{ n: 'Mirror Force', pos: 'set' }, ...(skill ? [{ n: 'Skill Drain', pos: 'up' }] : [])] }));
  const s = opt(g, 'syn:'); if (!s) throw new Error('no Synchro Summon: ' + H.show(g));
  E.act(g, [s.key]); run(g, pickPref(['Torapart', 'Vorse Raider', 'Gaia Knight, the Force of Earth']), idle0);
  if (!names(g, 0, 'm').includes('Gaia Knight, the Force of Earth')) throw new Error('Gaia Knight not summoned: ' + names(g, 0, 'm'));
  toBattle(g); declare(g, 'Gaia Knight, the Force of Earth');
  let saw = false; run(g, g => { if (offered(g, 1, 'Mirror Force')) saw = true; return null; }, g => idle0(g) && g.p[1].lp < 8000, 40);
  return { saw, lp: g.p[1].lp };
};
report('Torapart #2: the opponent can’t activate Traps when the Synchro Monster made with it attacks (control: Mirror Force offered vs a plain attacker)', () => {
  const c = duel({ m: ['Vorse Raider'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] });
  toBattle(c); declare(c, 'Vorse Raider'); const ctl = offered(c, 1, 'Mirror Force');
  const r = torapart(false);
  return { ok: ctl && !r.saw, msg: `control Mirror offered ${ctl}; vs Torapart Synchro offered ${r.saw} (want false); B LP ${r.lp}` };
});
report('Torapart #9: with Skill Drain face-up, the Synchro Monster still keeps Torapart’s no-Traps effect', () => {
  const r = torapart(true);
  return { ok: !r.saw, msg: `Mirror Force offered with Skill Drain up ${r.saw} (want false); B LP ${r.lp}` };
});

// ---------------------------------------------------------------- Totem Dragon
report('Totem Dragon #3/#5: a face-down Totem Dragon counts as 2 Tributes for a Dragon, not for a non-Dragon', () => {
  const g = start(duel({ m: [{ n: 'Totem Dragon', pos: 'set' }], hand: ['Red-Eyes Black Dragon', 'Dark Magician'] }, {}));
  const d = !!opt(g, 'ns:', 'Red-Eyes Black Dragon'), m = !!opt(g, 'ns:', 'Dark Magician');
  return { ok: d && !m, msg: `Tribute Summon offered: Red-Eyes ${d} (want true), Dark Magician ${m} (want false)` };
});

// ---------------------------------------------------------------- Six Samurai substitutes
report('The Six Samurai - Yariza #14: Mirror Force destroying all face-up Six Samurai, none can be a substitute', () => {
  const g = duel({ m: ['The Six Samurai - Yariza', 'The Six Samurai - Nisashi'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] });
  toBattle(g); declare(g, 'The Six Samurai - Yariza');
  let used = false, asked = [];
  run(g, g => { const p = g.prompt; if (offered(g, 1, 'Mirror Force') && !used) { used = true; return [actKey(g, 'Mirror Force')]; } if (p.type === 'yesno' && p.p === 0) { asked.push(p.text); return ['y']; } return null; }, g => used && idle0(g), 40);
  const gy = names(g, 0, 'gy');
  const both = gy.includes('The Six Samurai - Yariza') && gy.includes('The Six Samurai - Nisashi');
  return { ok: used && both, msg: `Mirror used ${used}; A GY ${gy} (want both); substitute asked: ${asked.join(' / ').slice(0, 160) || 'no'}` };
});
report('The Six Samurai - Yariza #1/#8: destroyed by a card effect, another face-up Six Samurai can be destroyed instead (control)', () => {
  const g = start(duel({ m: ['The Six Samurai - Yariza', 'The Six Samurai - Nisashi'] }, { hand: ['Smashing Ground'] }, 1));
  // B (first) destroys A's highest-DEF monster: Yariza (DEF 1000?) / Nisashi; whichever is hit, the other replaces it
  E.act(g, [actKey(g, 'Smashing Ground')]); let asked = [];
  run(g, g => { const p = g.prompt; if (p.type === 'yesno' && p.p === 0) { asked.push(p.text); return ['y']; } return null; }, g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 1, 30);
  const left = names(g, 0, 'm');
  return { ok: left.length === 1 && asked.length > 0, msg: `A field after Smashing Ground ${left}; substitute asked: ${asked.join(' / ').slice(0, 160) || 'no'}` };
});

// ---------------------------------------------------------------- Vampire Lord
report('Vampire Lord #1: destroyed by the opponent’s card effect, it comes back in its owner’s next Standby Phase', () => {
  const g = duel({ m: ['Vampire Lord'] }, { hand: ['Smashing Ground'] });
  start(g); toTurn(g, 2); if (!offered(g, 1, 'Smashing Ground')) throw new Error('B no Smashing Ground ' + H.show(g));
  E.act(g, [actKey(g, 'Smashing Ground')]); run(g, null, g => g.prompt.type === 'idle' && g.prompt.p === 1);
  const inGy = names(g, 0, 'gy').includes('Vampire Lord');
  toTurn(g, 3); run(g, g => g.prompt.type === 'yesno' && g.prompt.p === 0 ? ['y'] : null, idle0);
  const back = names(g, 0, 'm').includes('Vampire Lord');
  return { ok: inGy && back, msg: `destroyed ${inGy}; back on A's field on turn 3 ${back} (want true)` };
});
report('Vampire Lord #12: destroyed because the opponent destroyed its Premature Burial, it does not come back', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Vampire Lord'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  start(g); E.act(g, [actKey(g, 'Premature Burial')]); run(g, pickPref(['Vampire Lord']), idle0);
  if (!names(g, 0, 'm').includes('Vampire Lord')) throw new Error('Vampire Lord not revived ' + names(g, 0, 'm'));
  toTurn(g, 2); E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, pickPref(['Premature Burial']), g => g.prompt.type === 'idle' && g.prompt.p === 1);
  const inGy = names(g, 0, 'gy').includes('Vampire Lord');
  toTurn(g, 3); run(g, g => g.prompt.type === 'yesno' && g.prompt.p === 0 ? ['y'] : null, idle0);
  const back = names(g, 0, 'm').includes('Vampire Lord');
  return { ok: inGy && !back, msg: `destroyed with Burial ${inGy}; back on turn 3 ${back} (want false)` };
});

// ---------------------------------------------------------------- The Immortal of Thunder
report('The Immortal of Thunder #2: destroyed while face-down, its owner does not lose 5000', () => {
  const g = start(duel({ m: [{ n: 'The Immortal of Thunder', pos: 'set' }], lp: 8000 }, { hand: ['Dark Hole'] }, 1));
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, null, g => g.prompt.type === 'idle' && g.prompt.p === 1);
  const d = names(g, 0, 'gy').includes('The Immortal of Thunder');
  return { ok: d && g.p[0].lp === 8000, msg: `destroyed ${d}; A LP ${g.p[0].lp} (want 8000)` };
});

if (bad) process.exit(1);
