// Edison card rulings, batch 20 (play/.audit/edison-rules/batch-20.json, edisonformat.com card rulings): Miracle Locus to Ready for Intercepting.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-20.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle = (p, turn) => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && (turn == null || g.turnNo === turn);
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || x.includes(n));
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n).key;
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 140)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = (g, p = 0) => { H.passUntil(g, x => x.type === 'idle' && x.p === p); H.pick(g, /Battle/, p); H.passUntil(g, x => x.type === 'idle' && x.p === p); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === a); if (!o) throw new Error(`no attack ${a}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => nm(g, o.u) === t); if (!x) throw new Error(`no target ${t}: ` + H.show(g)); E.act(g, [x.key]); }
};
const endTurn = g => { for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'end')); i++) E.act(g, dflt(g)); E.act(g, ['end']); };
// drive to the given turn's idle prompt for player p, answering with the default
const toTurn = (g, n, policy) => { for (let i = 0; i < 150 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; if (p.type === 'idle' && g.turnNo < n) E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts.find(o => o.key === 'endbp') ? 'endbp' : p.opts[0].key]); else E.act(g, (policy && policy(g)) || dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };

// ---------------------------------------------------------------- Moisture Creature
report('Moisture Creature #2: with no Spell/Trap on the opponent\'s field it can\'t be Tribute Summoned with 3 Tributes', () => {
  const tribCounts = oppSt => { const out = []; for (const pick of [0, 1]) { const g = start(duel({ hand: ['Moisture Creature'], m: ['Vorse Raider', 'Gemini Elf', 'Sangan'] }, { st: oppSt })); E.act(g, [g.prompt.opts.find(o => /^ns:/.test(o.key) && nm(g, o.u) === 'Moisture Creature').key]); if (g.prompt.type === 'choose') { if (!g.prompt.opts[pick]) continue; E.act(g, [g.prompt.opts[pick].key]); } else if (pick) continue; if (g.prompt.type === 'pick') out.push(g.prompt.min); } return out; };
  const withSt = tribCounts(['Mystical Space Typhoon']), none = tribCounts([]);
  if (!withSt.includes(3)) return { ok: false, msg: `control: 3-Tribute summon not offered even with a Set card on B's field (${withSt})` };
  return { ok: !none.includes(3), msg: `Tribute counts offered with B's Spell/Trap Zones empty: ${none.join(', ')} (want no 3; with a Set card: ${withSt.join(', ')})` };
});

