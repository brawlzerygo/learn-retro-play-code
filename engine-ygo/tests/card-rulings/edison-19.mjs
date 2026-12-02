// Edison card rulings, batch 19 (play/.audit/edison-rules/batch-19.json, edisonformat.com card rulings): Helping Robo for Combat to Miracle Jurassic Egg.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-19.mjs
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
const dflt = g => { const p = g.prompt; if (p.type === 'idle' && p.opts.some(o => o.key === 'endbp')) return ['endbp']; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 120)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => nm(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const afterBattle = g => idle0(g) && !g.prompt.opts.some(o => o.key === 'endbp');   // back in Main Phase 2
// watch every prompt until stop: did player p get offered card n?
const watch = (g, p, n, stop, policy, steps = 60) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, steps); return saw; };
const toTurn = (g, n, policy) => { for (let i = 0; i < 160 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; const pol = policy && policy(g); if (pol) E.act(g, pol); else if (p.type === 'idle') E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key]); else E.act(g, dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };

// ---------------------------------------------------------------- Hero Counterattack
const heroCounter = hand => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Elemental HERO Ocean', pos: 'atk' }], st: [{ n: 'Hero Counterattack', pos: 'set' }], hand });
  toBattle(g); declare(g, 'Vorse Raider', 'Elemental HERO Ocean');
  return watch(g, 1, 'Hero Counterattack', afterBattle);
};
report('Hero Counterattack control: offered when an Elemental HERO is destroyed by battle and one is in hand', () => {
  const saw = heroCounter(['Elemental HERO Stratos']); return { ok: saw, msg: `offered ${saw} (want true)` };
});
report('Hero Counterattack #2: can be activated with no Elemental HERO in hand', () => {
  const saw = heroCounter(['Mystic Tomato']); return { ok: saw, msg: `offered ${saw} (want true)` };
});

// ---------------------------------------------------------------- King of the Skull Servants
const tomato = top => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }], deckTop: [top, ...Array(10).fill('Vorse Raider')] });
  toBattle(g); declare(g, 'Vorse Raider', 'Mystic Tomato');
  const saw = watch(g, 1, 'Mystic Tomato', afterBattle, g => offered(g, 1, 'Mystic Tomato') ? (g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Mystic Tomato')]) : pickPref([top])(g));
  return { saw, field: names(g, 1, 'm') };
};
report('Mystic Tomato control: can Special Summon Skull Servant (300 ATK)', () => {
  const r = tomato('Skull Servant'); return { ok: r.saw && r.field.includes('Skull Servant'), msg: `offered ${r.saw}, B field ${r.field} (want Skull Servant)` };
});
report('King of the Skull Servants #2: ? ATK, so Mystic Tomato can’t Special Summon it', () => {
  const r = tomato('King of the Skull Servants'); return { ok: !r.field.includes('King of the Skull Servants'), msg: `Tomato offered ${r.saw}, B field ${r.field} (want no King)` };
});

// ---------------------------------------------------------------- Masked Sorcerer
report('Masked Sorcerer #0: battle damage it deals when attacked in Defense Position draws a card', () => {
  const g = duel({ m: ['Skull Servant'] }, { m: [{ n: 'Masked Sorcerer', pos: 'def' }] });
  toBattle(g); const h0 = g.p[1].hand.length; declare(g, 'Skull Servant', 'Masked Sorcerer');
  run(g, g => g.prompt.type === 'yesno' ? ['y'] : null, afterBattle);
  return { ok: g.p[0].lp === 8000 - 1100 && g.p[1].hand.length === h0 + 1, msg: `A LP ${g.p[0].lp} (want 6900); B hand ${h0} -> ${g.p[1].hand.length} (want +1)` };
});

// ---------------------------------------------------------------- Kaiser Glider
report('Kaiser Glider #1: in Attack Position vs a monster with the same ATK, only the other monster is destroyed', () => {
  const g = duel({ m: ['Kaiser Glider'] }, { m: [{ n: 'Jinzo', pos: 'atk' }] });
  toBattle(g); declare(g, 'Kaiser Glider', 'Jinzo'); run(g, null, afterBattle);
  return { ok: names(g, 0, 'm').includes('Kaiser Glider') && names(g, 1, 'gy').includes('Jinzo'), msg: `A field ${names(g, 0, 'm')}; B GY ${names(g, 1, 'gy')}` };
});

// ---------------------------------------------------------------- Hydrogeddon
const hydro = target => {
  const g = duel({ m: ['Hydrogeddon'], deckTop: ['Hydrogeddon', ...filler] }, { m: [{ n: target, pos: 'atk' }] });
  toBattle(g); declare(g, 'Hydrogeddon', target);
  return watch(g, 0, 'Hydrogeddon', afterBattle);
};
report('Hydrogeddon control: destroying a weaker monster offers the Special Summon', () => { const s = hydro('Mystic Tomato'); return { ok: s, msg: `offered ${s} (want true)` }; });
report('Hydrogeddon #0: both destroyed in an equal-ATK battle, no Special Summon', () => { const s = hydro('Hydrogeddon'); return { ok: !s, msg: `offered ${s} (want false)` }; });

// ---------------------------------------------------------------- Magical Dimension
// #4: if you choose not to destroy, the summoned Spellcaster can be hit by Torrential; if you destroy, Torrential misses the timing
const magDim = destroy => {
  const g = start(duel({ m: ['Skilled Dark Magician'], hand: ['Magical Dimension', 'Dark Magician'] }, { m: ['Vorse Raider'], st: [{ n: 'Torrential Tribute', pos: 'set' }] }));
  if (!offered(g, 0, 'Magical Dimension')) throw new Error('control: Magical Dimension not offered ' + H.show(g));
  E.act(g, [actKey(g, 'Magical Dimension')]);
  return watch(g, 1, 'Torrential Tribute', idle0, g => { const p = g.prompt; if (p.p === 0 && p.type === 'yesno') return [destroy ? 'y' : 'n']; if (p.p === 0 && p.type === 'pick') return pickPref(['Skilled Dark Magician', 'Dark Magician', 'Vorse Raider'])(g) && (p.opts.some(o => nm(g, o.u) === 'Vorse Raider') ? [p.opts.find(o => nm(g, o.u) === 'Vorse Raider').key] : null); return null; });
};
report('Magical Dimension #4 control: no destroy chosen, Torrential Tribute can answer the Special Summon', () => { const s = magDim(false); return { ok: s, msg: `Torrential offered ${s} (want true)` }; });
report('Magical Dimension #4: a monster destroyed after the summon, Torrential Tribute misses the timing', () => { const s = magDim(true); return { ok: !s, msg: `Torrential offered ${s} (want false)` }; });

// ---------------------------------------------------------------- Levia-Dragon - Daedalus
report('Levia-Dragon - Daedalus #3: flipped face-down in a chain, it is still not destroyed by its own effect', () => {
  const g = start(duel({ m: ['Levia-Dragon - Daedalus'], fz: 'Umi' }, { m: ['Vorse Raider'], st: [{ n: 'Book of Moon', pos: 'set' }] }));
  if (!offered(g, 0, 'Levia-Dragon - Daedalus')) return { ok: false, msg: 'control: Levia effect not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Levia-Dragon - Daedalus')]); let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Book of Moon')) { used = true; return [actKey(g, 'Book of Moon')]; } return pickPref(['Levia-Dragon - Daedalus', 'Umi'])(g); }, idle0);
  return { ok: used && names(g, 0, 'm').includes('Levia-Dragon - Daedalus') && names(g, 1, 'gy').includes('Vorse Raider'), msg: `Book used ${used}; A field ${names(g, 0, 'm')}; A GY ${names(g, 0, 'gy')}; B GY ${names(g, 1, 'gy')}` };
});

