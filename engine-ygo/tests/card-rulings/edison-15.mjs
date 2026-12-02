// Edison card rulings, batch 15 (play/.audit/edison-rules/batch-15.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-15.md.
//   node play/engine-ygo/tests/card-rulings/edison-15.mjs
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
const toBattle = (g, p = 0) => { toIdle(g, p); H.pick(g, /Battle/, p); toIdle(g, p); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const ctrl = (g, n) => [0, 1].find(p => zone(g, p, 'm').includes(n));
// policy: say yes to every yes/no and pick named cards when offered
const prefer = (...ns) => g => { const P = g.prompt; if (P.type === 'yesno') return ['y']; if (P.type === 'pick') { const o = P.opts.find(o => ns.includes(H.name(g, o.u))); if (o) return [o.key]; } return null; };

// Witch of the Black Forest: the 2010 card has no once-per-turn and no "can't activate that name" lock
report('Witch of the Black Forest: two Witches destroyed in one turn both search', () => {
  const g = duel({ m: ['Witch of the Black Forest', 'Witch of the Black Forest'], deckTop: ['Sangan', 'Sangan', ...Array(8).fill('Mystical Space Typhoon')] }, { m: ['Vorse Raider'] });
  toBattle(g); declare(g, 'Witch of the Black Forest', 'Vorse Raider'); run(g, prefer('Sangan'), idleOf(0));
  const h1 = zone(g, 0, 'hand').length;
  declare(g, 'Witch of the Black Forest', 'Vorse Raider'); run(g, prefer('Sangan'), idleOf(0));
  return { ok: h1 === 1 && zone(g, 0, 'hand').length === 2, msg: `A hand after Witch 1: ${h1}, after Witch 2: [${zone(g, 0, 'hand')}]; A GY [${zone(g, 0, 'gy')}] (want 1 then 2 Sangan)` };
});
report('Witch of the Black Forest: the searched card can be used that turn', () => {
  const g = duel({ m: ['Witch of the Black Forest'], deckTop: ['Breaker the Magical Warrior', ...Array(9).fill('Mystical Space Typhoon')] }, { m: ['Vorse Raider'], st: ['Mystical Space Typhoon'] });
  toBattle(g); declare(g, 'Witch of the Black Forest', 'Vorse Raider'); run(g, prefer('Breaker the Magical Warrior'), idleOf(0));
  if (!zone(g, 0, 'hand').includes('Breaker the Magical Warrior')) return { ok: false, msg: 'no search: hand ' + zone(g, 0, 'hand') };
  E.act(g, ['endbp']); toIdle(g); E.act(g, [optKey(g, 'ns:', 'Breaker the Magical Warrior')]);
  run(g, () => null, idleOf(0));
  const c = H.find(g, 0, 'm', 'Breaker the Magical Warrior'), ig = offered(g, 0, 'Breaker the Magical Warrior');
  return { ok: ig, msg: `Breaker on field ${!!c}; its effect offered ${ig}; log tail: ${g.log.slice(-4).join(' / ')} (want offered)` };
});

report('Breaker the Magical Warrior: effect offered after a plain Normal Summon (control for the Witch lock)', () => {
  const g = duel({ hand: ['Breaker the Magical Warrior'] }, { st: ['Mystical Space Typhoon'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Breaker the Magical Warrior')]); run(g, () => null, idleOf(0));
  return { ok: offered(g, 0, 'Breaker the Magical Warrior'), msg: `offered ${offered(g, 0, 'Breaker the Magical Warrior')} (want true)` };
});

// Genesis Dragon: (2) is "When ... you can" (misses the timing) and, per the ruling, also works when sent from the hand
report('Genesis Dragon (2): Tributed for a Tribute Summon misses the timing', () => {
  const g = duel({ hand: ['Caius the Shadow Monarch'], m: ['Genesis Dragon'], gy: ['Luster Dragon'] }, { m: ['Vorse Raider'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]); if (g.prompt.type === 'pick') pickName(g, 'Genesis Dragon');
  let saw = false; run(g, g => { if (offered(g, 0, 'Genesis Dragon')) saw = true; return null; }, idleOf(0));
  return { ok: !saw, msg: `Genesis offered after Caius's trigger: ${saw} (want false)` };
});
report('Genesis Dragon (2): offered when destroyed by battle (control)', () => {
  const g = duel({ m: ['Genesis Dragon'], gy: ['Luster Dragon'] }, { m: ['Dark Armed Dragon'] });
  toBattle(g); declare(g, 'Genesis Dragon', 'Dark Armed Dragon');
  let saw = false; run(g, g => { if (offered(g, 0, 'Genesis Dragon')) { saw = true; return null; } return null; }, idleOf(0));
  return { ok: saw, msg: `offered: ${saw} (want true)` };
});
report('Genesis Dragon (2): activates when discarded from the hand (ruling; text now says "from the field")', () => {
  const g = duel({ hand: ['Genesis Dragon'], m: ['Genesis Dragon'], gy: ['Luster Dragon'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Genesis Dragon')]);
  let saw = false; run(g, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0) { const o = P.opts.find(o => H.name(g, o.u) === 'Luster Dragon'); if (o) return [o.key]; } if (offered(g, 0, 'Genesis Dragon') && g.p[0].gy.some(c => c && E.name(c) === 'Genesis Dragon')) saw = true; return null; }, idleOf(0));
  return { ok: saw, msg: `trigger offered for the discarded Genesis: ${saw}; A GY [${zone(g, 0, 'gy')}] (want true)` };
});

// Wynn the Wind Charmer: the Flip Effect does nothing if the Charmer changes control, or the target is flipped face-down, in a chain to it
const wynn = (resp) => {
  const g = duel({ m: [{ n: 'Wynn the Wind Charmer', pos: 'set' }] }, { m: ['Blackwing - Gale the Whirlwind', 'Mystic Tomato'], st: [resp] });
  toIdle(g); const fs = g.prompt.opts.find(o => /^flip:/.test(o.key) && H.name(g, o.u) === 'Wynn the Wind Charmer'); if (!fs) throw new Error('no Flip Summon: ' + H.show(g));
  E.act(g, [fs.key]); let used = false;
  run(g, g => { const P = g.prompt;
    if (P.p === 0 && P.type === 'pick') { const o = P.opts.find(o => H.name(g, o.u) === 'Blackwing - Gale the Whirlwind'); if (o) return [o.key]; }
    if (P.p === 1 && P.type === 'respond' && !used && g.chain.length && offered(g, 1, resp)) { used = true; return [actKey(g, resp)]; }
    if (P.p === 1 && P.type === 'choose' && resp === 'Enemy Controller') { const o = P.opts.find(o => /control|Tribute/i.test(o.label)); if (o) return [o.key]; }
    if (P.p === 1 && P.type === 'pick') { const want = resp === 'Book of Moon' ? 'Blackwing - Gale the Whirlwind' : (P.text || '').match(/[Tt]ribute|[Rr]elease/) ? 'Mystic Tomato' : 'Wynn the Wind Charmer'; const o = P.opts.find(o => H.name(g, o.u) === want); if (o) return [o.key]; }
    return null; }, idleOf(0));
  return { used, gale: ctrl(g, 'Blackwing - Gale the Whirlwind'), wynn: ctrl(g, 'Wynn the Wind Charmer'), log: g.log.slice(-6).join(' / ') };
};
report('Wynn the Wind Charmer: Book of Moon on the target in a chain stops the control change', () => {
  const r = wynn('Book of Moon');
  return { ok: r.used && r.gale === 1, msg: `Book used ${r.used}; Gale controlled by ${r.gale} (want 1 = B); log ${r.log.slice(0, 250)}` };
});
report('Wynn the Wind Charmer: Enemy Controller taking the Charmer in a chain stops the control change', () => {
  const r = wynn('Enemy Controller');
  return { ok: r.used && r.gale === 1, msg: `Controller used ${r.used}; Wynn controlled by ${r.wynn}; Gale controlled by ${r.gale} (want Gale with B = 1); log ${r.log.slice(0, 250)}` };
});

// Wicked Rebirth: once Royal Decree is active the Synchro's effects come back and it can attack this turn
const rebirth = (decree) => {
  // Gaia Knight must be properly Synchro Summoned first, so it is Synchro Summoned on turn 1 and destroyed in battle
  const g = duel({ m: ['Junk Synchron', 'Sangan'], extra: ['Gaia Knight, the Force of Earth'], st: ['Wicked Rebirth', ...(decree ? ['Royal Decree'] : [])] }, { m: ['Dark Armed Dragon'] });
  toIdle(g); const sy = g.prompt.opts.find(o => H.name(g, o.u) === 'Gaia Knight, the Force of Earth'); if (!sy) throw new Error('no Synchro Summon: ' + H.show(g));
  E.act(g, [sy.key]); run(g, prefer('Junk Synchron', 'Sangan'), idleOf(0));
  if (!zone(g, 0, 'm').includes('Gaia Knight, the Force of Earth')) throw new Error('no Gaia Knight: ' + zone(g, 0, 'm') + ' ' + H.show(g));
  toBattle(g); declare(g, 'Gaia Knight, the Force of Earth', 'Dark Armed Dragon'); run(g, () => null, idleOf(0));
  E.act(g, ['endbp']); toIdle(g); E.act(g, ['end']); run(g, g => g.prompt.p === 1 && g.prompt.type === 'idle' ? ['end'] : null, g => idleOf(0)(g) && g.turnNo >= 3);
  if (!zone(g, 0, 'gy').includes('Gaia Knight, the Force of Earth')) throw new Error('Gaia not in GY: ' + zone(g, 0, 'gy'));
  E.act(g, [actKey(g, 'Wicked Rebirth')]); run(g, prefer('Gaia Knight, the Force of Earth'), idleOf(0));
  if (!zone(g, 0, 'm').includes('Gaia Knight, the Force of Earth')) throw new Error('Rebirth did not summon: ' + H.show(g));
  if (decree) { E.act(g, [actKey(g, 'Royal Decree')]); run(g, () => null, idleOf(0)); }
  toBattle(g); return !!g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Gaia Knight, the Force of Earth');
};
report('Wicked Rebirth: the summoned Synchro can’t attack (control)', () => { const a = rebirth(false); return { ok: !a, msg: `attack offered ${a} (want false)` }; });
report('Wicked Rebirth: after Royal Decree is activated, the Synchro can attack this turn', () => { const a = rebirth(true); return { ok: a, msg: `attack offered ${a} (want true)` }; });

// Attack and Receive: can respond to damage that was the last thing to happen, not to damage at Chain Link 2
report('Attack and Receive: offered after Ookazi (control)', () => {
  const g = duel({ hand: ['Ookazi'] }, { st: ['Attack and Receive'] });
  toIdle(g); E.act(g, [actKey(g, 'Ookazi')]); let saw = false;
  run(g, g => { if (offered(g, 1, 'Attack and Receive')) saw = true; return null; }, idleOf(0));
  return { ok: saw && g.p[1].lp === 7200, msg: `offered ${saw}; B LP ${g.p[1].lp} (want true)` };
});
report('Attack and Receive: not offered when the damage was Chain Link 2', () => {
  const g = duel({ hand: ['Reinforcement of the Army'], st: ['Secret Barrel'], deckTop: ['Marauding Captain', ...filler] }, { st: ['Attack and Receive'] });
  toIdle(g); E.act(g, [actKey(g, 'Reinforcement of the Army')]); let chained = false, saw = false;
  run(g, g => { const P = g.prompt; if (P.p === 0 && P.type === 'respond' && !chained && offered(g, 0, 'Secret Barrel')) { chained = true; return [actKey(g, 'Secret Barrel')]; }
    if (chained && !g.chain.length && offered(g, 1, 'Attack and Receive')) saw = true; return null; }, idleOf(0));
  return { ok: chained && g.p[1].lp < 8000 && !saw, msg: `Barrel chained ${chained}; B LP ${g.p[1].lp}; Attack and Receive offered after the chain ${saw} (want false)` };
});

// Backfire: also when your opponent's FIRE monster that you control is destroyed
report('Backfire: an opponent’s FIRE monster you control is destroyed', () => {
  const g = duel({ hand: ['Brain Control'], st: [{ n: 'Backfire', pos: 'up' }] }, { m: ['Blazing Inpachi', 'Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Brain Control')]); run(g, prefer('Blazing Inpachi'), idleOf(0));
  if (ctrl(g, 'Blazing Inpachi') !== 0) return { ok: false, msg: 'Brain Control failed: ' + H.show(g) };
  toBattle(g); declare(g, 'Blazing Inpachi', 'Vorse Raider'); run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 7500, msg: `Inpachi in B GY ${zone(g, 1, 'gy').includes('Blazing Inpachi')}; A LP ${g.p[0].lp}; B LP ${g.p[1].lp} (want 7500)` };
});
report('Backfire: your own FIRE monster destroyed (control)', () => {
  const g = duel({ m: ['Blazing Inpachi'], st: [{ n: 'Backfire', pos: 'up' }] }, { m: ['Vorse Raider'] });
  toBattle(g); declare(g, 'Blazing Inpachi', 'Vorse Raider'); run(g, () => null, idleOf(0));
  return { ok: g.p[1].lp === 7500, msg: `B LP ${g.p[1].lp} (want 7500)` };
});

// Avalanching Aussa: if Aussa is destroyed while face-down, the monster it summoned is not destroyed
report('Avalanching Aussa: destroyed face-down does not destroy the summoned monster', () => {
  // a battle flips the attacked card face-up first, so Aussa is destroyed face-down by Dark Armed Dragon's effect instead
  const g = duel({ m: ['Avalanching Aussa', 'Exiled Force', 'Dark Armed Dragon'], hand: ['Giant Rat'], st: ['Book of Moon'], gy: ['Sangan'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Avalanching Aussa')]); run(g, prefer('Exiled Force', 'Giant Rat'), idleOf(0));
  if (!zone(g, 0, 'm').includes('Giant Rat')) return { ok: false, msg: 'Aussa did not summon: ' + zone(g, 0, 'm') };
  E.act(g, [actKey(g, 'Book of Moon')]); run(g, prefer('Avalanching Aussa'), idleOf(0));
  const fd = g.p[0].m.find(c => c && E.name(c) === 'Avalanching Aussa');
  E.act(g, [actKey(g, 'Dark Armed Dragon')]); run(g, g => { const P = g.prompt; if (P.type === 'pick') { const o = P.opts.find(o => H.name(g, o.u) === 'Sangan') || P.opts.find(o => g.p[0].m.some(c => c && c.u === o.u && E.name(c) === 'Avalanching Aussa')); if (o) return [o.key]; } return null; }, idleOf(0));
  return { ok: zone(g, 0, 'gy').includes('Avalanching Aussa') && zone(g, 0, 'm').includes('Giant Rat'), msg: `A field [${zone(g, 0, 'm')}], A GY [${zone(g, 0, 'gy')}] (want Aussa in GY, Giant Rat still on the field); log ${g.log.slice(-6).join(' / ')}` };
});

// Avalanching Aussa: once flipped face-down, the link ends for good, so a battle that flips it face-up doesn't take the summoned monster with it
report('Avalanching Aussa: flipped face-down, then destroyed by battle, does not destroy the summoned monster', () => {
  const g = duel({ m: ['Avalanching Aussa', 'Exiled Force'], hand: ['Giant Rat'], st: ['Book of Moon'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] });
  toIdle(g); E.act(g, [actKey(g, 'Avalanching Aussa')]); run(g, prefer('Exiled Force', 'Giant Rat'), idleOf(0));
  if (!zone(g, 0, 'm').includes('Giant Rat')) return { ok: false, msg: 'Aussa did not summon: ' + zone(g, 0, 'm') };
  E.act(g, [actKey(g, 'Book of Moon')]); run(g, prefer('Avalanching Aussa'), idleOf(0));
  for (let i = 0; i < 40 && !(idleOf(1)(g) && g.turnNo === 2); i++) { const P = g.prompt; E.act(g, P.type === 'idle' && P.p === 0 ? [P.opts.find(o => o.key === 'end') ? 'end' : P.opts[0].key] : dflt(g)); }
  toBattle(g, 1); declare(g, 'Vorse Raider', 'face-down'); run(g, () => null, idleOf(1));
  return { ok: zone(g, 0, 'gy').includes('Avalanching Aussa') && zone(g, 0, 'm').includes('Giant Rat'), msg: `A field [${zone(g, 0, 'm')}], A GY [${zone(g, 0, 'gy')}] (want Aussa in GY, Giant Rat still on the field)` };
});

console.log(`edison-15: ${good} ok, ${bad} FAIL`);
if (bad) process.exit(1);
