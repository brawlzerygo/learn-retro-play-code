// Goat card rulings batch 05 (play/.audit/goat-rules/batch-05.json, goatformat.com Individual Card Rulings): scenario checks
// for the rulings where the engine (today's YGOPro scripts plus our Goat period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-05.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
// known open items, listed in GOAT_RULES.md (not counted as failures): Different Dimension Dragon fixed in the Goat Raigeki, Mirror Force and Fissure scripts
const OPEN = /^$/;
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok && OPEN.test(what)) { console.log(`OPEN ${what}: ${r.msg}`); return; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle') && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n);
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const drive = (g, stop, watch = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (watch(g) === true) continue; dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const mCards = (g, p) => g.p[p].m.filter(Boolean);
const mNames = (g, p) => mCards(g, p).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const toBP = g => { if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0); };
const attack = (g, n, tgt) => {
  toBP(g); E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { const o = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => /end/i.test(o.key)); E.act(g, [o.key]); };
// play on with defaults (idle: end the turn) until stop(g)
const runTo = (g, stop, watch = () => {}, n = 200) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (watch(g) === true) continue; if (g.prompt.type === 'idle') endTurn(g); else dflt(g); } };
const logHas = (g, re) => g.log.some(l => re.test(l));

// ---- Dark Snake Syndrome
// The preset duel's turn 1 has a Standby Phase too, so turns 1/3/5 deal 200/400/800.
report('Dark Snake Syndrome: both players take damage in its controller\'s Standby Phase, doubling each time (200, 400, 800)', () => {
  const g = duel({ st: [{ n: 'Dark Snake Syndrome', pos: 'up' }] }, {});
  runTo(g, g => g.turnNo === 3 && idleA(g)); const l3 = [g.p[0].lp, g.p[1].lp];
  runTo(g, g => g.turnNo === 5 && idleA(g)); const l5 = [g.p[0].lp, g.p[1].lp];
  return { ok: l3[0] === 7400 && l3[1] === 7400 && l5[0] === 6600 && l5[1] === 6600, msg: `LP after turn 3 ${l3}, after turn 5 ${l5} (want 7400/7400 then 6600/6600; B's turns deal nothing)` };
});
report('Dark Snake Syndrome: still counts its Standby Phases while negated by Imperial Order (800 on turn 5 once Order is gone)', () => {
  // B's Imperial Order negates it in A's turn-1 and turn-3 Standby Phases; A removes the Order with Dust Tornado in turn 3; turn 5 should deal 800 (200, 400 counted while negated).
  const g = duel({ st: [{ n: 'Dark Snake Syndrome', pos: 'up' }, 'Dust Tornado'] }, { st: [{ n: 'Imperial Order', pos: 'up' }] });
  runTo(g, g => g.turnNo === 3 && idleA(g));
  const neg = logHas(g, /Dark Snake Syndrome's effect was negated/), lpA3 = g.p[0].lp;
  activate(g, 'Dust Tornado'); drive(g, g => idleA(g) && !g.chain.length, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.find(o => H.name(g, o.u) === 'Imperial Order')) { pickName(g, 'Imperial Order'); return true; } });
  const gone = gyNames(g, 1).includes('Imperial Order');
  runTo(g, g => g.turnNo === 5 && idleA(g));
  const dmg = lpA3 - g.p[0].lp;
  return { ok: neg && gone && dmg === 800, msg: `negated on turn 3 ${neg}, Order destroyed ${gone}; A took ${dmg} on turn 5 (want 800: the negated Standby Phases still count)` };
});

