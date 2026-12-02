// Edison card rulings, batch 25 (play/.audit/edison-rules/batch-25.json, edisonformat.com card rulings): Cestus of Dagla to Dimension Fortress Weapon.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-25.mjs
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
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const watch = (g, p, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };
const attack = (g, who) => { toBattle(g); const a = opt(g, 'atk:', who); if (!a) throw new Error('no attack with ' + who + ': ' + H.show(g)); E.act(g, [a.key]); };

// ---------------------------------------------------------------- Chainsaw Insect
report('Chainsaw Insect #2/#4: Set Insect attacked and destroyed still makes the attacker draw', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Chainsaw Insect', pos: 'set' }] }));
  const h0 = g.p[0].hand.length; attack(g, 'Vorse Raider'); run(g, pickPref(['Chainsaw Insect']), idle0);
  const dead = names(g, 1, 'gy').includes('Chainsaw Insect'), h1 = g.p[0].hand.length;
  return { ok: dead && h1 === h0 + 1, msg: `Insect in GY ${dead}; A hand ${h0} -> ${h1} (want +1)` };
});

// ---------------------------------------------------------------- Curse of Darkness
report('Curse of Darkness #3: MST on Curse still deals 1000 (damage on activation, not resolution)', () => {
  const g = start(duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Curse of Darkness', pos: 'up' }] }));
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, pickPref(['Curse of Darkness']), idle0);
  const gone = names(g, 1, 'gy').includes('Curse of Darkness');
  return { ok: gone && g.p[0].lp === 7000, msg: `Curse destroyed ${gone}; A LP ${g.p[0].lp} (want 7000)` };
});
report('Curse of Darkness control: a Spell that resolves deals 1000', () => {
  const g = start(duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Curse of Darkness', pos: 'up' }, { n: 'Magic Jammer', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]); run(g, pickPref(['Magic Jammer']), idle0);
  return { ok: g.p[0].lp === 7000, msg: `A LP ${g.p[0].lp} (want 7000)` };
});
report('Curse of Darkness #1: a Spell negated by Magic Jammer deals no damage', () => {
  const g = start(duel({ hand: ['Upstart Goblin'] }, { hand: ['Mystic Tomato'], st: [{ n: 'Curse of Darkness', pos: 'up' }, { n: 'Magic Jammer', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Upstart Goblin')]);
  let used = false; run(g, g => { if (!used && offered(g, 1, 'Magic Jammer')) { used = true; return [actKey(g, 'Magic Jammer')]; } return null; }, idle0);
  const neg = names(g, 1, 'gy').includes('Magic Jammer') && g.p[1].lp === 8000;
  return { ok: used && neg && g.p[0].lp === 8000, msg: `Jammer used ${used}, Upstart negated ${neg}; A LP ${g.p[0].lp} (want 8000)` };
});

// ---------------------------------------------------------------- Cybernetic Magician (+ Dark World cost discard)
report('Cybernetic Magician #4: can’t target a monster whose ATK is already 2000', () => {
  const g = start(duel({ m: ['Cybernetic Magician'], hand: ['Mystic Tomato'] }, { m: ['Vampire Lord'] }));
  if (!offered(g, 0, 'Cybernetic Magician')) return { ok: false, msg: 'Magician effect not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Cybernetic Magician')]);
  let tgt = null; run(g, g => { const p = g.prompt; if (p.type === 'pick' && p.opts.some(o => ['Cybernetic Magician', 'Vampire Lord'].includes(nm(g, o.u)))) { tgt = p.opts.map(o => nm(g, o.u)); return [p.opts.find(o => nm(g, o.u) === 'Cybernetic Magician').key]; } return null; }, idle0);
  return { ok: !!tgt && !tgt.includes('Vampire Lord') && tgt.includes('Cybernetic Magician'), msg: `target choices ${tgt} (want Magician only, not Vampire Lord at 2000)` };
});
report('Dark World (Broww): discarded as a cost (Cybernetic Magician) does not draw', () => {
  const g = start(duel({ m: ['Cybernetic Magician'], hand: ['Broww, Huntsman of Dark World'] }, { m: ['Vorse Raider'] }));
  E.act(g, [actKey(g, 'Cybernetic Magician')]); run(g, pickPref(['Broww, Huntsman of Dark World', 'Vorse Raider']), idle0);
  const disc = names(g, 0, 'gy').includes('Broww, Huntsman of Dark World');
  return { ok: disc && g.p[0].hand.length === 0, msg: `Broww discarded ${disc}; A hand ${names(g, 0, 'hand')} (want empty)` };
});
report('Dark World Lightning #4: its discard is an effect, so Broww draws', () => {
  const g = start(duel({ hand: ['Dark World Lightning', 'Broww, Huntsman of Dark World'] }, { st: [{ n: 'Magic Jammer', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Dark World Lightning')]); run(g, pickPref(['Magic Jammer', 'Broww, Huntsman of Dark World']), idle0);
  const disc = names(g, 0, 'gy').includes('Broww, Huntsman of Dark World'), killed = names(g, 1, 'gy').includes('Magic Jammer');
  return { ok: disc && killed && g.p[0].hand.length === 1, msg: `Jammer destroyed ${killed}; Broww discarded ${disc}; A hand ${names(g, 0, 'hand')} (want 1 drawn card)` };
});

// ---------------------------------------------------------------- D.D. Crazy Beast
report('D.D. Crazy Beast #2: both destroyed at equal ATK, the other monster goes to the GY (not banished)', () => {
  const g = start(duel({ m: ['D.D. Crazy Beast'] }, { m: ['Mystic Tomato'] }));
  attack(g, 'D.D. Crazy Beast'); run(g, pickPref(['Mystic Tomato']), idle0);
  return { ok: names(g, 1, 'gy').includes('Mystic Tomato') && !names(g, 1, 'ban').includes('Mystic Tomato'), msg: `B GY ${names(g, 1, 'gy')}; B banished ${names(g, 1, 'ban')} (want Tomato in GY); A GY ${names(g, 0, 'gy')}` };
});
report('D.D. Crazy Beast control: a monster it destroys and survives is banished', () => {
  const g = start(duel({ m: ['D.D. Crazy Beast'] }, { m: ['Sangan'] }));
  attack(g, 'D.D. Crazy Beast'); run(g, pickPref(['Sangan']), idle0);
  return { ok: names(g, 1, 'ban').includes('Sangan'), msg: `B banished ${names(g, 1, 'ban')} (want Sangan)` };
});

// ---------------------------------------------------------------- Different Dimension Dragon
report('Different Dimension Dragon control: Mirror Force answers a Vorse Raider attack', () => {
  const g = start(duel({ m: ['Vorse Raider'] }, { m: ['Sangan'], st: [{ n: 'Mirror Force', pos: 'set' }] }));
  attack(g, 'Vorse Raider'); const saw = watch(g, 1, 'Mirror Force', pickPref(['Sangan']), idle0);
  return { ok: saw, msg: `Mirror Force offered ${saw} (want true)` };
});
report('Different Dimension Dragon #1: when it is the only monster, Mirror Force can’t be activated', () => {
  const g = start(duel({ m: ['Different Dimension Dragon'] }, { m: ['Sangan'], st: [{ n: 'Mirror Force', pos: 'set' }] }));
  attack(g, 'Different Dimension Dragon'); const saw = watch(g, 1, 'Mirror Force', pickPref(['Sangan']), idle0);
  return { ok: !saw, msg: `Mirror Force offered against a lone DDD ${saw} (want false); DDD on field ${names(g, 0, 'm').includes('Different Dimension Dragon')}` };
});

// ---------------------------------------------------------------- Cyber Raider
report('Cyber Raider #2: with no Equip Spell on the field its effect does not activate', () => {
  const g = start(duel({ hand: ['Cyber Raider'] }, {}));
  E.act(g, [opt(g, 'ns:', 'Cyber Raider').key]);
  let onChain = false; run(g, g => { if (g.chain.some(l => E.name(l.c) === 'Cyber Raider')) onChain = true; return null; }, idle0);
  const logged = g.log.some(l => /Cyber Raider/.test(l) && /activat/i.test(l));
  return { ok: !onChain && !logged, msg: `Cyber Raider effect on a chain ${onChain}; log mentions activation ${logged} (want false)` };
});

// ---------------------------------------------------------------- Creeping Doom Manta
report('Creeping Doom Manta control: Torrential Tribute answers a Normal Summon', () => {
  const g = start(duel({ hand: ['Mystic Tomato'] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Mystic Tomato').key]); const saw = watch(g, 1, 'Torrential Tribute', null, idle0);
  return { ok: saw, msg: `Torrential offered ${saw} (want true)` };
});
report('Creeping Doom Manta #1: Traps can’t be activated when it is Normal Summoned', () => {
  const g = start(duel({ hand: ['Creeping Doom Manta'] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Creeping Doom Manta').key]); const saw = watch(g, 1, 'Torrential Tribute', null, idle0);
  return { ok: !saw, msg: `Torrential offered ${saw} (want false)` };
});

// ---------------------------------------------------------------- Chthonian Blast
report('Chthonian Blast #2: can be activated in the Damage Step when a monster is destroyed by battle', () => {
  const g = start(duel({ m: ['Vorse Raider', 'Sangan'] }, { m: ['Mystic Tomato'], st: [{ n: 'Chthonian Blast', pos: 'set' }] }));
  attack(g, 'Vorse Raider'); const saw = watch(g, 1, 'Chthonian Blast', pickPref(['Mystic Tomato']), idle0);
  return { ok: saw, msg: `Chthonian Blast offered after Tomato was destroyed by battle ${saw} (want true)` };
});

// ---------------------------------------------------------------- D.D. Scout Plane
report('D.D. Scout Plane #4: banished from the GY, it is Special Summoned in that End Phase', () => {
  const g = start(duel({ hand: ['D.D. Crow'] }, { gy: ['D.D. Scout Plane'] }));
  if (!offered(g, 0, 'D.D. Crow')) return { ok: false, msg: 'D.D. Crow not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'D.D. Crow')]); run(g, pickPref(['D.D. Scout Plane']), idle0);
  const ban = names(g, 1, 'ban').includes('D.D. Scout Plane');
  run(g, g => g.prompt.type === 'idle' ? [g.prompt.opts.find(o => o.key === 'end') ? 'end' : g.prompt.opts[0].key] : null, g => g.turnNo >= 2 && g.prompt && g.prompt.type === 'idle', 60);
  const on = names(g, 1, 'm').includes('D.D. Scout Plane');
  return { ok: ban && on, msg: `banished by Crow ${ban}; on B's field next turn ${on} (want true)` };
});

// ---------------------------------------------------------------- Dimension Fortress Weapon
report('Dimension Fortress Weapon control: Card Trooper’s effect is offered without it', () => {
  const g = start(duel({ m: ['Card Trooper'] }, {}));
  return { ok: offered(g, 0, 'Card Trooper'), msg: `Card Trooper offered ${offered(g, 0, 'Card Trooper')} (want true)` };
});
report('Dimension Fortress Weapon #1: Card Trooper can’t activate while it is on the field', () => {
  const g = start(duel({ m: ['Card Trooper'] }, { m: ['Dimension Fortress Weapon'] }));
  const o = offered(g, 0, 'Card Trooper');
  return { ok: !o, msg: `Card Trooper offered with DFW on the field ${o} (want false)` };
});

if (bad) process.exit(1);