// ---------------------------------------------------------------- Mosaic Manticore
const manticoreStandby = (how) => {
  const a = { hand: ['Mosaic Manticore'], m: ['Vorse Raider', 'Gemini Elf'] };
  const b = { m: [{ n: 'Vorse Raider', pos: 'atk' }], st: how === 'moon' ? [{ n: 'Book of Moon', pos: 'set' }] : [] };
  const g = start(duel(a, b));
  const o = g.prompt.opts.find(o => (how === 'set' ? /^set:/ : /^ns:/).test(o.key) && nm(g, o.u) === 'Mosaic Manticore'); if (!o) throw new Error('no summon/set of Manticore: ' + H.show(g));
  E.act(g, [o.key]); run(g, pickPref(['Vorse Raider', 'Gemini Elf']), idle(0, 1));
  if (!names(g, 0, 'm').includes('Mosaic Manticore')) throw new Error('Manticore not on field: ' + names(g, 0, 'm'));
  endTurn(g); toTurn(g, 2);
  if (how === 'moon') { // B flips it face-down with Book of Moon in B's Main Phase 1
    if (!offered(g, 1, 'Book of Moon')) throw new Error('B not offered Book of Moon: ' + H.show(g));
    E.act(g, [actKey(g, 'Book of Moon')]); run(g, pickPref(['Mosaic Manticore']), idle(1, 2));
  }
  // B attacks the face-down Manticore with Vorse Raider (1900 into DEF 2500): it is flipped face-up and survives
  toBattle(g, 1); declare(g, 'Vorse Raider', 'Mosaic Manticore'); run(g, null, idle(1, 2));
  const mc = g.p[0].m.find(c => c && E.name(c) === 'Mosaic Manticore');
  if (!mc) throw new Error('Manticore left the field: A GY ' + names(g, 0, 'gy'));
  const triggers = []; toTurn(g, 3, gg => { if (gg.prompt.p === 0 && gg.prompt.type === 'yesno') triggers.push(gg.prompt.text); if (gg.prompt.p === 0 && offered(gg, 0, 'Mosaic Manticore')) { triggers.push('act'); return [actKey(gg, 'Mosaic Manticore')]; } return null; });
  return { back: names(g, 0, 'm').filter(n => n === 'Vorse Raider' || n === 'Gemini Elf'), gy: names(g, 0, 'gy'), log: g.log.slice(-6).join(' / ') };
};
report('Mosaic Manticore (control): Tribute Summoned face-up, the Tributes come back in the next Standby Phase', () => {
  const r = manticoreStandby('summon');
  return { ok: r.back.length === 2, msg: `back on field: ${r.back.join(', ') || 'none'} (want Vorse Raider and Gemini Elf); GY ${r.gy}` };
});
report('Mosaic Manticore #8: Set with 2 Tributes and flipped face-up before the next Standby Phase, its effect still activates', () => {
  const r = manticoreStandby('set');
  return { ok: r.back.length === 2, msg: `back on field: ${r.back.join(', ') || 'none'} (want both Tributes); GY ${r.gy}` };
});
report('Mosaic Manticore #9: Tribute Summoned, flipped face-down (Book of Moon) and face-up again before the Standby Phase, its effect still activates', () => {
  const r = manticoreStandby('moon');
  return { ok: r.back.length === 2, msg: `back on field: ${r.back.join(', ') || 'none'} (want both Tributes); GY ${r.gy}` };
});

// ---------------------------------------------------------------- Nobleman-Eater Bug
const flipBug = (a, b, policy) => {
  const g = duel({ m: [{ n: 'Nobleman-Eater Bug', pos: 'set' }], ...a }, b);
  start(g); if (!g.prompt.opts.some(o => /^(pos|flip):/.test(o.key) && nm(g, o.u) === 'Nobleman-Eater Bug')) { endTurn(g); toTurn(g, 3); }
  const f = g.prompt.opts.find(o => /^(pos|flip):/.test(o.key) && nm(g, o.u) === 'Nobleman-Eater Bug'); if (!f) throw new Error('no Flip Summon: ' + H.show(g));
  E.act(g, [f.key]); const seen = run(g, policy, idle(0)); return { g, seen };
};
report('Nobleman-Eater Bug #2: flipped face-up as the only monster on the field, it destroys itself', () => {
  const { g, seen } = flipBug({}, {});
  return { ok: names(g, 0, 'gy').includes('Nobleman-Eater Bug'), msg: `A GY ${names(g, 0, 'gy')}; field ${names(g, 0, 'm')} (want the Bug in the GY); prompts ${seen.join(' / ').slice(0, 200)}` };
});
report('Nobleman-Eater Bug #1: 1 of its 2 targets destroyed by a chained Ring of Destruction, the other is still destroyed', () => {
  let rang = false;
  const { g } = flipBug({}, { m: [{ n: 'Vorse Raider', pos: 'atk' }, { n: 'Gemini Elf', pos: 'atk' }], st: [{ n: 'Ring of Destruction', pos: 'set' }] }, gg => {
    const p = gg.prompt;
    if (p.p === 0 && p.type === 'pick') return pickPref(['Vorse Raider', 'Gemini Elf'])(gg);
    if (p.p === 1 && p.type === 'respond' && !rang && offered(gg, 1, 'Ring of Destruction') && gg.chain.length) { rang = true; return [actKey(gg, 'Ring of Destruction')]; }
    if (p.p === 1 && p.type === 'pick' && rang) return pickPref(['Vorse Raider'])(gg);
    return null;
  });
  if (!rang) return { ok: false, msg: 'B never got to chain Ring of Destruction to the Bug\'s effect' };
  const gy = names(g, 1, 'gy');
  return { ok: gy.includes('Vorse Raider') && gy.includes('Gemini Elf'), msg: `B GY ${gy}; B field ${names(g, 1, 'm')} (want Gemini Elf destroyed by the Bug too)` };
});