// ---- Dark Spirit of the Silent
report('Dark Spirit of the Silent: not offered when the attacker is the opponent\'s only monster; offered with a second face-up one', () => {
  const one = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Giant Soldier of Stone', pos: 'def' }], st: ['Dark Spirit of the Silent'] });
  H.passUntil(one, p => p.type === 'idle'); attack(one, 'Vorse Raider', 'Giant Soldier of Stone');
  let o1 = false; drive(one, idleA, g => { if (offer(g, 1, 'Dark Spirit of the Silent')) o1 = true; });
  const two = duel({ m: ['Vorse Raider', 'Gemini Elf'] }, { m: [{ n: 'Giant Soldier of Stone', pos: 'def' }], st: ['Dark Spirit of the Silent'] });
  H.passUntil(two, p => p.type === 'idle'); attack(two, 'Vorse Raider', 'Giant Soldier of Stone');
  let o2 = false; drive(two, idleA, g => { if (offer(g, 1, 'Dark Spirit of the Silent')) o2 = true; });
  return { ok: !o1 && o2, msg: `offered with 1 monster ${o1} (want false), with 2 monsters ${o2} (want true)` };
});
report('Dark Spirit of the Silent: the monster forced to attack still gets its own attack that Battle Phase', () => {
  const g = duel({ m: ['Vorse Raider', 'Gemini Elf'] }, { m: [{ n: 'Giant Soldier of Stone', pos: 'def' }], st: ['Dark Spirit of the Silent'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Giant Soldier of Stone');
  let used = false;
  drive(g, idleA, g => {
    if (!used && offer(g, 1, 'Dark Spirit of the Silent')) { activate(g, 'Dark Spirit of the Silent'); used = true; return true; }
    if (used && g.prompt.type === 'pick' && g.prompt.p === 1 && g.prompt.opts.find(o => H.name(g, o.u) === 'Gemini Elf')) { pickName(g, 'Gemini Elf'); return true; }
  });
  const battled = g.p[0].lp < 8000; // Gemini Elf (1900) into 2000 DEF: A takes 100
  const again = !!g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Gemini Elf');
  return { ok: used && battled && again, msg: `DSotS used ${used}, Gemini Elf battled ${battled} (A LP ${g.p[0].lp}), Gemini Elf may still attack ${again} (want true)` };
});

// ---- Darkness Approaches (errata in the rulings: flip face-down, keep the battle position)
report('Darkness Approaches: a face-up Attack Position monster becomes face-down Attack Position', () => {
  const g = duel({ hand: ['Darkness Approaches', 'Mystic Tomato', 'Sangan'] }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Darkness Approaches');
  drive(g, g => idleA(g) && !g.chain.length, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider')) { pickName(g, 'Vorse Raider'); return true; } });
  const c = mCards(g, 1)[0];
  return { ok: c && c.pos === 'set' && c.fdAtk === true, msg: `Vorse Raider position "${c && c.pos}", face-down Attack ${c && c.fdAtk} (want set, true)` };
});
report('Darkness Approaches: a face-up Defense Position monster becomes face-down Defense Position (control)', () => {
  const g = duel({ hand: ['Darkness Approaches', 'Mystic Tomato', 'Sangan'] }, { m: [{ n: 'Vorse Raider', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Darkness Approaches');
  drive(g, g => idleA(g) && !g.chain.length, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider')) { pickName(g, 'Vorse Raider'); return true; } });
  const c = mCards(g, 1)[0];
  return { ok: c && c.pos === 'set' && !c.fdAtk, msg: `Vorse Raider position "${c && c.pos}", face-down Attack ${c && c.fdAtk} (want set, false)` };
});

// ---- Deal of Phantom
report('Deal of Phantom: counts the monsters in the Graveyard at activation, not resolution', () => {
  // A's GY has 2 monsters. B chains Ring of Destruction on A's Sangan, putting a 3rd monster in A's GY before Deal resolves.
  const g = duel({ m: ['Vorse Raider', 'Sangan'], gy: ['Mystic Tomato', 'Mystic Tomato'], st: ['Deal of Phantom'], lp: 8000 }, { st: ['Ring of Destruction'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Deal of Phantom');
  let ring = false;
  drive(g, g => idleA(g) && !g.chain.length, g => {
    const p = g.prompt;
    if (p.type === 'pick' && p.p === 0 && p.opts.find(o => H.name(g, o.u) === 'Vorse Raider')) { pickName(g, 'Vorse Raider'); return true; }
    if (!ring && offer(g, 1, 'Ring of Destruction')) { activate(g, 'Ring of Destruction'); ring = true; return true; }
    if (p.type === 'pick' && p.p === 1 && p.opts.find(o => H.name(g, o.u) === 'Sangan')) { pickName(g, 'Sangan'); return true; }
  });
  const vr = mCards(g, 0).find(c => E.name(c) === 'Vorse Raider'), atk = vr && E.atk ? E.atk(g, vr) : vr && vr.atk;
  return { ok: ring && gyNames(g, 0).includes('Sangan') && atk === 2100, msg: `Ring chained ${ring}; Vorse Raider ATK ${atk} (want 2100 = 1900 + 2x100; 2200 means it counted at resolution)` };
});

// ---- Different Dimension Dragon
report('Different Dimension Dragon: Raigeki not offered when a face-up DDD is the opponent\'s only monster', () => {
  const g = duel({ hand: ['Raigeki'] }, { m: ['Different Dimension Dragon'] });
  H.passUntil(g, p => p.type === 'idle'); const o = !!offer(g, 0, 'Raigeki');
  const c = duel({ hand: ['Raigeki'] }, { m: ['Different Dimension Dragon', 'Vorse Raider'] });
  H.passUntil(c, p => p.type === 'idle'); const oc = !!offer(c, 0, 'Raigeki');
  return { ok: !o && oc, msg: `Raigeki offered vs only DDD ${o} (want false), vs DDD + Vorse Raider ${oc} (want true)` };
});
report('Different Dimension Dragon: Fissure not offered against a lone face-up DDD (control: offered with Vorse Raider too)', () => {
  const g = duel({ hand: ['Fissure'] }, { m: ['Different Dimension Dragon'] }), c = duel({ hand: ['Fissure'] }, { m: ['Different Dimension Dragon', 'Vorse Raider'] });
  const a = !!offer(g, 0, 'Fissure'), b = !!offer(c, 0, 'Fissure');
  return { ok: !a && b, msg: `vs lone DDD ${a} (want false); vs DDD + Vorse Raider ${b} (want true)` };
});
report('Different Dimension Dragon: Mirror Force not offered when a lone DDD attacks (control: offered against Vorse Raider)', () => {
  const run = atk => { const g = duel({ m: [atk] }, { st: ['Mirror Force'] }); E.act(g, ['bp']); for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : [g.prompt.opts[0].key]);
    E.act(g, [g.prompt.opts.find(o => o.key.startsWith('atk')).key]); let saw = false;
    for (let i = 0; i < 15 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { if (offer(g, 1, 'Mirror Force')) { saw = true; break; } const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : [p.opts[0].key]); }
    return saw; };
  const a = run('Different Dimension Dragon'), b = run('Vorse Raider');
  return { ok: !a && b, msg: `vs DDD ${a} (want false); vs Vorse Raider ${b} (want true)` };
});
report('Different Dimension Dragon: a face-down DDD is destroyed by Raigeki', () => {
  const g = duel({ hand: ['Raigeki'] }, { m: [{ n: 'Different Dimension Dragon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Raigeki'); drive(g, g => idleA(g) && !g.chain.length);
  return { ok: gyNames(g, 1).includes('Different Dimension Dragon'), msg: `B GY ${gyNames(g, 1)} (want DDD destroyed)` };
});

// ---- Diffusion Wave-Motion
report('Diffusion Wave-Motion: not offered when the opponent controls no monsters (offered when they do)', () => {
  const g = duel({ m: ['Dark Magician'], hand: ['Diffusion Wave-Motion'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const o = !!offer(g, 0, 'Diffusion Wave-Motion');
  const c = duel({ m: ['Dark Magician'], hand: ['Diffusion Wave-Motion'] }, { m: ['Mystic Tomato'] });
  H.passUntil(c, p => p.type === 'idle'); const oc = !!offer(c, 0, 'Diffusion Wave-Motion');
  return { ok: !o && oc, msg: `offered with no opposing monsters ${o} (want false), with one ${oc} (want true)` };
});
report('Diffusion Wave-Motion: after destroying every opposing monster the Spellcaster cannot attack directly', () => {
  const g = duel({ m: ['Dark Magician'], hand: ['Diffusion Wave-Motion'] }, { m: [{ n: 'Giant Soldier of Stone', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Diffusion Wave-Motion'); drive(g, g => idleA(g) && !g.chain.length);
  attack(g, 'Dark Magician', 'Giant Soldier of Stone'); drive(g, idleA);
  const lp = g.p[1].lp, again = !!g.prompt.opts.find(o => o.key.startsWith('atk'));
  if (again) { attack(g, 'Dark Magician', null); drive(g, idleA); }
  return { ok: gyNames(g, 1).includes('Giant Soldier of Stone') && g.p[1].lp === lp, msg: `Giant Soldier destroyed ${gyNames(g, 1).includes('Giant Soldier of Stone')}; attack still offered ${again}; B LP ${lp} -> ${g.p[1].lp} (want no direct damage)` };
});

// ---- Deck Devastation Virus: a face-down DARK 2000+ ATK monster can be the Tribute
report('Deck Devastation Virus: a face-down Dark Magician can be Tributed for the cost', () => {
  const g = duel({ m: [{ n: 'Dark Magician', pos: 'set' }], st: ['Deck Devastation Virus'] }, { hand: ['Mystic Tomato'] });
  H.passUntil(g, p => p.type === 'idle'); const o = !!offer(g, 0, 'Deck Devastation Virus');
  return { ok: o, msg: `DDV offered with only a face-down Dark Magician ${o} (want true)` };
});

// ---- Desrook Archfiend: optional "when" effect misses the timing mid-chain
const desrook = midChain => {
  // B is the turn player. Ring of Destruction targets A's Terrorking (Terrorking's die can negate on a 3; the log is checked).
  const g = duel({ m: ['Terrorking Archfiend'], hand: ['Desrook Archfiend'], lp: 8000 }, { hand: ['Pot of Greed'], st: ['Ring of Destruction'], lp: 8000 }, 1);
  H.passUntil(g, p => p.type === 'idle' && p.p === 1);
  if (midChain) activate(g, 'Pot of Greed');
  let ring = false, des = false;
  drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 1 && !g.chain.length && (ring || !midChain), g => {
    if (offer(g, 0, 'Desrook Archfiend')) des = true;
    if (!ring && offer(g, 1, 'Ring of Destruction')) { activate(g, 'Ring of Destruction'); ring = true; return true; }
    if (g.prompt.type === 'pick' && g.prompt.p === 1 && g.prompt.opts.find(o => H.name(g, o.u) === 'Terrorking Archfiend')) { pickName(g, 'Terrorking Archfiend'); return true; }
  });
  if (!midChain && !ring && g.prompt.type === 'idle') { activate(g, 'Ring of Destruction'); ring = true; drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 1 && !g.chain.length, g => { if (offer(g, 0, 'Desrook Archfiend')) des = true; if (g.prompt.type === 'pick' && g.prompt.p === 1 && g.prompt.opts.find(o => H.name(g, o.u) === 'Terrorking Archfiend')) { pickName(g, 'Terrorking Archfiend'); return true; } }); }
  return { g, ring, des, died: gyNames(g, 0).includes('Terrorking Archfiend') || mNames(g, 0).includes('Terrorking Archfiend') && false, rolled3: logHas(g, /negat/i) };
};
report('Desrook Archfiend: offered when Terrorking is destroyed by Ring of Destruction as chain link 1 (control)', () => {
  const r = desrook(false);
  return { ok: r.ring && r.des, msg: `Ring used ${r.ring}, Terrorking in GY ${gyNames(r.g, 0).includes('Terrorking Archfiend')}, Desrook offered ${r.des} (want true)` };
});
report('Desrook Archfiend: not offered when Terrorking is destroyed mid-chain (Ring chained to Pot of Greed)', () => {
  const r = desrook(true);
  const inGy = gyNames(r.g, 0).includes('Terrorking Archfiend');
  return { ok: r.ring && inGy && !r.des, msg: `Ring chained ${r.ring}, Terrorking in GY ${inGy}, Desrook offered ${r.des} (want false: misses the timing)` };
});

// ---- Dreamsprite: mandatory, works even when it was attacked face-down
report('Dreamsprite: attacked while face-down, the attack still moves to your other monster', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Dreamsprite', pos: 'set' }, { n: 'Giant Soldier of Stone', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Dreamsprite');
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 1 && g.prompt.opts.find(o => H.name(g, o.u) === 'Giant Soldier of Stone')) { pickName(g, 'Giant Soldier of Stone'); return true; } });
  const ok = mNames(g, 1).includes('Dreamsprite') && gyNames(g, 1).includes('Giant Soldier of Stone');
  return { ok, msg: `B monsters ${mNames(g, 1)}, B GY ${gyNames(g, 1)} (want Dreamsprite alive, Giant Soldier destroyed)` };
});
report('Dreamsprite: control, face-up Dreamsprite moves the attack', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Dreamsprite', pos: 'atk' }, { n: 'Giant Soldier of Stone', pos: 'atk' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Dreamsprite');
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 1 && g.prompt.opts.find(o => H.name(g, o.u) === 'Giant Soldier of Stone')) { pickName(g, 'Giant Soldier of Stone'); return true; } });
  return { ok: mNames(g, 1).includes('Dreamsprite') && gyNames(g, 1).includes('Giant Soldier of Stone'), msg: `B monsters ${mNames(g, 1)}, B GY ${gyNames(g, 1)}` };
});

// ---- Dimensionhole: the removed monster's zone stays in use
report('Dimensionhole: with 5 monsters, removing one does not free a zone for a Normal Summon', () => {
  const g = duel({ m: ['Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Vorse Raider'], hand: ['Dimensionhole', 'Sangan'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const before = !!g.prompt.opts.find(o => o.key.startsWith('ns:'));
  activate(g, 'Dimensionhole');
  drive(g, g => idleA(g) && !g.chain.length, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider')) { pickName(g, 'Vorse Raider'); return true; } });
  const gone = !mNames(g, 0).includes('Vorse Raider'), after = !!g.prompt.opts.find(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Sangan');
  return { ok: !before && gone && !after, msg: `summon before ${before}, Vorse Raider removed ${gone}, Sangan Normal Summon offered after ${after} (want false)` };
});

console.log(`\ngoat-05: ${pass} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
