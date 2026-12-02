// Edison card rulings, batch 30 (play/.audit/edison-rules/batch-30.json, edisonformat.com card rulings): Plague Wolf to Shifting Shadows.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-30.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle0 = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const settled0 = g => idle0(g) && g.chain.length === 0;
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n); if (!o) throw new Error('no activation of ' + n + ': ' + H.show(g)); return o.key; };
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 200)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = (g, p = 0) => { H.passUntil(g, q => q.type === 'idle' && q.p === p); H.pick(g, /Battle/, p); H.passUntil(g, q => q.type === 'idle' && q.p === p); };
const attack = (g, who) => { const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === who); if (!a) throw new Error('no attack for ' + who + ' ' + H.show(g)); E.act(g, [a.key]); };
const endTurn = g => { for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'end')); i++) E.act(g, dflt(g)); E.act(g, ['end']); };
const toTurn = (g, n, policy) => { for (let i = 0; i < 150 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === n); i++) { const p = g.prompt; const pol = policy && policy(g); if (pol) { E.act(g, pol); continue; } if (p.type === 'idle' && g.turnNo < n) E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts.find(o => o.key === 'endbp') ? 'endbp' : p.opts[0].key]); else E.act(g, dflt(g)); } if (!(g.prompt && g.prompt.type === 'idle' && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };
const yesFor = (p, n) => g => { const P = g.prompt; if (P.p !== p) return null; if (P.type === 'yesno' && (P.text || '').includes(n)) return ['y']; if (P.type === 'respond' && offered(g, p, n)) return [actKey(g, n)]; return null; };
const atkOf = (g, p, n) => { const c = g.p[p].m.find(c => c && E.name(c) === n); return c ? E.atk ? E.atk(g, c) : (c.atk ?? c.a) : null; };

// ---------------------------------------------------------------- Poison Draw Frog
const frog = pos => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Poison Draw Frog', pos }] });
  toBattle(g); attack(g, 'Vorse Raider');
  const before = g.p[1].hand.length;
  run(g, g => g.prompt.p === 1 && g.prompt.type === 'yesno' ? ['y'] : (g.prompt.p === 1 && offered(g, 1, 'Poison Draw Frog') ? [actKey(g, 'Poison Draw Frog')] : null), idle0, 40);
  return { drew: g.p[1].hand.length - before, gy: names(g, 1, 'gy') };
};
report('Poison Draw Frog control: a face-up Frog destroyed by battle lets its owner draw 1', () => {
  const r = frog('atk');
  return { ok: r.drew === 1 && r.gy.includes('Poison Draw Frog'), msg: `B drew ${r.drew} (want 1); B GY ${r.gy}` };
});
report('Poison Draw Frog #1/#7: a Frog attacked while face-down and destroyed by battle does not draw', () => {
  const r = frog('set');
  return { ok: r.drew === 0 && r.gy.includes('Poison Draw Frog'), msg: `B drew ${r.drew} (want 0); B GY ${r.gy}` };
});

// ---------------------------------------------------------------- Protector of the Sanctuary
const destructionOffered = protector => {
  const g = start(duel({ m: protector ? ['Protector of the Sanctuary'] : [], hand: ['Card Destruction', 'Mystic Tomato'] }, { hand: ['Mystic Tomato', 'Mystic Tomato'] }));
  return !!opt(g, 'a:', 'Card Destruction') || offered(g, 0, 'Card Destruction');
};
report('Protector of the Sanctuary control: Card Destruction can be activated normally', () => {
  const o = destructionOffered(false); return { ok: o, msg: `Card Destruction offered ${o} (want true)` };
});
report('Protector of the Sanctuary #2/#5: its controller cannot activate Card Destruction (it would make the opponent draw)', () => {
  const o = destructionOffered(true); return { ok: !o, msg: `Card Destruction offered to Protector’s controller ${o} (want false)` };
});
report('Protector of the Sanctuary #7: the opponent cannot activate Pot of Greed outside the Draw Phase', () => {
  const g = start(duel({ hand: ['Pot of Greed'] }, { m: ['Protector of the Sanctuary'] }));
  const o = offered(g, 0, 'Pot of Greed') || !!opt(g, 'a:', 'Pot of Greed');
  const g2 = start(duel({ hand: ['Pot of Greed'] }, {})); const c = offered(g2, 0, 'Pot of Greed') || !!opt(g2, 'a:', 'Pot of Greed');
  return { ok: !o && c, msg: `Pot of Greed offered with B's Protector ${o} (want false); without it ${c} (want true)` };
});

