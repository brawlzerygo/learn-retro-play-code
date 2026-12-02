// Goat card rulings batch 04 (play/.audit/goat-rules/batch-04.json, goatformat.com Individual Card Rulings, Crass Clown to Dark Scorpion Combination):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our Goat period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-04.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 500) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const drive = (g, stop, watch = () => {}, n = 80) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (watch(g) === true) continue; if (!g.prompt || stop(g)) break; dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const idleB = g => g.prompt.type === 'idle' && g.prompt.p === 1;
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { const o = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => /end/i.test(o.key)); E.act(g, [o.key]); };
// pick the named card when a pick prompt for player p lists it
const pickIf = (g, p, n) => { if (g.prompt.type === 'pick' && g.prompt.p === p && g.prompt.opts.find(o => H.name(g, o.u) === n)) { pickName(g, n); return true; } return false; };

// ---- Crass Clown: "activates if it is Flip Summoned"
report('Crass Clown: Flip Summoned, it returns an opponent monster to the hand', () => {
  const g = duel({ m: [{ n: 'Crass Clown', pos: 'set' }] }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'flip:', 'Crass Clown')]);
  drive(g, idleA, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') { E.act(g, ['y']); return true; } return pickIf(g, 0, 'Vorse Raider'); });
  return { ok: names(g, 1, 'hand').includes('Vorse Raider'), msg: `B hand ${names(g, 1, 'hand')}; B monsters ${names(g, 1, 'm')} (want Vorse Raider back in hand)` };
});

// ---- Creeping Doom Manta: no Traps on its Normal Summon (both players), but Solemn Judgment can negate the Summon
report('Creeping Doom Manta: Torrential Tribute not usable on its Normal Summon; Solemn Judgment is', () => {
  const g = duel({ hand: ['Creeping Doom Manta'] }, { st: ['Torrential Tribute', 'Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Creeping Doom Manta')]);
  let tt = false, sj = false; drive(g, idleA, g => { if (offer(g, 1, 'Torrential Tribute')) tt = true; if (offer(g, 1, 'Solemn Judgment')) sj = true; });
  const g2 = duel({ hand: ['Vorse Raider'] }, { st: ['Torrential Tribute'] });
  H.passUntil(g2, p => p.type === 'idle'); E.act(g2, [optKey(g2, 'ns:', 'Vorse Raider')]);
  let ctl = false; drive(g2, idleA, g => { if (offer(g, 1, 'Torrential Tribute')) ctl = true; });
  return { ok: !tt && sj && ctl, msg: `Torrential offered ${tt} (want false), Solemn offered ${sj} (want true); control: Torrential offered on Vorse Raider ${ctl}` };
});

