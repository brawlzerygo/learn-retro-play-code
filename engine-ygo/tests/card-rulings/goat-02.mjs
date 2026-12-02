// Goat card rulings batch 02 (play/.audit/goat-rules/batch-02.json, goatformat.com Individual Card Rulings): scenario checks for the
// rulings where the engine (today's YGOPro scripts plus our Goat period scripts) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/goat-02.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 4, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 500) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle') && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n);
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0 && !g.chain.length;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const banNames = (g, p) => g.p[p].ban.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
// run until stop(g); picks: card names to choose whenever a pick prompt offers them; acts: [{p, n}] activate once when offered
const run = (g, stop, { picks = [], acts = [], watch = () => {} } = {}) => {
  const done = new Set();
  for (let i = 0; i < 80 && g.prompt && !stop(g); i++) {
    watch(g); const P = g.prompt;
    const a = acts.find((a, k) => !done.has(k) && offer(g, a.p, a.n));
    if (a) { done.add(acts.indexOf(a)); E.act(g, [offer(g, a.p, a.n).key]); continue; }
    if (P.type === 'pick') { const n = picks.find(n => P.opts.find(o => H.name(g, o.u) === n)); if (n) { pickName(g, n); continue; } }
    if (P.type === 'yesno' && P.p === 0) { E.act(g, ['y']); continue; }
    dflt(g);
  }
  return done;
};
const start = (a, b) => { const g = duel(a, b); H.passUntil(g, p => p.type === 'idle'); return g; };
const endTurn = g => { const o = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => /end/i.test(o.key)); E.act(g, [o.key]); };

// ---- Barrel Behind the Door
report('Barrel Behind the Door: control, can be chained to Ring of Destruction and the opponent takes all the damage', () => {
  const g = start({ hand: ['Mystic Tomato'], m: ['Vorse Raider'], st: [{ n: 'Barrel Behind the Door', pos: 'set' }] }, { st: [{ n: 'Ring of Destruction', pos: 'set' }] });
  E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]);
  let barrel = false;
  run(g, idleA, { picks: ['Vorse Raider'], acts: [{ p: 1, n: 'Ring of Destruction' }, { p: 0, n: 'Barrel Behind the Door' }], watch: g => { if (offer(g, 0, 'Barrel Behind the Door')) barrel = true; } });
  return { ok: barrel && g.p[0].lp === 8000 && g.p[1].lp === 4200, msg: `Barrel offered ${barrel}; A LP ${g.p[0].lp}, B LP ${g.p[1].lp} (want true, 8000, 4200)` };
});
report('Barrel Behind the Door: can’t be activated against Fire Princess (a continuous-effect monster in Goat rulings)', () => {
  const g = start({ hand: ['Upstart Goblin'], st: [{ n: 'Barrel Behind the Door', pos: 'set' }] }, { m: ['Fire Princess'] });
  let barrel = false, fp = false;
  E.act(g, [offer(g, 0, 'Upstart Goblin').key]);
  run(g, idleA, { watch: g => { if (offer(g, 0, 'Barrel Behind the Door')) barrel = true; if (g.chain.some(l => E.name(l.c) === 'Fire Princess')) fp = true; } });
  return { ok: !barrel, msg: `Fire Princess effect seen ${fp}, A LP ${g.p[0].lp}; Barrel offered ${barrel} (want false)` };
});

// ---- Black Pendant
report('Black Pendant: 500 damage when destroyed while face-down (control)', () => {
  const g = start({ hand: ['Mystic Tomato'], st: [{ n: 'Black Pendant', pos: 'set' }] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]);
  const done = run(g, idleA, { picks: ['Black Pendant'], acts: [{ p: 1, n: 'Mystical Space Typhoon' }] });
  return { ok: done.size === 1 && gyNames(g, 0).includes('Black Pendant') && g.p[1].lp === 7500, msg: `MST used ${done.size === 1}; A GY ${gyNames(g, 0)}; B LP ${g.p[1].lp} (want 7500)` };
});
report('Black Pendant: no 500 damage when its activation is negated (Magic Jammer)', () => {
  const g = start({ hand: ['Black Pendant'], m: ['Vorse Raider'] }, { hand: ['Mystic Tomato'], st: [{ n: 'Magic Jammer', pos: 'set' }] });
  E.act(g, [offer(g, 0, 'Black Pendant').key]);
  const done = run(g, idleA, { picks: ['Vorse Raider', 'Mystic Tomato'], acts: [{ p: 1, n: 'Magic Jammer' }] });
  return { ok: done.size === 1 && gyNames(g, 0).includes('Black Pendant') && g.p[1].lp === 8000, msg: `Jammer used ${done.size === 1}; A GY ${gyNames(g, 0)}; B LP ${g.p[1].lp} (want 8000)` };
});