// ---------------------------------------------------------------- Roc from the Valley of Haze
report('Roc from the Valley of Haze #1/#2: discarded as a cost (Lightning Vortex), it still goes back into the Deck', () => {
  const g = start(duel({ hand: ['Lightning Vortex', 'Roc from the Valley of Haze'] }, { m: ['Vorse Raider'] }));
  E.act(g, [actKey(g, 'Lightning Vortex')]);
  run(g, pickPref(['Roc from the Valley of Haze']), settled0, 40);
  const inDeck = names(g, 0, 'deck').includes('Roc from the Valley of Haze'), inGy = names(g, 0, 'gy').includes('Roc from the Valley of Haze');
  return { ok: inDeck && !inGy && !names(g, 1, 'm').includes('Vorse Raider'), msg: `Roc in Deck ${inDeck} (want true), in GY ${inGy} (want false); B monsters ${names(g, 1, 'm')}` };
});

// ---------------------------------------------------------------- Sasuke Samurai #2
const sasuke = use => {
  const g = start(duel({ m: ['Sasuke Samurai 2'], st: ['Mystical Space Typhoon'] }, { st: ['Dust Tornado'] }));
  if (use) { E.act(g, [actKey(g, 'Sasuke Samurai 2')]); run(g, null, settled0, 20); }
  const phases = new Set(); let lpPaid = g.p[0].lp;
  for (let i = 0; i < 80 && g.prompt && g.turnNo === 1; i++) {
    if (offered(g, 1, 'Dust Tornado')) phases.add(String(g.phase));
    const p = g.prompt; E.act(g, p.type === 'idle' ? [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key] : dflt(g));
  }
  return { phases: [...phases], lp: lpPaid };
};
report('Sasuke Samurai #2 control: without its effect, B can activate Dust Tornado in A’s End Phase', () => {
  const r = sasuke(false); const end = r.phases.some(p => /end/i.test(p));
  return { ok: end, msg: `Dust Tornado offered in phases [${r.phases}] (want an End Phase among them)` };
});
report('Sasuke Samurai #2 #4: the lock ends when the End Phase starts, so B can activate a Trap during the rest of the End Phase', () => {
  const r = sasuke(true); const end = r.phases.some(p => /end/i.test(p)), early = r.phases.some(p => !/end/i.test(p));
  return { ok: end && !early && r.lp === 7200, msg: `A paid 800 (LP ${r.lp}); Dust Tornado offered in phases [${r.phases}] (want only the End Phase)` };
});

// ---------------------------------------------------------------- Shield Crush
report('Shield Crush #2: if the target is changed to Attack Position before it resolves (Zero Gravity), it is not destroyed', () => {
  const g = start(duel({ hand: ['Shield Crush'] }, { m: [{ n: 'Vorse Raider', pos: 'def' }], st: ['Zero Gravity'] }));
  E.act(g, [actKey(g, 'Shield Crush')]);
  let zg = false;
  run(g, g => { if (g.prompt.p === 1 && g.chain.some(l => l && l.c && E.name(l.c) === 'Shield Crush') && offered(g, 1, 'Zero Gravity')) { zg = true; return [actKey(g, 'Zero Gravity')]; } return pickPref(['Vorse Raider'])(g); }, settled0, 40);
  const alive = names(g, 1, 'm').includes('Vorse Raider');
  return { ok: zg && alive, msg: `Zero Gravity chained ${zg}; Vorse Raider (now Attack Position) still on the field ${alive} (want true); B GY ${names(g, 1, 'gy')}` };
});

