// Goat card rulings batch 07 (play/.audit/goat-rules/batch-07.json, goatformat.com Individual Card Rulings, Final Destiny to Guardian Angel Joan):
// scenario checks for the rulings where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-07.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
// answer every prompt until stop(g); hook(g) may act on a prompt (return true) or leave it to the default
const run = (g, stop, hook = () => false, n = 80) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (!hook(g)) dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const idleB = g => g.prompt.type === 'idle' && g.prompt.p === 1;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const stNames = (g, p) => g.p[p].st.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else E.act(g, [g.prompt.opts.find(o => /end/i.test(o.key)).key]); };
const atkOf = (g, p, n) => { const c = g.p[p].m.find(c => c && E.name(c) === n); return c ? (c.atk ?? c.ATK ?? (E.atk ? E.atk(g, c) : undefined)) : undefined; };
// pick a named card on a pick prompt for player p (when present)
const pickIf = (g, p, n) => { const P = g.prompt; if (P.type === 'pick' && P.p === p && P.opts.find(o => H.name(g, o.u) === n)) { if (P.min > 1) E.act(g, P.opts.slice(0, P.min).map(o => o.key)); else pickName(g, n); return true; } return false; };
const pickYes = (g, p) => { if (g.prompt.type === 'yesno' && g.prompt.p === p) { E.act(g, ['y']); return true; } return false; };