// ---- Big Bang Shot
report('Big Bang Shot: banishes the equipped monster when destroyed by Mystical Space Typhoon (control)', () => {
  const g = start({ hand: ['Big Bang Shot', 'Mystic Tomato'], m: ['Vorse Raider'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  E.act(g, [offer(g, 0, 'Big Bang Shot').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]);
  const done = run(g, idleA, { picks: ['Big Bang Shot'], acts: [{ p: 1, n: 'Mystical Space Typhoon' }] });
  return { ok: done.size === 1 && banNames(g, 0).includes('Vorse Raider'), msg: `MST used ${done.size === 1}; A banished ${banNames(g, 0)}; A monsters ${mNames(g, 0)} (want Vorse banished)` };
});
report('Big Bang Shot: equipped monster flipped face-down by Book of Moon is not banished', () => {
  const g = start({ hand: ['Big Bang Shot', 'Book of Moon'], m: ['Vorse Raider'] }, {});
  E.act(g, [offer(g, 0, 'Big Bang Shot').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  E.act(g, [offer(g, 0, 'Book of Moon').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  const v = g.p[0].m.find(c => c && E.name(c) === 'Vorse Raider');
  return { ok: !!v && gyNames(g, 0).includes('Big Bang Shot'), msg: `A monsters ${mNames(g, 0)}${v ? ' (pos ' + v.pos + ')' : ''}; A banished ${banNames(g, 0)}; A GY ${gyNames(g, 0)} (want Vorse face-down on the field, Big Bang Shot in GY)` };
});

// ---- Book of Moon and control changes
report('Book of Moon on a Snatch Steal monster: Snatch Steal goes to the GY and control stays with you', () => {
  const g = start({ hand: ['Snatch Steal', 'Book of Moon'] }, { m: ['Vorse Raider'] });
  E.act(g, [offer(g, 0, 'Snatch Steal').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  const took = mNames(g, 0).includes('Vorse Raider');
  E.act(g, [offer(g, 0, 'Book of Moon').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  return { ok: took && mNames(g, 0).includes('Vorse Raider') && gyNames(g, 0).includes('Snatch Steal'), msg: `took control ${took}; after Book: A ${mNames(g, 0)}, B ${mNames(g, 1)}, A GY ${gyNames(g, 0)} (want Vorse with A, Snatch Steal in GY)` };
});
report('Book of Moon on a Change of Heart monster: it stays with you until the End Phase, then returns', () => {
  const g = start({ hand: ['Change of Heart', 'Book of Moon'] }, { m: ['Vorse Raider'] });
  E.act(g, [offer(g, 0, 'Change of Heart').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  E.act(g, [offer(g, 0, 'Book of Moon').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  const mid = mNames(g, 0).includes('Vorse Raider');
  endTurn(g); run(g, g => g.prompt.p === 1 && g.prompt.type === 'idle');
  return { ok: mid && mNames(g, 1).includes('Vorse Raider'), msg: `after Book A controls it: ${mid} (want true); after the turn B ${mNames(g, 1)} (want Vorse back)` };
});
report('Brain Control: target flipped face-down later still returns in the End Phase (stays with you until then)', () => {
  const g = start({ hand: ['Brain Control', 'Book of Moon'] }, { m: ['Vorse Raider'] });
  E.act(g, [offer(g, 0, 'Brain Control').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  const took = mNames(g, 0).includes('Vorse Raider');
  E.act(g, [offer(g, 0, 'Book of Moon').key]); run(g, idleA, { picks: ['Vorse Raider'] });
  const mid = mNames(g, 0).includes('Vorse Raider');
  endTurn(g); run(g, g => g.prompt.p === 1 && g.prompt.type === 'idle');
  return { ok: took && mid && mNames(g, 1).includes('Vorse Raider') && g.p[0].lp === 7200, msg: `took ${took}; after Book A controls it ${mid} (want true); after the turn B ${mNames(g, 1)}; A LP ${g.p[0].lp}` };
});

// ---- Blindly Loyal Goblin
report('Blindly Loyal Goblin: face-up one can’t be chosen by Change of Heart, Snatch Steal or Brain Control', () => {
  const res = ['Change of Heart', 'Snatch Steal', 'Brain Control'].map(card => {
    const g = start({ hand: [card] }, { m: ['Blindly Loyal Goblin', 'Vorse Raider'] });
    E.act(g, [offer(g, 0, card).key]);
    const P = g.prompt; const gob = P.type === 'pick' && !!P.opts.find(o => H.name(g, o.u) === 'Blindly Loyal Goblin'); const vr = P.type === 'pick' && !!P.opts.find(o => H.name(g, o.u) === 'Vorse Raider');
    return `${card}: Goblin ${gob} Vorse ${vr}`.concat(gob || !vr ? ' BAD' : '');
  });
  return { ok: !res.some(r => r.endsWith('BAD')), msg: res.join('; ') + ' (want Goblin false, Vorse true)' };
});
report('Blindly Loyal Goblin: taken face-down with Change of Heart then flipped face-up, control does not return', () => {
  const g = start({ hand: ['Change of Heart', 'Book of Taiyou'] }, { m: [{ n: 'Blindly Loyal Goblin', pos: 'set' }] });
  E.act(g, [offer(g, 0, 'Change of Heart').key]); run(g, idleA, { picks: ['Blindly Loyal Goblin'] });
  const took = mNames(g, 0).includes('Blindly Loyal Goblin');
  E.act(g, [offer(g, 0, 'Book of Taiyou').key]); run(g, idleA, { picks: ['Blindly Loyal Goblin'] });
  endTurn(g); run(g, g => g.prompt.p === 1 && g.prompt.type === 'idle');
  return { ok: took && mNames(g, 0).includes('Blindly Loyal Goblin'), msg: `took ${took}; after the turn A ${mNames(g, 0)}, B ${mNames(g, 1)} (want Goblin stays with A)` };
});

// ---- Banisher of the Light
report('Banisher of the Light: Sangan destroyed is banished and its effect does not activate', () => {
  const g = start({ hand: ['Mystic Tomato'], m: ['Sangan', 'Banisher of the Light'] }, { st: [{ n: 'Ring of Destruction', pos: 'set' }] });
  E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]);
  let sangan = false;
  run(g, idleA, { picks: ['Sangan'], acts: [{ p: 1, n: 'Ring of Destruction' }], watch: g => { if (g.chain.some(l => E.name(l.c) === 'Sangan') || (g.prompt.type === 'yesno' && /Sangan/.test(g.prompt.text || ''))) sangan = true; } });
  return { ok: banNames(g, 0).includes('Sangan') && !sangan, msg: `A banished ${banNames(g, 0)}; Sangan effect seen ${sangan} (want banished, false)` };
});

// ---- Breaker the Magical Warrior
report('Breaker: Trap Hole chained to its Spell Counter placement resolves first', () => {
  const g = start({ hand: ['Breaker the Magical Warrior'] }, { st: [{ n: 'Trap Hole', pos: 'set' }, { n: 'Mystical Space Typhoon', pos: 'set' }] });
  E.act(g, [optKey(g, 'ns:', 'Breaker the Magical Warrior')]);
  let th = false, chainedTo = '';
  run(g, idleA, { picks: ['Breaker the Magical Warrior'], acts: [{ p: 1, n: 'Trap Hole' }], watch: g => { if (offer(g, 1, 'Trap Hole') && !th) { th = true; chainedTo = g.chain.map(l => E.name(l.c)).join('>'); } } });
  return { ok: th && gyNames(g, 0).includes('Breaker the Magical Warrior'), msg: `Trap Hole offered ${th} (chain then: ${chainedTo || 'none'}); A GY ${gyNames(g, 0)}` };
});

console.log(`\n${pass} passed, ${bad} failed`);