// ---------------------------------------------------------------- Ruthless Denial
const denial = chain => {
  const g = start(duel({ m: ['Vorse Raider'], st: ['Ruthless Denial', 'Mystical Space Typhoon'] }, { hand: ['Mystic Tomato'], st: chain ? ['Raigeki Break'] : [] }));
  E.act(g, [actKey(g, 'Ruthless Denial')]);
  let rb = false;
  run(g, g => { if (chain && g.prompt.p === 1 && g.chain.some(l => l && l.c && E.name(l.c) === 'Ruthless Denial') && offered(g, 1, 'Raigeki Break')) { rb = true; return [actKey(g, 'Raigeki Break')]; } return pickPref(['Vorse Raider', 'Mystic Tomato', 'Mystical Space Typhoon'])(g) && (g.prompt.p === 0 ? pickPref(['Vorse Raider'])(g) : pickPref(['Mystic Tomato', 'Mystical Space Typhoon'])(g)); }, settled0, 40);
  return { rb, aliveA: names(g, 0, 'm').includes('Vorse Raider'), bGy: names(g, 1, 'gy'), aGy: names(g, 0, 'gy') };
};
report('Ruthless Denial control: with no chain, A’s monster and a card from B’s hand both go to the GY', () => {
  const r = denial(false);
  return { ok: !r.aliveA && r.bGy.includes('Mystic Tomato'), msg: `Vorse Raider still on field ${r.aliveA} (want false); B GY ${r.bGy}` };
});
report('Ruthless Denial #3: if B’s hand is emptied in the chain (Raigeki Break’s discard), A’s targeted monster is not sent to the GY', () => {
  const r = denial(true);
  return { ok: r.rb && r.aliveA, msg: `Raigeki Break chained ${r.rb}; Vorse Raider still on field ${r.aliveA} (want true); A GY ${r.aGy}` };
});

// ---------------------------------------------------------------- Secret Pass to the Treasures
report('Secret Pass to the Treasures #3: it cannot be activated on the very first turn', () => {
  const g = start(duel({ m: ['Sangan'], hand: ['Secret Pass to the Treasures'] }, { m: ['Vorse Raider'] }));
  const o = offered(g, 0, 'Secret Pass to the Treasures') || !!opt(g, 'a:', 'Secret Pass to the Treasures');
  return { ok: !o, msg: `Secret Pass offered on turn 1 ${o} (want false)` };
});
const secretPass = boost => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Sangan'], hand: boost ? ['Secret Pass to the Treasures', 'Rush Recklessly'] : ['Secret Pass to the Treasures'] });
  start(g); endTurn(g); toTurn(g, 2);
  E.act(g, [actKey(g, 'Secret Pass to the Treasures')]); toTurn(g, 2, pickPref(['Sangan']));
  if (boost) { E.act(g, [actKey(g, 'Rush Recklessly')]); toTurn(g, 2, pickPref(['Sangan'])); }
  toBattle(g, 1);
  const atks = g.prompt.opts.filter(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Sangan');
  const direct = atks.some(o => /direct/i.test(o.label) || /direct/i.test(o.key));
  return { direct, labels: atks.map(o => `${o.key}=${o.label}`).join(' | '), atk: atkOf(g, 1, 'Sangan') };
};
report('Secret Pass to the Treasures control: the selected 1000 ATK Sangan can attack directly', () => {
  const r = secretPass(false); return { ok: r.direct, msg: `direct attack offered ${r.direct} (want true); options ${r.labels}` };
});
report('Secret Pass to the Treasures #1: once the selected monster’s ATK rises above 1000 (Rush Recklessly), it cannot attack directly', () => {
  const r = secretPass(true); return { ok: !r.direct, msg: `Sangan ATK ${r.atk}; direct attack offered ${r.direct} (want false); options ${r.labels}` };
});