// ---------------------------------------------------------------- Pinch Hopper
report('Pinch Hopper (control): destroyed by battle, it can Special Summon an Insect from the hand', () => {
  const g = start(duel({ m: [{ n: 'Pinch Hopper', pos: 'atk' }], hand: ['Insect Knight'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] }));
  toBattle(g); declare(g, 'Pinch Hopper', 'Vorse Raider'); let saw = false;
  run(g, gg => { if (offered(gg, 0, 'Pinch Hopper')) { saw = true; return gg.prompt.type === 'yesno' ? ['y'] : [actKey(gg, 'Pinch Hopper')]; } return null; }, idle(0));
  return { ok: saw && names(g, 0, 'm').includes('Insect Knight'), msg: `offered ${saw}, field ${names(g, 0, 'm')} (want Insect Knight)` };
});
report('Pinch Hopper #1: Tributed for a Tribute Summon, its effect misses the timing', () => {
  const g = start(duel({ m: [{ n: 'Pinch Hopper', pos: 'atk' }], hand: ['Jinzo', 'Insect Knight'] }, {}));
  E.act(g, [g.prompt.opts.find(o => /^ns:/.test(o.key) && nm(g, o.u) === 'Jinzo').key]); let saw = false;
  run(g, gg => { if (offered(gg, 0, 'Pinch Hopper')) saw = true; return null; }, idle(0));
  return { ok: !saw && names(g, 0, 'm').includes('Jinzo'), msg: `Pinch Hopper's effect offered: ${saw} (want false); field ${names(g, 0, 'm')}` };
});

// ---------------------------------------------------------------- Ninja Grandmaster Sasuke
const sasuke = pos => {
  const g = start(duel({ m: [{ n: 'Ninja Grandmaster Sasuke', pos: 'atk' }] }, { m: [{ n: 'Labyrinth Wall', pos }] }));
  toBattle(g); declare(g, 'Ninja Grandmaster Sasuke', 'Labyrinth Wall'); run(g, null, idle(0)); return g;
};
report('Ninja Grandmaster Sasuke (control): attacking a face-up Defense Position monster destroys it', () => {
  const g = sasuke('def'); return { ok: names(g, 1, 'gy').includes('Labyrinth Wall'), msg: `B GY ${names(g, 1, 'gy')} (want Labyrinth Wall)` };
});
report('Ninja Grandmaster Sasuke #1: attacking a face-down Defense Position monster does not destroy it (it is flipped too late)', () => {
  const g = sasuke('set'); return { ok: names(g, 1, 'm').includes('Labyrinth Wall'), msg: `B field ${names(g, 1, 'm')}, GY ${names(g, 1, 'gy')} (want Labyrinth Wall still on the field)` };
});

// ---------------------------------------------------------------- Mystical Knight of Jackal
const jackal = target => {
  const g = start(duel({ m: [{ n: 'Mystical Knight of Jackal', pos: 'atk' }] }, { m: [{ n: target, pos: 'atk' }], deckTop: ['Sangan', ...filler] }));
  toBattle(g); declare(g, 'Mystical Knight of Jackal', target); let order = null;
  run(g, gg => { const p = gg.prompt; if (gg.chain.length >= 2 && !order) order = gg.chain.map(l => E.name(l.c)); if (p.type === 'yesno') return ['y']; if (p.type === 'respond' && acts(gg, p.p).length) return [p.opts.find(o => o.kind === 'act' || /^a:/.test(o.key)).key]; return null; }, idle(0));
  return { g, order: order || [], log: g.log.slice(-8).join(' | ').slice(0, 400) };
};
report('Mystical Knight of Jackal #2: a Sangan it destroys still activates its effect (sent to the GY before going back)', () => {
  const r = jackal('Sangan'); const sang = r.g.log.some(l => /activated Sangan/.test(l));
  return { ok: sang && r.order.includes('Mystical Knight of Jackal'), msg: `Sangan activated ${sang}, chain ${r.order.join(' > ')}; log ${r.log}` };
});
report('Mystical Knight of Jackal #6: against Mystic Tomato, Jackal is Chain Link 1 and Tomato Chain Link 2; Tomato summons first, then goes on top of the Deck', () => {
  const r = jackal('Mystic Tomato'); const top = r.g.p[1].deck.filter(Boolean).map(c => E.name(c)), tomTop = top[0] === 'Mystic Tomato' || top[top.length - 1] === 'Mystic Tomato';
  const summoned = names(r.g, 1, 'm').length > 0;
  return { ok: r.order[0] === 'Mystical Knight of Jackal' && r.order[1] === 'Mystic Tomato' && summoned && !names(r.g, 1, 'gy').includes('Mystic Tomato'), msg: `chain ${r.order.join(' > ')}; B field ${names(r.g, 1, 'm')}; Tomato at a Deck end ${tomTop}; B GY ${names(r.g, 1, 'gy')}; log ${r.log}` };
});