// ---------------------------------------------------------------- Lady Assailant of Flames
// #1: removing the top 3 is part of the resolution, not a cost; if the effect is negated (Divine Wrath) nothing is removed
report('Lady Assailant of Flames #1: removing 3 cards is part of the effect; negated by Divine Wrath, none are removed', () => {
  const g = start(duel({ m: [{ n: 'Lady Assailant of Flames', pos: 'set' }] }, { hand: ['Mystic Tomato'], st: [{ n: 'Divine Wrath', pos: 'set' }] }));
  const f = opt(g, 'pos:', 'Lady Assailant of Flames') || g.prompt.opts.find(o => nm(g, o.u) === 'Lady Assailant of Flames' && /Flip/i.test(o.label || ''));
  if (!f) return { ok: false, msg: 'no Flip Summon offered ' + H.show(g) };
  E.act(g, [f.key]); let used = false;
  run(g, g => { if (!used && offered(g, 1, 'Divine Wrath')) { used = true; return [actKey(g, 'Divine Wrath')]; } return null; }, idle0);
  return { ok: used && g.p[0].ban.length === 0, msg: `Divine Wrath used ${used}; A banished ${g.p[0].ban.length} (want 0); B LP ${g.p[1].lp}` };
});

// ---------------------------------------------------------------- Majestic Mech - Goryu
// #0/#1: it remembers it was Summoned with 1 Tribute even after being flipped face-down; face-up again in a later End Phase, it is sent to the GY
report('Majestic Mech - Goryu control: Summoned with 1 Tribute, it sends itself to the GY in that End Phase', () => {
  const g = start(duel({ hand: ['Majestic Mech - Goryu'], m: ['Vorse Raider'] }, {}));
  E.act(g, [g.prompt.opts.find(o => o.key.startsWith('ns:') && nm(g, o.u) === 'Majestic Mech - Goryu').key]);
  run(g, pickPref(['Vorse Raider']), idle0);
  if (!names(g, 0, 'm').includes('Majestic Mech - Goryu')) return { ok: false, msg: 'not summoned: ' + names(g, 0, 'm') };
  toTurn(g, 2);
  return { ok: names(g, 0, 'gy').includes('Majestic Mech - Goryu'), msg: `A GY ${names(g, 0, 'gy')} (want Goryu)` };
});
report('Majestic Mech - Goryu #0: flipped face-down then face-up again, it still sends itself to the GY in a later End Phase', () => {
  const g = start(duel({ hand: ['Majestic Mech - Goryu'], m: ['Vorse Raider'] }, { st: [{ n: 'Book of Moon', pos: 'set' }] }));
  const ns = g.prompt.opts.filter(o => o.key.startsWith('ns:') && nm(g, o.u) === 'Majestic Mech - Goryu');
  if (!ns.length) return { ok: false, msg: 'no Normal Summon of Goryu ' + H.show(g) };
  E.act(g, [ns[0].key]); let used = false;
  run(g, g => { const p = g.prompt; if (p.p === 0 && (p.type === 'choose' || p.type === 'yesno') && /1|one|Tribute/i.test(JSON.stringify(p.opts.map(o => o.label)) + p.text)) { const o = p.opts.find(o => /1 Tribute|one Tribute|fewer/i.test(o.label || '')); if (o) return [o.key]; if (p.type === 'yesno') return ['y']; } if (!used && offered(g, 1, 'Book of Moon') && names(g, 0, 'm').includes('Majestic Mech - Goryu')) { used = true; return [actKey(g, 'Book of Moon')]; } return pickPref(['Vorse Raider', 'Majestic Mech - Goryu'])(g); }, idle0);
  if (!names(g, 0, 'm').includes('Majestic Mech - Goryu')) return { ok: false, msg: 'Goryu not summoned with 1 Tribute: field ' + names(g, 0, 'm') };
  if (!used) return { ok: false, msg: 'Book of Moon never used on Goryu' };
  toTurn(g, 3);   // turn 1 and 2 End Phases: Goryu is face-down, stays
  if (!names(g, 0, 'm').includes('Majestic Mech - Goryu')) return { ok: false, msg: 'Goryu left before turn 3: GY ' + names(g, 0, 'gy') };
  const f = g.prompt.opts.find(o => nm(g, o.u) === 'Majestic Mech - Goryu' && (/^pos:/.test(o.key) || /Flip/i.test(o.label || '')));
  if (!f) return { ok: false, msg: 'no Flip Summon for Goryu on turn 3 ' + H.show(g) };
  E.act(g, [f.key]); run(g, null, idle0);
  const up = g.p[0].m.filter(Boolean).find(c => E.name(c) === 'Majestic Mech - Goryu'); const pos = up && (up.pos || up.position || (up.faceUp === false ? 'down' : '?'));
  toTurn(g, 4);
  return { ok: names(g, 0, 'gy').includes('Majestic Mech - Goryu'), msg: `Goryu after Flip Summon pos ${JSON.stringify(pos)}; after turn 3 End Phase A GY ${names(g, 0, 'gy')}; field ${names(g, 0, 'm')} (want Goryu in GY)` };
});