// ---------------------------------------------------------------- Recycle
report('Recycle #1: it can be used more than once in the same Standby Phase while you meet the condition', () => {
  const g = duel({}, { st: [{ n: 'Recycle', pos: 'up' }], gy: ['Mystical Space Typhoon', 'Dust Tornado'] });
  start(g); endTurn(g);
  let used = 0;
  toTurn(g, 2, g => { const r = yesFor(1, 'Recycle')(g); if (r) { used++; return r; } return null; });
  const left = names(g, 1, 'gy').filter(n => n !== 'Recycle');
  return { ok: used >= 2, msg: `Recycle used ${used} times in B's Standby Phase (want 2); B GY left ${left}; B LP ${g.p[1].lp}` };
});

// ---------------------------------------------------------------- Power Pickaxe
report('Power Pickaxe #1: it targets a monster in the opponent’s Graveyard only (not one on the field); #8: if Pickaxe is destroyed, the 500 ATK goes away', () => {
  const g = start(duel({ m: ['Vorse Raider'], hand: ['Power Pickaxe'], st: ['Mystical Space Typhoon'] }, { m: ['Giant Rat'], gy: ['Mystic Tomato'] }));
  E.act(g, [actKey(g, 'Power Pickaxe')]); run(g, pickPref(['Vorse Raider']), settled0, 20);
  E.act(g, [actKey(g, 'Power Pickaxe')]);
  let fieldOffered = false;
  run(g, g => { const P = g.prompt; if (P.type === 'pick' && P.p === 0) { if (P.opts.some(o => nm(g, o.u) === 'Giant Rat')) fieldOffered = true; return pickPref(['Mystic Tomato'])(g); } return null; }, settled0, 20);
  const boosted = atkOf(g, 0, 'Vorse Raider'), tomatoGone = names(g, 1, 'ban').includes('Mystic Tomato');
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, pickPref(['Power Pickaxe']), settled0, 20);
  const after = atkOf(g, 0, 'Vorse Raider'), pickGy = names(g, 0, 'gy').includes('Power Pickaxe');
  return { ok: !fieldOffered && tomatoGone && boosted === 2400 && pickGy && after === 1900, msg: `field monster offered as target ${fieldOffered} (want false); Tomato banished ${tomatoGone}; ATK with Pickaxe ${boosted} (want 2400); Pickaxe destroyed ${pickGy}; ATK after ${after} (want 1900)` };
});

// ---------------------------------------------------------------- Remote Revenge
const revenge = icarus => {
  const g = start(duel({ m: ['Vorse Raider'], st: ['Remote Revenge', 'Mystical Space Typhoon'] }, { m: icarus ? ['Harpie Lady', 'Giant Rat'] : ['Giant Rat'], hand: icarus ? [] : ['Mystic Tomato'], st: [icarus ? 'Icarus Attack' : 'Raigeki Break'] }));
  const trap = icarus ? 'Icarus Attack' : 'Raigeki Break';
  let used = false, saw = false;
  H.pick(g, /Battle/, 0);
  run(g, g => {
    const P = g.prompt;
    if (!used && P.p === 1 && offered(g, 1, trap)) { used = true; return [actKey(g, trap)]; }
    if (used && P.p === 0 && g.chain.some(l => l && l.c && E.name(l.c) === trap) && offered(g, 0, 'Remote Revenge')) saw = true;
    if (P.type === 'pick' && P.p === 1) return pickPref(/[Tt]ribute|[Rr]elease/.test(P.text || '') ? ['Harpie Lady'] : ['Vorse Raider', 'Mystical Space Typhoon', 'Mystic Tomato'])(g);
    return null;
  }, g => saw || (used && settled0(g)), 50);
  return { used, saw };
};
report('Remote Revenge control: it can be chained to Raigeki Break targeting 1 of your monsters', () => {
  const r = revenge(false); return { ok: r.used && r.saw, msg: `Raigeki Break used ${r.used}; Remote Revenge offered ${r.saw} (want true)` };
});
report('Remote Revenge #2: it can be chained to Icarus Attack targeting 1 of your monsters and 1 non-monster card', () => {
  const r = revenge(true); return { ok: r.used && r.saw, msg: `Icarus Attack used ${r.used}; Remote Revenge offered ${r.saw} (want true)` };
});

console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
