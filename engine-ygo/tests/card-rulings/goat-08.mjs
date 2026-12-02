// Goat card rulings batch 08 (play/.audit/goat-rules/batch-08.json, goatformat.com Individual Card Rulings, Guardian Ceal to Kaiser Colosseum):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-08.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const run = (g, stop, hook = () => false, n = 80) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (!hook(g)) dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const idleB = g => g.prompt.type === 'idle' && g.prompt.p === 1;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const stNames = (g, p) => g.p[p].st.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const toBattle = g => { if (!g.prompt.opts.find(o => o.key.startsWith('atk') || o.key === 'endbp')) E.act(g, ['bp']); };
const attack = (g, n, tgt) => {
  toBattle(g);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick') { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else E.act(g, [g.prompt.opts.find(o => /end/i.test(o.key)).key]); };
const pickIf = (g, p, n) => { const P = g.prompt; if (P.type === 'pick' && P.p === p && P.opts.find(o => H.name(g, o.u) === n)) { if (P.min > 1) E.act(g, P.opts.slice(0, P.min).map(o => o.key)); else pickName(g, n); return true; } return false; };
const pickYes = (g, p) => { if (g.prompt.type === 'yesno' && g.prompt.p === p) { E.act(g, ['y']); return true; } return false; };
// use card n for player p the first time it is offered in a response window
const useOnce = (p, n, flag) => g => { const o = !flag.used && g.prompt.type === 'respond' && offer(g, p, n); if (o) { flag.used = true; E.act(g, [o.key]); return true; } return false; };
// attack options are one per target ("Attack <target>" / direct); list the labels for attacker n
const atkTargets = (g, n) => { toBattle(g); return g.prompt.opts.filter(o => o.key.startsWith('atk')).map(o => o.label.replace(/^Attack /, '')); };

// ---- Guardian Kay'est: can't be attacked; alone, it lets the opponent attack directly
report('Guardian Kay’est: with another monster beside it, Kay’est is not an attack target (control: the other is)', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: ['Guardian Kay\'est', 'Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); const t = atkTargets(g, 'Gemini Elf');
  return { ok: t.includes('Sangan') && !t.includes('Guardian Kay\'est'), msg: `targets ${t}` };
});
report('Guardian Kay’est: as the only monster, the opponent can attack directly', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: ['Guardian Kay\'est', 'Guardian Kay\'est'] });
  H.passUntil(g, p => p.type === 'idle'); toBattle(g);
  const k = optKey(g, 'atk', 'Gemini Elf'); E.act(g, [k]);
  if (g.prompt.type === 'pick') { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); if (!d) return { ok: false, msg: 'no direct attack: ' + H.show(g) }; E.act(g, [d.key]); }
  run(g, idleA);
  return { ok: g.p[1].lp === 6100, msg: `B LP ${g.p[1].lp} (want 6100)` };
});
report('Guardian Kay’est: Creature Swap with Kay’est as the opponent’s only monster switches nothing', () => {
  const g = duel({ hand: ['Creature Swap'], m: ['Gemini Elf'] }, { m: ['Guardian Kay\'est'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Creature Swap'); if (!o) return { ok: true, msg: 'Creature Swap not offered: nothing switches' };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf') || pickIf(g, 1, 'Guardian Kay\'est'));
  return { ok: mNames(g, 0).includes('Gemini Elf') && mNames(g, 1).includes('Guardian Kay\'est'), msg: `A ${mNames(g, 0)}; B ${mNames(g, 1)} (want no swap)` };
});

// ---- Heart of Clear Water
report('Heart of Clear Water: equipped to a 1900 ATK monster it is destroyed at once', () => {
  const g = duel({ hand: ['Heart of Clear Water'], m: ['Gemini Elf'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Heart of Clear Water'); if (!o) return { ok: false, msg: 'not offered on a 1900 ATK monster (ruling: you may equip it, then it is destroyed): ' + H.show(g) };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  return { ok: gyNames(g, 0).includes('Heart of Clear Water') && !stNames(g, 0).length, msg: `A S/T ${stNames(g, 0)}; A GY ${gyNames(g, 0)}` };
});
report('Heart of Clear Water: Rush Recklessly raising ATK to 1300+ destroys it', () => {
  const g = duel({ hand: ['Heart of Clear Water', 'Rush Recklessly'], m: ['Sangan'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Heart of Clear Water'); run(g, idleA, g => pickIf(g, 0, 'Sangan'));
  const eq = stNames(g, 0).includes('Heart of Clear Water');
  activate(g, 'Rush Recklessly'); run(g, idleA, g => pickIf(g, 0, 'Sangan'));
  return { ok: eq && gyNames(g, 0).includes('Heart of Clear Water'), msg: `equipped ${eq}; A GY ${gyNames(g, 0)}` };
});
report('Heart of Clear Water: the equipped monster survives battle but its controller takes the damage', () => {
  const g = duel({ m: ['Gemini Elf'] }, { m: ['Sangan'], hand: ['Heart of Clear Water'] }, 1);
  H.passUntil(g, p => p.type === 'idle' && p.p === 1); activate(g, 'Heart of Clear Water'); run(g, idleB, g => pickIf(g, 1, 'Sangan'));
  endTurn(g); run(g, idleA); attack(g, 'Gemini Elf', 'Sangan'); run(g, idleA);
  return { ok: mNames(g, 1).includes('Sangan') && g.p[1].lp === 7100, msg: `B field ${mNames(g, 1)}; B LP ${g.p[1].lp} (want 7100)` };
});

// ---- Heavy Mech Support Platform: Ring of Destruction destroys the Platform instead, no damage
report('Heavy Mech Support Platform: Ring of Destruction on the equipped monster destroys the Platform, 0 damage', () => {
  const g = duel({ m: ['X-Head Cannon', 'Heavy Mech Support Platform'] }, { st: [{ n: 'Ring of Destruction', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Heavy Mech Support Platform'); if (!o) return { ok: false, msg: 'Platform equip not offered: ' + H.show(g) };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'X-Head Cannon'));
  const eq = stNames(g, 0).includes('Heavy Mech Support Platform');
  const f = {}; toBattle(g);
  run(g, g => f.used && idleA(g), g => useOnce(1, 'Ring of Destruction', f)(g) || pickIf(g, 1, 'X-Head Cannon'), 40);
  return { ok: eq && f.used && mNames(g, 0).includes('X-Head Cannon') && gyNames(g, 0).includes('Heavy Mech Support Platform') && g.p[0].lp === 8000 && g.p[1].lp === 8000, msg: `equipped ${eq}; Ring used ${f.used}; A field ${mNames(g, 0)}; A GY ${gyNames(g, 0)}; LP ${g.p[0].lp}/${g.p[1].lp} (want 8000/8000)` };
});

// ---- Helpoemer: can't be Special Summoned from the GY for any reason
report('Helpoemer: Monster Reborn can’t pick it from the Graveyard (control: Sangan can be picked)', () => {
  const g = duel({ hand: ['Monster Reborn'], gy: ['Helpoemer', 'Sangan'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Monster Reborn');
  let opts = []; run(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { opts = g.prompt.opts.map(o => H.name(g, o.u)); pickName(g, 'Sangan'); return true; } return false; });
  return { ok: opts.includes('Sangan') && !opts.includes('Helpoemer'), msg: `pickable ${opts}` };
});

// ---- Hino-Kagu-Tsuchi: battle damage -> the opponent discards their hand before the next draw
report('Hino-Kagu-Tsuchi: after direct damage, the opponent discards their whole hand before drawing', () => {
  const g = duel({ m: ['Hino-Kagu-Tsuchi'] }, { hand: ['Sangan', 'Sangan', 'Gemini Elf'], deckTop: ['Exiled Force', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Hino-Kagu-Tsuchi'); run(g, idleA);
  endTurn(g); run(g, idleB);
  const hand = g.p[1].hand.map(c => E.name(c));
  return { ok: hand.length === 1 && hand[0] === 'Exiled Force' && gyNames(g, 1).filter(n => n === 'Sangan').length === 2, msg: `B LP ${g.p[1].lp}; B hand ${hand} (want Exiled Force only); B GY ${gyNames(g, 1)}` };
});

// ---- Imperial Order
report('Imperial Order: Spells can still be activated, their effects are negated (Pot of Greed draws nothing)', () => {
  const g = duel({ hand: ['Pot of Greed'] }, { st: [{ n: 'Imperial Order', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); const o = offer(g, 0, 'Pot of Greed');
  if (!o) return { ok: false, msg: 'Pot of Greed not offered' };
  E.act(g, [o.key]); run(g, idleA);
  return { ok: g.p[0].hand.length === 0 && gyNames(g, 0).includes('Pot of Greed'), msg: `A hand ${g.p[0].hand.length} (want 0)` };
});
report('Imperial Order: chained to Premature Burial, no monster is Special Summoned (LP still paid as a cost)', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Gemini Elf'] }, { st: [{ n: 'Imperial Order', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Premature Burial');
  const f = {}; run(g, idleA, g => pickIf(g, 0, 'Gemini Elf') || useOnce(1, 'Imperial Order', f)(g));
  return { ok: f.used && !mNames(g, 0).includes('Gemini Elf') && gyNames(g, 0).includes('Premature Burial'), msg: `IO used ${f.used}; A field ${mNames(g, 0)}; A GY ${gyNames(g, 0)}; A S/T ${stNames(g, 0)}` };
});
report('Imperial Order: with exactly 700 LP the controller can’t pay, and it is destroyed', () => {
  const g = duel({}, { st: [{ n: 'Imperial Order', pos: 'up' }], lp: 700 });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g);
  let asked = false; run(g, idleB, g => { if (g.prompt.type === 'yesno' && g.prompt.p === 1) { asked = true; E.act(g, ['y']); return true; } return false; }, 40);
  return { ok: g.p[1].lp === 700 && !stNames(g, 1).includes('Imperial Order'), msg: `pay asked ${asked}; B LP ${g.p[1].lp} (want 700, alive); B S/T ${stNames(g, 1)} (want no Imperial Order); winner ${g.winner}` };
});

// ---- Injection Fairy Lily: not at 2000 LP or below
const lily = lp => {
  const g = duel({ m: ['Injection Fairy Lily'], lp }, { m: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Injection Fairy Lily', 'Gemini Elf');
  let off = false; run(g, idleA, g => { if (offer(g, 0, 'Injection Fairy Lily') && g.prompt.type !== 'idle') { off = true; if (g.prompt.type === 'yesno') E.act(g, ['y']); else E.act(g, [offer(g, 0, 'Injection Fairy Lily').key]); return true; } return false; });
  return { g, off };
};
report('Injection Fairy Lily: offered at 8000 LP (control), Elf destroyed', () => { const r = lily(8000); return { ok: r.off && !mNames(r.g, 1).includes('Gemini Elf') && r.g.p[0].lp === 6000, msg: `offered ${r.off}; A LP ${r.g.p[0].lp}; B ${mNames(r.g, 1)}` }; });
report('Injection Fairy Lily: not offered at exactly 2000 LP', () => { const r = lily(2000); return { ok: !r.off && r.g.p[0].lp > 0, msg: `offered ${r.off} (want false); A LP ${r.g.p[0].lp}` }; });

// ---- Invasion of Flames: no Traps in response to its Normal Summon
const invasion = mon => {
  const g = duel({ hand: [mon] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', mon)]);
  let tt = false; run(g, idleA, g => { if (g.prompt.type === 'respond' && offer(g, 1, 'Torrential Tribute')) tt = true; return false; });
  return tt;
};
report('Invasion of Flames: Torrential Tribute is offered on a normal Normal Summon (control)', () => { const t = invasion('Gemini Elf'); return { ok: t, msg: `offered ${t}` }; });
report('Invasion of Flames: Torrential Tribute can’t be activated when it is Normal Summoned', () => { const t = invasion('Invasion of Flames'); return { ok: !t, msg: `offered ${t} (want false)` }; });

// ---- Jar Robber: only as the very next chain link to Pot of Greed
report('Jar Robber: chained to the opponent’s Pot of Greed, Pot is negated and Jar Robber’s player draws 1 (control)', () => {
  const g = duel({ hand: ['Pot of Greed'] }, { st: [{ n: 'Jar Robber', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  const f = {}; run(g, idleA, useOnce(1, 'Jar Robber', f));
  return { ok: f.used && g.p[0].hand.length === 0 && g.p[1].hand.length === 1, msg: `used ${f.used}; A hand ${g.p[0].hand.length} (want 0); B hand ${g.p[1].hand.length} (want 1)` };
});
report('Jar Robber: can’t be activated once Imperial Order is chained to Pot of Greed', () => {
  const g = duel({ hand: ['Pot of Greed'], st: [{ n: 'Jar Robber', pos: 'set' }] }, { st: [{ n: 'Imperial Order', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  const f = {}; let jr = false;
  run(g, idleA, g => { if (g.prompt.type === 'respond' && g.prompt.p === 0 && g.chain && g.chain.length >= 2 && offer(g, 0, 'Jar Robber')) jr = true; return useOnce(1, 'Imperial Order', f)(g); });
  return { ok: f.used && !jr, msg: `IO used ${f.used}; Jar Robber offered after IO ${jr} (want false)` };
});

// ---- Jowgen the Spiritualist: no Special Summons at all
report('Jowgen the Spiritualist: Monster Reborn and Scapegoat can’t be activated (control without Jowgen)', () => {
  const g0 = duel({ hand: ['Monster Reborn', 'Scapegoat'], gy: ['Gemini Elf'] }, {}); H.passUntil(g0, p => p.type === 'idle');
  const c = [!!offer(g0, 0, 'Monster Reborn'), !!offer(g0, 0, 'Scapegoat')];
  const g = duel({ hand: ['Monster Reborn', 'Scapegoat'], gy: ['Gemini Elf'] }, { m: ['Jowgen the Spiritualist'] }); H.passUntil(g, p => p.type === 'idle');
  const w = [!!offer(g, 0, 'Monster Reborn'), !!offer(g, 0, 'Scapegoat')];
  if (w[0]) { activate(g, 'Monster Reborn'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf')); }
  return { ok: c[0] && c[1] && (!w[0] || !mNames(g, 0).includes('Gemini Elf')) && !w[1], msg: `control ${c}; with Jowgen Reborn/Scapegoat offered ${w} (want false,false); A field ${mNames(g, 0)}` };
});

// ---- Jam Breeding Machine: no Scapegoat, may Set but not Normal Summon
report('Jam Breeding Machine: Scapegoat can’t be activated; a monster can be Set but not Normal Summoned', () => {
  const g = duel({ hand: ['Scapegoat', 'Gemini Elf'], st: [{ n: 'Jam Breeding Machine', pos: 'up' }] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const sg = !!offer(g, 0, 'Scapegoat'), ns = g.prompt.opts.some(o => o.key.startsWith('ns:')), set = g.prompt.opts.some(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Gemini Elf');
  return { ok: !sg && !ns && set, msg: `Scapegoat ${sg} (want false); Normal Summon ${ns} (want false); Set ${set} (want true)` };
});

// ---- Kaiser Colosseum
report('Kaiser Colosseum: the opponent with as many monsters can’t Normal Summon or use Monster Reborn, but can Flip Summon', () => {
  const g = duel({ m: ['Gemini Elf'], st: [{ n: 'Kaiser Colosseum', pos: 'up' }] }, { m: [{ n: 'Sangan', pos: 'set' }], hand: ['Exiled Force', 'Monster Reborn'], gy: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); endTurn(g); run(g, idleB);
  const ns = g.prompt.opts.some(o => (o.key.startsWith('ns:') || o.key.startsWith('set:')) && H.name(g, o.u) === 'Exiled Force');
  const mr = !!offer(g, 1, 'Monster Reborn');
  const flip = g.prompt.opts.some(o => o.key.startsWith('flip') && H.name(g, o.u) === 'Sangan');
  return { ok: !ns && !mr && flip, msg: `Summon/Set Exiled Force ${ns} (want false); Monster Reborn ${mr} (want false); Flip Summon Sangan ${flip} (want true)` };
});

// ---- Horus LV6: Level Up! sends it as a cost even though it is unaffected by Spells
report('Horus LV6: Level Up! can send it and Special Summon Horus LV8', () => {
  const g = duel({ hand: ['Level Up!'], m: ['Horus the Black Flame Dragon LV6'], deckTop: ['Horus the Black Flame Dragon LV8', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Level Up!'); if (!o) return { ok: false, msg: 'Level Up! not offered: ' + H.show(g) };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'Horus the Black Flame Dragon LV6') || pickIf(g, 0, 'Horus the Black Flame Dragon LV8'));
  return { ok: mNames(g, 0).includes('Horus the Black Flame Dragon LV8'), msg: `A field ${mNames(g, 0)}` };
});

// ---- Horus' Servant: the opponent can't target Horus
report('Horus’ Servant: Book of Moon can’t target Horus LV4 (control: it can without Servant)', () => {
  const mk = sv => { const g = duel({ hand: ['Book of Moon'] }, { m: ['Horus the Black Flame Dragon LV4', ...(sv ? [{ n: 'Horus\' Servant', pos: 'def' }] : [])] }); H.passUntil(g, p => p.type === 'idle');
    const o = offer(g, 0, 'Book of Moon'); if (!o) return []; E.act(g, [o.key]); const P = g.prompt; return P.type === 'pick' ? P.opts.map(o => H.name(g, o.u)) : []; };
  const c = mk(false), w = mk(true);
  return { ok: c.includes('Horus the Black Flame Dragon LV4') && !w.includes('Horus the Black Flame Dragon LV4'), msg: `targets without Servant ${c}; with Servant ${w}` };
});

// ---- Hand of Nephthys: Royal Oppression chained negates the Special Summon
report('Hand of Nephthys: Royal Oppression chained to it stops Sacred Phoenix', () => {
  const g = duel({ m: ['Hand of Nephthys', 'Sangan'], deckTop: ['Sacred Phoenix of Nephthys', ...filler] }, { st: [{ n: 'Royal Oppression', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Hand of Nephthys'); if (!o) return { ok: false, msg: 'Hand not offered: ' + H.show(g) };
  E.act(g, [o.key]); const f = {};
  run(g, idleA, g => pickIf(g, 0, 'Sangan') || pickIf(g, 0, 'Sacred Phoenix of Nephthys') || useOnce(1, 'Royal Oppression', f)(g));
  return { ok: f.used && !mNames(g, 0).includes('Sacred Phoenix of Nephthys'), msg: `Oppression used ${f.used}; A field ${mNames(g, 0)}; B LP ${g.p[1].lp}` };
});

// ---- Interdimensional Matter Transporter: a borrowed monster returns, then goes back to its owner
report('Interdimensional Matter Transporter: a Change of Heart monster banished by it ends the turn on its owner’s side', () => {
  const g = duel({ hand: ['Change of Heart'], st: [{ n: 'Interdimensional Matter Transporter', pos: 'set' }] }, { m: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const took = mNames(g, 0).includes('Gemini Elf');
  activate(g, 'Interdimensional Matter Transporter'); run(g, idleA, g => pickIf(g, 0, 'Gemini Elf'));
  const ban = g.p[0].ban.concat(g.p[1].ban).some(c => E.name(c) === 'Gemini Elf');
  endTurn(g); run(g, idleB);
  return { ok: took && ban && mNames(g, 1).includes('Gemini Elf') && !mNames(g, 0).includes('Gemini Elf'), msg: `took ${took}; banished ${ban}; A ${mNames(g, 0)}; B ${mNames(g, 1)} (want Elf on B)` };
});

// ---- Inferno Fire Blast: Red-Eyes can't attack; if Magic Jammer negates it, Red-Eyes can attack
const ifb = jam => {
  const g = duel({ hand: ['Inferno Fire Blast'], m: ['Red-Eyes Black Dragon'] }, { hand: ['Sangan'], ...(jam ? { st: [{ n: 'Magic Jammer', pos: 'set' }] } : {}) });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Inferno Fire Blast');
  const f = {}; run(g, idleA, g => pickIf(g, 0, 'Red-Eyes Black Dragon') || pickIf(g, 1, 'Sangan') || (jam && useOnce(1, 'Magic Jammer', f)(g)));
  toBattle(g); const can = g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Red-Eyes Black Dragon');
  return { lp: g.p[1].lp, can, used: f.used };
};
report('Inferno Fire Blast: 2400 damage and Red-Eyes can’t attack that turn', () => { const r = ifb(false); return { ok: r.lp === 5600 && !r.can, msg: `B LP ${r.lp} (want 5600); Red-Eyes can attack ${r.can} (want false)` }; });
report('Inferno Fire Blast: negated by Magic Jammer, Red-Eyes can still attack', () => { const r = ifb(true); return { ok: r.used && r.lp === 8000 && r.can, msg: `Jammer ${r.used}; B LP ${r.lp}; Red-Eyes can attack ${r.can} (want true)` }; });

// ---- Harpie Lady 3: the monster that battled her can't attack for the opponent's next 2 turns
report('Harpie Lady 3: Big Shield Gardna she attacked can’t attack on its next 2 turns, then can', () => {
  const g = duel({ m: ['Harpie Lady 3'] }, { m: [{ n: 'Big Shield Gardna', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Harpie Lady 3', 'Big Shield Gardna'); run(g, idleA);
  const res = [];
  for (let t = 0; t < 3; t++) {
    endTurn(g); run(g, idleB); toBattle(g);
    res.push(g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Big Shield Gardna'));
    endTurn(g); run(g, idleA);
  }
  return { ok: !res[0] && !res[1] && res[2], msg: `Gardna can attack on B's turns ${res} (want false,false,true); Gardna pos ${JSON.stringify(g.p[1].m.filter(Boolean).map(c => c.pos))}` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