// ---------------------------------------------------------------- Horus the Black Flame Dragon LV4
const horus = withIMT => {
  const g = duel({ m: ['Horus the Black Flame Dragon LV4'], deckTop: ['Horus the Black Flame Dragon LV6', ...filler], st: withIMT ? [{ n: 'Interdimensional Matter Transporter', pos: 'set' }] : [] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }] }, 1);
  toTurn(g, 2);   // B goes first and passes, so A's Set IMT is not "Set this turn"
  toBattle(g); declare(g, 'Horus the Black Flame Dragon LV4', 'Mystic Tomato');
  run(g, g => g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'endbp') ? ['endbp'] : null, g => idle0(g) && !g.prompt.opts.some(o => o.key === 'endbp'));
  if (!names(g, 1, 'gy').includes('Mystic Tomato')) throw new Error('Horus did not destroy Tomato');
  if (withIMT) { // in Main Phase 2, banish Horus with IMT
    if (!offered(g, 0, 'Interdimensional Matter Transporter')) throw new Error('IMT not offered; A S/T ' + names(g, 0, 'st') + ' field ' + names(g, 0, 'm') + ' ' + H.show(g));
    E.act(g, [actKey(g, 'Interdimensional Matter Transporter')]); run(g, pickPref(['Horus the Black Flame Dragon LV4']), idle0);
    if (!names(g, 0, 'ban').includes('Horus the Black Flame Dragon LV4')) throw new Error('Horus not banished: ' + names(g, 0, 'ban'));
  }
  let saw = false;
  for (let i = 0; i < 40 && g.prompt && g.turnNo === 2; i++) { if (offered(g, 0, 'Horus the Black Flame Dragon LV4')) { saw = true; break; } const p = g.prompt; E.act(g, p.type === 'idle' ? [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key] : dflt(g)); }
  if (withIMT && !saw) throw new Error(`not offered; Horus back on the field: ${names(g, 0, 'm').includes('Horus the Black Flame Dragon LV4')}`);
  return saw;
};
report('Horus LV4 control: after destroying a monster, its End Phase effect is offered', () => { const s = horus(false); return { ok: s, msg: `offered ${s} (want true)` }; });
report('Horus LV4 #3: banished by Interdimensional Matter Transporter and back in the End Phase, it can still level up', () => { const s = horus(true); return { ok: s, msg: `offered ${s} (want true)` }; });

if (bad) process.exit(1);