// ---- Fire Princess: one "shot" of Life Points is 500 damage, and she still burns when destroyed in the same chain (Continuous Effect)
report('Fire Princess: Gift of the Mystical Elf chained to Dark Hole burns 500 once though she is then destroyed', () => {
  const g = duel({ hand: ['Dark Hole'], m: ['Gemini Elf', 'Exiled Force'] }, { m: ['Fire Princess'], st: [{ n: 'Gift of The Mystical Elf', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Dark Hole');
  let used = false;
  run(g, idleA, g => { const o = !used && g.prompt.type === 'respond' && offer(g, 1, 'Gift of The Mystical Elf'); if (o) { used = true; E.act(g, [o.key]); return true; } return false; });
  return { ok: used && g.p[1].lp === 8900 && g.p[0].lp === 7500 && gyNames(g, 1).includes('Fire Princess'), msg: `Gift used ${used}; B LP ${g.p[1].lp} (want 8900); A LP ${g.p[0].lp} (want 7500); B GY ${gyNames(g, 1)}` };
});
report('Fire Princess: Gryphon’s Feather Duster on 2 cards is one gain, 500 damage', () => {
  const g = duel({ hand: ['Gryphon\'s Feather Duster'], m: ['Fire Princess'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }, { n: 'Dust Tornado', pos: 'set' }] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Gryphon\'s Feather Duster'); run(g, idleA);
  return { ok: g.p[0].lp === 9000 && g.p[1].lp === 7500, msg: `A LP ${g.p[0].lp} (want 9000); B LP ${g.p[1].lp} (want 7500)` };
});

// ---- Fox Fire: only if it was face-up when the attack began (Goat text: face-up at the start of the Damage Step)
const foxFire = pos => {
  const g = duel({ m: ['Gemini Elf'] }, { m: [{ n: 'Fox Fire', pos }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Fox Fire');
  run(g, idleA); const inGy = gyNames(g, 1).includes('Fox Fire');
  endTurn(g); run(g, idleB);
  return { inGy, back: mNames(g, 1).includes('Fox Fire') };
};
report('Fox Fire: face-up Fox Fire destroyed by battle comes back in the End Phase (control)', () => {
  const r = foxFire('atk'); return { ok: r.inGy && r.back, msg: `destroyed ${r.inGy}; back on field ${r.back} (want true)` };
});
report('Fox Fire: a face-down Fox Fire that is attacked and destroyed does not come back', () => {
  const r = foxFire('set'); return { ok: r.inGy && !r.back, msg: `destroyed ${r.inGy}; back on field ${r.back} (want false)` };
});

// ---- Freed the Brave Wanderer: the ATK check is made at resolution; destroying Freed in response doesn't stop it
const freedBW = resp => {
  const g = duel({ m: ['Freed the Brave Wanderer'], gy: ['Airknight Parshath', 'Asura Priest'] }, { m: ['Gemini Elf'], st: [{ n: resp, pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Freed the Brave Wanderer');
  let used = false;
  run(g, idleA, g => {
    if (pickIf(g, 0, 'Airknight Parshath') || pickIf(g, 0, 'Asura Priest') || pickIf(g, 0, 'Gemini Elf')) return true;
    const o = !used && g.prompt.type === 'respond' && offer(g, 1, resp); if (o) { used = true; E.act(g, [o.key]); return true; }
    if (pickIf(g, 1, 'Freed the Brave Wanderer')) return true;
    return false;
  });
  return { g, used, elf: mNames(g, 1).includes('Gemini Elf') };
};
report('Freed the Brave Wanderer: target still destroyed when Ring of Destruction destroys Freed in response', () => {
  const r = freedBW('Ring of Destruction');
  return { ok: r.used && !r.elf && gyNames(r.g, 0).includes('Freed the Brave Wanderer'), msg: `Ring used ${r.used}; Gemini Elf on field ${r.elf} (want false); A GY ${gyNames(r.g, 0)}` };
});
report('Freed the Brave Wanderer: target not destroyed when Rush Recklessly makes Freed stronger in response', () => {
  const r = freedBW('Rush Recklessly');
  return { ok: r.used && r.elf, msg: `Rush used ${r.used}; Gemini Elf on field ${r.elf} (want true)` };
});

// ---- Freed the Matchless General
report('Freed the Matchless General: Monster Reborn revives him (control)', () => {
  const g = duel({ hand: ['Monster Reborn'], gy: ['Freed the Matchless General'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Monster Reborn'); run(g, idleA, g => pickIf(g, 0, 'Freed the Matchless General'));
  return { ok: mNames(g, 0).includes('Freed the Matchless General'), msg: `A monsters ${mNames(g, 0)}` };
});
report('Freed the Matchless General: Premature Burial revives him, is negated and destroyed, and he stays', () => {
  const g = duel({ hand: ['Premature Burial'], gy: ['Freed the Matchless General'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Premature Burial'); run(g, idleA, g => pickIf(g, 0, 'Freed the Matchless General'));
  return { ok: mNames(g, 0).includes('Freed the Matchless General') && gyNames(g, 0).includes('Premature Burial') && !stNames(g, 0).length, msg: `A monsters ${mNames(g, 0)}; A S/T ${stNames(g, 0)}; A GY ${gyNames(g, 0)} (want Freed on field, Premature in GY); A LP ${g.p[0].lp}` };
});
report('Freed the Matchless General: Change of Heart targeting him face-up is negated and destroyed', () => {
  const g = duel({ hand: ['Change of Heart'] }, { m: ['Freed the Matchless General'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Change of Heart'); if (!o) return { ok: true, msg: 'Change of Heart not offered (no other target): counts as stopped' };
  E.act(g, [o.key]); run(g, idleA, g => pickIf(g, 0, 'Freed the Matchless General'));
  return { ok: mNames(g, 1).includes('Freed the Matchless General') && !mNames(g, 0).length && gyNames(g, 0).includes('Change of Heart'), msg: `A ${mNames(g, 0)}; B ${mNames(g, 1)}; A GY ${gyNames(g, 0)}` };
});
report('Freed the Matchless General: Change of Heart on him face-down resolves', () => {
  const g = duel({ hand: ['Change of Heart'] }, { m: [{ n: 'Freed the Matchless General', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Change of Heart'); run(g, idleA, g => pickIf(g, 0, 'Freed the Matchless General'));
  return { ok: mNames(g, 0).includes('Freed the Matchless General'), msg: `A ${mNames(g, 0)} (want Freed); B ${mNames(g, 1)}` };
});

// ---- Fusion Sword Murasame Blade: not destroyed by Heavy Storm face-up; destroyed when Set
report('Fusion Sword Murasame Blade: face-up survives Heavy Storm, a Set one is destroyed', () => {
  const g = duel({ hand: ['Fusion Sword Murasame Blade', 'Heavy Storm'], m: ['Exiled Force'] }, { st: [{ n: 'Fusion Sword Murasame Blade', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Fusion Sword Murasame Blade'); run(g, idleA, g => pickIf(g, 0, 'Exiled Force'));
  const eq = stNames(g, 0).includes('Fusion Sword Murasame Blade');
  activate(g, 'Heavy Storm'); run(g, idleA);
  return { ok: eq && stNames(g, 0).includes('Fusion Sword Murasame Blade') && !stNames(g, 1).length, msg: `equipped ${eq}; after Heavy Storm A S/T ${stNames(g, 0)} (want Murasame); B S/T ${stNames(g, 1)} (want none)` };
});

// ---- Forced Requisition: activated after an effect discard (control), not after a cost discard; once active it copies discards
report('Forced Requisition: can be activated after Graceful Charity’s discard (control)', () => {
  const g = duel({ hand: ['Graceful Charity', 'Sangan', 'Spirit Reaper'], st: [{ n: 'Forced Requisition', pos: 'set' }] }, { hand: ['Sangan', 'Sangan', 'Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Graceful Charity');
  let fr = false; run(g, g => idleA(g) && fr, g => { const o = !fr && offer(g, 0, 'Forced Requisition'); if (o) { fr = true; E.act(g, [o.key]); return true; } return false; });
  if (!fr) run(g, idleA);
  return { ok: fr, msg: `Forced Requisition offered ${fr} (want true)` };
});
report('Forced Requisition: can’t be activated in response to a discard paid as a cost (Tribute to the Doomed)', () => {
  const g = duel({ hand: ['Tribute to the Doomed', 'Sangan'], st: [{ n: 'Forced Requisition', pos: 'set' }] }, { m: ['Gemini Elf'], hand: ['Sangan', 'Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Tribute to the Doomed');
  let fr = false, when = '';
  run(g, g => idleA(g) && g.p[0].gy.length >= 2, g => { if (pickIf(g, 0, 'Sangan') || pickIf(g, 0, 'Gemini Elf')) return true; if (offer(g, 0, 'Forced Requisition') && g.prompt.type !== 'idle') { fr = true; when = H.show(g).slice(0, 120); } return false; });
  return { ok: !fr, msg: `offered in a response window ${fr} (want false) ${when}` };
});
report('Forced Requisition: while face-up, Graceful Charity’s 2 discards make the opponent discard 2', () => {
  const g = duel({ hand: ['Graceful Charity', 'Sangan', 'Spirit Reaper'], st: [{ n: 'Forced Requisition', pos: 'up' }] }, { hand: ['Sangan', 'Sangan', 'Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Graceful Charity'); run(g, idleA);
  return { ok: g.p[1].hand.length === 1, msg: `B hand ${g.p[1].hand.length} (want 1)` };
});

// ---- Goblin of Greed: stops discards as a cost, not discards as an effect
report('Goblin of Greed: Tribute to the Doomed can’t be activated, Graceful Charity can', () => {
  const g0 = duel({ hand: ['Tribute to the Doomed', 'Sangan'] }, { m: ['Gemini Elf'] }); H.passUntil(g0, p => p.type === 'idle');
  const ctl = !!offer(g0, 0, 'Tribute to the Doomed');
  const g = duel({ hand: ['Tribute to the Doomed', 'Graceful Charity', 'Sangan'], m: ['Goblin of Greed'] }, { m: ['Gemini Elf'] }); H.passUntil(g, p => p.type === 'idle');
  const td = !!offer(g, 0, 'Tribute to the Doomed'), gc = !!offer(g, 0, 'Graceful Charity');
  if (gc) { activate(g, 'Graceful Charity'); run(g, idleA); }
  const disc = gyNames(g, 0).filter(n => n !== 'Graceful Charity').length;
  return { ok: ctl && !td && gc && disc === 2, msg: `control Tribute offered ${ctl}; with Goblin: Tribute ${td} (want false), Charity ${gc} (want true), discarded ${disc} (want 2)` };
});

// ---- Gravekeeper's Watcher: against effect discards by the activating player only, not costs, not Delinquent Duo
const watcher = (spell, extra = {}) => {
  const g = duel({ hand: [spell, 'Sangan', 'Spirit Reaper'], ...extra }, { hand: ['Gravekeeper\'s Watcher', 'Sangan'], m: ['Gemini Elf'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, spell);
  let w = false; run(g, idleA, g => { if (pickIf(g, 0, 'Gemini Elf') || pickIf(g, 0, 'Sangan')) return true; if (offer(g, 1, 'Gravekeeper\'s Watcher')) w = true; return false; });
  return w;
};
report('Gravekeeper’s Watcher: offered against Graceful Charity (control)', () => { const w = watcher('Graceful Charity'); return { ok: w, msg: `offered ${w} (want true)` }; });
report('Gravekeeper’s Watcher: not offered against a cost discard (Tribute to the Doomed)', () => { const w = watcher('Tribute to the Doomed'); return { ok: !w, msg: `offered ${w} (want false)` }; });
report('Gravekeeper’s Watcher: not offered against the opponent’s Delinquent Duo (it makes you discard)', () => { const w = watcher('Delinquent Duo'); return { ok: !w, msg: `offered ${w} (want false)` }; });

// ---- Grave Protector: a monster destroyed by battle goes to the Deck; Mystic Tomato doesn't activate
report('Grave Protector: Mystic Tomato destroyed by battle is shuffled into the Deck and its effect doesn’t activate', () => {
  const g = duel({ m: ['Gemini Elf', { n: 'Grave Protector', pos: 'def' }] }, { m: ['Mystic Tomato'], deckTop: ['Sangan', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Gemini Elf', 'Mystic Tomato');
  let tom = false; run(g, idleA, g => { if (offer(g, 1, 'Mystic Tomato')) tom = true; return false; });
  return { ok: !tom && !gyNames(g, 1).includes('Mystic Tomato') && !mNames(g, 1).length && g.p[1].deck.some(c => E.name(c) === 'Mystic Tomato') && g.p[1].lp === 7500, msg: `Tomato offered ${tom}; B GY ${gyNames(g, 1)}; B field ${mNames(g, 1)}; B LP ${g.p[1].lp} (want 7500)` };
});

// ---- Granadora: its Summon negated by Solemn Judgment and destroyed: the owner takes 2000
report('Granadora: Summon negated by Solemn Judgment, the owner loses 2000', () => {
  const g = duel({ hand: ['Granadora'] }, { st: [{ n: 'Solemn Judgment', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Granadora')]);
  let sj = false; run(g, idleA, g => { const o = !sj && offer(g, 1, 'Solemn Judgment'); if (o) { sj = true; E.act(g, [o.key]); return true; } return false; });
  return { ok: sj && gyNames(g, 0).includes('Granadora') && g.p[0].lp === 6000, msg: `Solemn used ${sj}; A GY ${gyNames(g, 0)}; A LP ${g.p[0].lp} (want 6000); B LP ${g.p[1].lp}` };
});

// ---- Giant Rat: Summon happens in the Damage Step (no Torrential Tribute) and the new monster can still attack
report('Giant Rat: the recruited monster can attack that Battle Phase, and Torrential Tribute can’t be used on it', () => {
  const g = duel({ m: ['Giant Rat'], deckTop: ['Giant Rat', ...filler] }, { m: ['Gemini Elf'], st: [{ n: 'Torrential Tribute', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Giant Rat', 'Gemini Elf');
  let tt = false;
  run(g, g => idleA(g) || (g.prompt.p === 0 && g.prompt.type === 'idle'), g => {
    if (offer(g, 1, 'Torrential Tribute') && g.prompt.type === 'respond') tt = true;
    const o = g.prompt.p === 0 && g.prompt.type === 'respond' && offer(g, 0, 'Giant Rat'); if (o) { E.act(g, [o.key]); return true; }
    if (pickYes(g, 0) || pickIf(g, 0, 'Giant Rat')) return true; return false;
  });
  const can = g.prompt && g.prompt.opts.some(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Giant Rat');
  return { ok: mNames(g, 0).includes('Giant Rat') && can && !tt, msg: `A field ${mNames(g, 0)}; new Rat can attack ${can} (want true); Torrential offered ${tt} (want false); phase ${g.phase}` };
});

// ---- Fusilier Dragon: Set without Tribute, it has 1400 ATK when flipped face-up
report('Fusilier Dragon: Set without Tribute and Flip Summoned next turn, its ATK is 1400', () => {
  const g = duel({ hand: ['Fusilier Dragon, the Dual-Mode Beast'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'set:', 'Fusilier Dragon, the Dual-Mode Beast')]);
  run(g, idleA, g => { if (g.prompt.type === 'choose' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => /without|no tribute|0/i.test(o.label)); if (o) { E.act(g, [o.key]); return true; } } return false; });
  if (!g.p[0].m.some(c => c && E.name(c) === 'Fusilier Dragon, the Dual-Mode Beast')) return { ok: false, msg: 'not Set: ' + H.show(g) };
  endTurn(g); run(g, idleB); endTurn(g); run(g, idleA);
  const k = g.prompt.opts.find(o => o.key.startsWith('flip') && H.name(g, o.u) === 'Fusilier Dragon, the Dual-Mode Beast'); if (!k) return { ok: false, msg: 'no Flip Summon: ' + H.show(g) };
  E.act(g, [k.key]); run(g, idleA);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Fusilier Dragon, the Dual-Mode Beast');
  const atk = E.atk(g, c);
  return { ok: atk === 1400, msg: `ATK ${atk} (want 1400); ${JSON.stringify(c).slice(0, 160)}` };
});

// ---- Fire Sorcerer (fix-b): removing 2 random cards from the hand is part of the resolution, not a cost
const fireSorc = hand => {
  const g = duel({ m: [{ n: 'Fire Sorcerer', pos: 'set' }], hand }, { st: [{ n: 'Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'flip:', 'Fire Sorcerer')]);
  let banAtChain = null;
  run(g, idleA, g => { if (banAtChain === null && g.prompt.type === 'respond' && g.log.some(l => /Fire Sorcerer/.test(l) && /activated/.test(l))) banAtChain = g.p[0].ban.length; return false; });
  return { banAtChain, ban: g.p[0].ban.length, lpB: g.p[1].lp, g };
};
report('Fire Sorcerer: nothing is removed while its effect is on the chain; 2 are removed when it resolves', () => {
  const r = fireSorc(['Vorse Raider', 'Sangan', 'Mystic Tomato']);
  return { ok: r.banAtChain === 0 && r.ban === 2 && r.lpB === 7200, msg: `banished while on the chain ${r.banAtChain} (want 0); banished after ${r.ban} (want 2); B LP ${r.lpB} (want 7200)` };
});
report('Fire Sorcerer: with fewer than 2 cards in hand its effect does not activate', () => {
  const r = fireSorc(['Vorse Raider']);
  return { ok: r.ban === 0 && r.lpB === 8000, msg: `banished ${r.ban} (want 0); B LP ${r.lpB} (want 8000)` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