// ---- Curse of Darkness: the 1000 damage happens right after activation, so MST on Curse of Darkness still costs its activator 1000
report('Curse of Darkness: control, activating Pot of Greed costs 1000', () => {
  const g = duel({ hand: ['Pot of Greed'] }, { st: [{ n: 'Curse of Darkness', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed'); drive(g, idleA);
  return { ok: g.p[0].lp === 7000, msg: `A LP ${g.p[0].lp} (want 7000)` };
});
report('Curse of Darkness: Mystical Space Typhoon on it still costs its activator 1000', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Curse of Darkness', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mystical Space Typhoon');
  drive(g, idleA, g => pickIf(g, 0, 'Curse of Darkness'));
  return { ok: names(g, 1, 'gy').includes('Curse of Darkness') && g.p[0].lp === 7000, msg: `Curse in B GY ${names(g, 1, 'gy').includes('Curse of Darkness')}; A LP ${g.p[0].lp} (want 7000: damage on activation, before MST resolves)` };
});
report('Curse of Darkness: no damage when the Spell is negated by Magic Jammer', () => {
  const g = duel({ hand: ['Pot of Greed'] }, { hand: ['Mystic Tomato'], st: [{ n: 'Curse of Darkness', pos: 'up' }, 'Magic Jammer'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  let mj = false; drive(g, idleA, g => { if (!mj && offer(g, 1, 'Magic Jammer')) { mj = true; activate(g, 'Magic Jammer'); return true; } return false; });
  return { ok: mj && g.p[0].lp === 8000, msg: `Magic Jammer used ${mj}; A LP ${g.p[0].lp} (want 8000)` };
});

// ---- Curse of Royal: only against a card that destroys 1 (and only 1) Spell/Trap; never against Heavy Storm
report('Curse of Royal: control, can answer Mystical Space Typhoon', () => {
  const g = duel({ hand: ['Mystical Space Typhoon'] }, { st: ['Curse of Royal', 'Waboku'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mystical Space Typhoon');
  let cr = false; drive(g, idleA, g => { if (offer(g, 1, 'Curse of Royal')) cr = true; return pickIf(g, 0, 'Waboku'); });
  return { ok: cr, msg: `Curse of Royal offered ${cr} (want true)` };
});
report('Curse of Royal: cannot answer Heavy Storm (even when it is the only other Spell/Trap)', () => {
  const g = duel({ hand: ['Heavy Storm'] }, { st: ['Curse of Royal'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Heavy Storm');
  let cr = false; drive(g, idleA, g => { if (offer(g, 1, 'Curse of Royal')) cr = true; });
  return { ok: !cr, msg: `Curse of Royal offered ${cr} (want false)` };
});
// guard for the goat override (fix-a, 2026-12-01): a card that negates and destroys 1 Spell (no target) still counts
report('Curse of Royal: can answer Magic Jammer (negates and destroys 1 Spell, no target)', () => {
  const g = duel({ hand: ['Pot of Greed'], st: ['Curse of Royal'] }, { hand: ['Sangan'], st: ['Magic Jammer'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Pot of Greed');
  let mj = false, cr = false; drive(g, idleA, g => { if (!mj && offer(g, 1, 'Magic Jammer')) { mj = true; activate(g, 'Magic Jammer'); return true; } if (offer(g, 0, 'Curse of Royal')) cr = true; return pickIf(g, 1, 'Sangan'); });
  return { ok: mj && cr, msg: `Magic Jammer used ${mj}; Curse of Royal offered ${cr} (want true)` };
});

// ---- D.D. Designator: needs another card in your hand and a card in the opponent's hand; empty opponent hand at resolution = no effect
report('D.D. Designator: not usable as the only card in hand; usable with another card', () => {
  const g = duel({ hand: ['D.D. Designator'] }, { hand: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); const alone = !!offer(g, 0, 'D.D. Designator');
  const g2 = duel({ hand: ['D.D. Designator', 'Vorse Raider'] }, { hand: ['Sangan'] });
  H.passUntil(g2, p => p.type === 'idle'); const two = !!offer(g2, 0, 'D.D. Designator');
  const g3 = duel({ hand: ['D.D. Designator', 'Vorse Raider'] }, {});
  H.passUntil(g3, p => p.type === 'idle'); const empty = !!offer(g3, 0, 'D.D. Designator');
  return { ok: !alone && two && !empty, msg: `offered alone ${alone} (want false), with a 2nd card ${two} (want true), opponent hand empty ${empty} (want false)` };
});
report('D.D. Designator: opponent empties their hand in response, so nothing of yours is removed', () => {
  // B's only hand card is Waboku; B chains Dust Tornado (on A's Set Mirror Force) and Sets Waboku with it, so B's hand is empty when D.D. Designator resolves
  const g = duel({ hand: ['D.D. Designator', 'Vorse Raider'], st: ['Mirror Force'] }, { hand: ['Waboku'], st: ['Dust Tornado'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'D.D. Designator');
  let dt = false, decl = null;
  drive(g, idleA, g => {
    const p = g.prompt;
    if (p.p === 0 && p.type === 'pick' && /Declare/.test(p.text || '')) { const o = p.opts.find(o => o.label === 'Waboku') || p.opts[0]; decl = o.label; E.act(g, [o.key]); return true; }
    if (!dt && offer(g, 1, 'Dust Tornado')) { dt = true; activate(g, 'Dust Tornado'); return true; }
    if (p.p === 1 && p.type === 'yesno') { E.act(g, ['y']); return true; }
    return pickIf(g, 1, 'Mirror Force') || pickIf(g, 1, 'Waboku');
  });
  return { ok: dt && g.p[1].hand.length === 0 && names(g, 0, 'hand').includes('Vorse Raider'), msg: `declared ${decl}; Dust Tornado chained ${dt}; B hand ${g.p[1].hand.length}, B Set ${names(g, 1, 'st')}; A hand ${names(g, 0, 'hand')}, A banished ${names(g, 0, 'ban')} (want Vorse Raider kept in hand)` };
});

// ---- D.D. Scout Plane: removed by Nobleman of Crossout (face-down on the field, banished face-up), it comes back in the End Phase
report('D.D. Scout Plane: banished by Nobleman of Crossout, Special Summoned in that End Phase', () => {
  const g = duel({ hand: ['Nobleman of Crossout'] }, { m: [{ n: 'D.D. Scout Plane', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Nobleman of Crossout');
  drive(g, idleA, g => pickIf(g, 0, 'D.D. Scout Plane'));
  const ban = names(g, 1, 'ban').includes('D.D. Scout Plane');
  endTurn(g); drive(g, idleB, g => { if (g.prompt.type === 'yesno' && g.prompt.p === 1) { E.act(g, ['y']); return true; } return false; });
  return { ok: ban && names(g, 1, 'm').includes('D.D. Scout Plane'), msg: `banished first ${ban}; B monsters at B's turn ${names(g, 1, 'm')} (want D.D. Scout Plane back)` };
});

// ---- D.D. Survivor (and Dark Core): banished face-up from its controller's side, it comes back in the End Phase
report('D.D. Survivor: banished face-up by Dark Core, Special Summoned in that End Phase', () => {
  const g = duel({ hand: ['Dark Core', 'Mystic Tomato'] }, { m: ['D.D. Survivor'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Dark Core');
  drive(g, idleA, g => pickIf(g, 0, 'Mystic Tomato') || pickIf(g, 0, 'D.D. Survivor'));
  const ban = names(g, 1, 'ban').includes('D.D. Survivor');
  endTurn(g); drive(g, idleB, g => { if (g.prompt.type === 'yesno' && g.prompt.p === 1) { E.act(g, ['y']); return true; } return false; });
  return { ok: ban && names(g, 1, 'm').includes('D.D. Survivor'), msg: `banished first ${ban}; B monsters at B's turn ${names(g, 1, 'm')} (want D.D. Survivor back)` };
});

// ---- Dark Coffin: destroyed while Set (even by the opponent, even the turn it was Set), the opponent must take one of the two penalties
report('Dark Coffin: destroyed by the opponent\'s MST, the opponent discards or loses a monster', () => {
  const g = duel({ hand: ['Mystical Space Typhoon', 'Vorse Raider'], m: ['Summoned Skull'] }, { st: ['Dark Coffin'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Mystical Space Typhoon');
  drive(g, idleA, g => pickIf(g, 0, 'Dark Coffin'));
  const lost = names(g, 0, 'hand').length === 0 || names(g, 0, 'm').length === 0;
  return { ok: names(g, 1, 'gy').includes('Dark Coffin') && lost, msg: `A hand ${names(g, 0, 'hand')}, A monsters ${names(g, 0, 'm')} (want one of them lost)` };
});

// ---- Dark Paladin: can only be Special Summoned by Fusion Summon, so Monster Reborn can't bring it back even after a proper Fusion Summon
report('Dark Paladin: Fusion Summoned, then Tributed; Monster Reborn cannot target it', () => {
  const g = duel({ hand: ['Polymerization', 'Dark Magician', 'Buster Blader', 'Jinzo', 'Monster Reborn'], extra: ['Dark Paladin'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Polymerization');
  drive(g, idleA, g => pickIf(g, 0, 'Dark Paladin') || pickIf(g, 0, 'Dark Magician') || pickIf(g, 0, 'Buster Blader'));
  if (!names(g, 0, 'm').includes('Dark Paladin')) throw new Error('no Fusion Summon: monsters ' + names(g, 0, 'm') + ' ' + H.show(g));
  E.act(g, [optKey(g, 'ns:', 'Jinzo')]);
  drive(g, idleA, g => pickIf(g, 0, 'Dark Paladin'));
  if (!names(g, 0, 'gy').includes('Dark Paladin')) throw new Error('Paladin not Tributed: GY ' + names(g, 0, 'gy'));
  activate(g, 'Monster Reborn');
  let tgts = null; if (g.prompt.type === 'pick') tgts = g.prompt.opts.map(o => H.name(g, o.u));
  return { ok: tgts && tgts.includes('Dark Magician') && !tgts.includes('Dark Paladin'), msg: `Monster Reborn targets ${tgts} (want Dark Magician but not Dark Paladin)` };
});

// ---- Dark Ruler Ha Des: a monster its Fiend destroys in battle has its Graveyard effect negated (Sangan)
report('Dark Ruler Ha Des: Sangan destroyed by battle with it does not search', () => {
  const run = atk => { const g = duel({ m: [atk] }, { m: ['Sangan'], deckTop: ['Mystic Tomato', ...filler] });
    H.passUntil(g, p => p.type === 'idle'); attack(g, atk, 'Sangan');
    drive(g, idleA, g => { if (g.prompt.p === 1 && g.prompt.type === 'yesno') { E.act(g, ['y']); return true; } const o = offer(g, 1, 'Sangan'); if (o && g.prompt.type === 'respond') { E.act(g, [o.key]); return true; } return pickIf(g, 1, 'Mystic Tomato'); });
    return { gy: names(g, 1, 'gy').includes('Sangan'), hand: g.p[1].hand.length }; };
  const h = run('Dark Ruler Ha Des'), v = run('Vorse Raider');
  return { ok: h.gy && h.hand === 0 && v.hand === 1, msg: `after Ha Des: Sangan in GY ${h.gy}, B hand ${h.hand} (want 0); control after Vorse Raider: B hand ${v.hand} (want 1)` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