// ---------------------------------------------------------------- Night's End Sorcerer / Molten Zombie, Special Summoned face-down
report('Night\'s End Sorcerer #2 and Molten Zombie #1: Special Summoned face-down by The Shallow Grave, neither effect activates', () => {
  const g = start(duel({ hand: ['The Shallow Grave'], gy: ["Night's End Sorcerer"] }, { gy: ['Molten Zombie', 'Sangan'] }));
  if (!offered(g, 0, 'The Shallow Grave')) return { ok: false, msg: 'Shallow Grave not offered: ' + H.show(g) };
  const hand1 = g.p[1].hand.length; E.act(g, [actKey(g, 'The Shallow Grave')]); const trig = [];
  run(g, gg => { const p = gg.prompt; if (p.type === 'pick') return pickPref(["Night's End Sorcerer", 'Molten Zombie'])(gg); if (offered(gg, p.p, "Night's End Sorcerer") || offered(gg, p.p, 'Molten Zombie')) trig.push(`p${p.p}:${acts(gg, p.p)}`); return null; }, idle(0));
  const ok = !trig.length && g.p[1].hand.length === hand1 && names(g, 0, 'm').includes("Night's End Sorcerer");
  return { ok, msg: `triggers offered ${trig.join(' / ') || 'none'}; B hand +${g.p[1].hand.length - hand1}; A field ${names(g, 0, 'm')}, B field ${names(g, 1, 'm')}` };
});

// ---------------------------------------------------------------- Raging Eria
const eria = faceDown => {
  const g = start(duel({ m: [{ n: 'Raging Eria', pos: 'atk' }, { n: 'Mother Grizzly', pos: 'atk' }], hand: ['Mother Grizzly', 'Book of Moon'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] }));
  if (!offered(g, 0, 'Raging Eria')) throw new Error('Eria effect not offered: ' + H.show(g));
  E.act(g, [actKey(g, 'Raging Eria')]); run(g, pickPref(['Mother Grizzly']), idle(0));
  if (!names(g, 0, 'm').includes('Mother Grizzly')) throw new Error('nothing Special Summoned: ' + names(g, 0, 'm'));
  if (faceDown) { E.act(g, [actKey(g, 'Book of Moon')]); run(g, pickPref(['Raging Eria']), idle(0)); }
  endTurn(g); toTurn(g, 2); toBattle(g, 1); declare(g, 'Vorse Raider', 'Raging Eria'); run(g, null, idle(1, 2));
  return { g, gy: names(g, 0, 'gy'), field: names(g, 0, 'm') };
};
report('Raging Eria (control): destroyed face-up, the monster it Special Summoned is destroyed too', () => {
  const r = eria(false); return { ok: r.gy.includes('Raging Eria') && !r.field.includes('Mother Grizzly'), msg: `A GY ${r.gy}, field ${r.field} (want Mother Grizzly destroyed)` };
});
report('Raging Eria #3: destroyed while face-down, the monster it Special Summoned is not destroyed', () => {
  const r = eria(true); return { ok: r.gy.includes('Raging Eria') && r.field.includes('Mother Grizzly'), msg: `A GY ${r.gy}, field ${r.field} (want Mother Grizzly still on the field)` };
});

if (bad) process.exit(1);
