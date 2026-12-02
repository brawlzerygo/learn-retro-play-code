// Edison card rulings, batch 32 (play/.audit/edison-rules/batch-32.json, edisonformat.com card rulings): Toon Mermaid to Zombyra the Dark.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-32.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => z === 'fz' ? (g.p[p].fz ? [E.name(g.p[p].fz)] : []) : g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p;
const idle0 = idle(0);
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => nm(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n).key;
const take = (g, n) => g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)];
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, (policy && policy(g)) || dflt(g)); } return seen; };
const pickPref = want => g => { const p = g.prompt; if (p.type !== 'pick') return null; const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max || 1); return ks.length >= Math.max(p.min, 1) ? ks : null; };
const both = (...fs) => g => { for (const f of fs) { const r = f(g); if (r) return r; } return null; };
const settle = (g, policy, p = 0) => run(g, policy, g => idle(p)(g) && g.chain.length === 0);
const activate = (g, n, policy, p = 0) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && nm(g, o.u) === n); if (!o) throw new Error('no activation for ' + n + ': ' + H.show(g)); E.act(g, [o.key]); return settle(g, policy, p); };
const toBattle = (g, p = 0) => { H.passUntil(g, q => q.type === 'idle' && q.p === p); H.pick(g, /Battle/, p); H.passUntil(g, q => q.type === 'idle' && q.p === p); };
const attack = (g, who, target, p = 0) => { const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === who); if (!a) throw new Error('no attack for ' + who + ' ' + H.show(g)); E.act(g, [a.key]); if (g.prompt && g.prompt.type === 'pick') { const t = target ? g.prompt.opts.find(o => nm(g, o.u) === target) || g.prompt.opts.find(o => /direct/i.test(o.label)) : g.prompt.opts[0]; E.act(g, [(t || g.prompt.opts[0]).key]); } };
const canAttack = (g, who) => !!(g.prompt && g.prompt.type === 'idle' && g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === who));
const lp = (g, p) => g.p[p].lp;
const monAtk = (g, p, n) => { const c = g.p[p].m.find(c => c && E.name(c) === n); return c ? c.atk : null; };

// ---------------------------------------------------------------- Toon Mermaid / Toon World
report('Toon Mermaid #1: Toon World bounced by Giant Trunade, Toon Mermaid stays', () => {
  const g = start(duel({ m: ['Toon Mermaid'], st: [{ n: 'Toon World', pos: 'up' }], hand: ['Giant Trunade'] }, {}));
  activate(g, 'Giant Trunade');
  return { ok: names(g, 0, 'hand').includes('Toon World') && names(g, 0, 'm').includes('Toon Mermaid'), msg: `hand ${names(g, 0, 'hand')}; field ${names(g, 0, 'm')} (want Toon World in hand, Mermaid on field)` };
});
report('Toon Mermaid control: Toon World destroyed by MST, Toon Mermaid destroyed', () => {
  const g = start(duel({ m: ['Toon Mermaid'], st: [{ n: 'Toon World', pos: 'up' }], hand: ['Mystical Space Typhoon'] }, {}));
  activate(g, 'Mystical Space Typhoon', pickPref(['Toon World']));
  return { ok: !names(g, 0, 'm').includes('Toon Mermaid'), msg: `field ${names(g, 0, 'm')}; GY ${names(g, 0, 'gy')} (want Mermaid gone)` };
});

// ---------------------------------------------------------------- Tower of Babel (counters are read off its destruction and the 3000 damage)
const towerGone = g => !names(g, 0, 'st').includes('Tower of Babel');
const TOWER = { n: 'Tower of Babel', pos: 'up' };
report('Tower of Babel #1: a Spell negated by Magic Jammer gives no counter', () => {
  const g = start(duel({ st: [TOWER], hand: Array(5).fill('Upstart Goblin') }, { st: [{ n: 'Magic Jammer', pos: 'set' }], hand: ['Mystic Tomato'] }));
  let jammed = false;
  activate(g, 'Upstart Goblin', g => { if (!jammed && offered(g, 1, 'Magic Jammer')) { jammed = true; return take(g, 'Magic Jammer'); } return null; });
  for (let i = 0; i < 3; i++) activate(g, 'Upstart Goblin');
  const after4 = !towerGone(g);
  activate(g, 'Upstart Goblin');
  return { ok: jammed && after4 && towerGone(g) && lp(g, 0) === 5000, msg: `jammed ${jammed}; Tower alive after 4 Spells (1 negated) ${after4} (want true); gone after the 5th ${towerGone(g)}; A LP ${lp(g, 0)} (want 5000)` };
});
report('Tower of Babel #1: a Continuous Spell destroyed by Dust Tornado before it resolves still gives a counter', () => {
  const g = start(duel({ st: [TOWER], hand: ['Messenger of Peace', 'Upstart Goblin', 'Upstart Goblin', 'Upstart Goblin'] }, { st: [{ n: 'Dust Tornado', pos: 'set' }] }));
  let dt = false;
  activate(g, 'Messenger of Peace', both(g => { if (!dt && offered(g, 1, 'Dust Tornado')) { dt = true; return take(g, 'Dust Tornado'); } return null; }, pickPref(['Messenger of Peace'])));
  for (let i = 0; i < 3; i++) if (!towerGone(g)) activate(g, 'Upstart Goblin');
  return { ok: dt && names(g, 0, 'gy').includes('Messenger of Peace') && towerGone(g) && lp(g, 0) === 5000, msg: `Dust Tornado used ${dt}; Messenger in GY ${names(g, 0, 'gy').includes('Messenger of Peace')}; Tower gone after 3 more Spells ${towerGone(g)}; A LP ${lp(g, 0)} (want gone, 5000)` };
});
report('Tower of Babel #2: Tower chained to a Spell gets no counter for that Spell', () => {
  const g = start(duel({ st: [{ n: 'Tower of Babel', pos: 'set' }], hand: Array(4).fill('Upstart Goblin') }, {}));
  let chained = false;
  activate(g, 'Upstart Goblin', g => { if (!chained && offered(g, 0, 'Tower of Babel') && g.chain.length) { chained = true; return take(g, 'Tower of Babel'); } return null; });
  for (let i = 0; i < 3; i++) if (!towerGone(g)) activate(g, 'Upstart Goblin');
  return { ok: chained && !towerGone(g), msg: `Tower chained to Upstart ${chained}; Tower still on the field after 3 more Spells ${!towerGone(g)} (want true); A LP ${lp(g, 0)}` };
});
report('Tower of Babel #2: a Quick-Play chained to Tower’s own activation gives no counter', () => {
  const g = start(duel({ st: [{ n: 'Tower of Babel', pos: 'set' }], hand: Array(3).fill('Upstart Goblin') }, { st: [{ n: 'Reload', pos: 'set' }], hand: ['Mystic Tomato'] }));
  let rl = false;
  activate(g, 'Tower of Babel', g => { if (!rl && offered(g, 1, 'Reload')) { rl = true; return take(g, 'Reload'); } return null; });
  for (let i = 0; i < 3; i++) if (!towerGone(g)) activate(g, 'Upstart Goblin');
  return { ok: rl && !towerGone(g), msg: `Reload chained ${rl}; Tower still on the field after 3 more Spells ${!towerGone(g)} (want true); B LP ${lp(g, 1)}` };
});
report('Tower of Babel #4: the 4th counter from the opponent’s chained Reload: Tower blows after the chain, the opponent takes 3000', () => {
  const g2 = start(duel({ st: [TOWER], hand: Array(4).fill('Upstart Goblin') }, { st: [{ n: 'Reload', pos: 'set' }], hand: ['Mystic Tomato'] }));
  for (let i = 0; i < 3; i++) activate(g2, 'Upstart Goblin');
  let rl = false, midChainGone = false;
  activate(g2, 'Upstart Goblin', g => { if (g.chain.length && towerGone(g)) midChainGone = true; if (!rl && offered(g, 1, 'Reload')) { rl = true; return take(g, 'Reload'); } return null; });
  return { ok: rl && towerGone(g2) && lp(g2, 1) === 8000 + 4000 - 3000 && lp(g2, 0) === 8000 && !midChainGone, msg: `Reload chained ${rl}; Tower gone ${towerGone(g2)}; blew mid-chain ${midChainGone}; A LP ${lp(g2, 0)} (want 8000); B LP ${lp(g2, 1)} (want 9000: +4000 from Upstarts, -3000)` };
});

// ---------------------------------------------------------------- Urgent Tuning
report('Urgent Tuning #7: Solemn Judgment can’t negate the Synchro Summon it performs', () => {
  const g = start(duel({ st: [{ n: 'Urgent Tuning', pos: 'set' }], m: ['Junk Synchron', 'Vorse Raider'], extra: ['Black Rose Dragon'] }, { st: [{ n: 'Solemn Judgment', pos: 'set' }] }));
  toBattle(g);
  let sawSummonWindow = false;
  activate(g, 'Urgent Tuning', g => { if (offered(g, 1, 'Solemn Judgment') && !g.chain.some(l => l && l.c && E.name(l.c) === 'Urgent Tuning')) sawSummonWindow = true; return pickPref(['Black Rose Dragon', 'Junk Synchron', 'Vorse Raider'])(g); });
  return { ok: names(g, 0, 'm').includes('Black Rose Dragon') && !sawSummonWindow, msg: `Black Rose on field ${names(g, 0, 'm').includes('Black Rose Dragon')}; B offered Solemn on the summon ${sawSummonWindow} (want false)` };
});
report('Urgent Tuning control: a normal Synchro Summon can be answered by Solemn Judgment', () => {
  const g = start(duel({ m: ['Junk Synchron', 'Vorse Raider'], extra: ['Black Rose Dragon'] }, { st: [{ n: 'Solemn Judgment', pos: 'set' }] }));
  const sp = (opt(g, 'syn:') || opt(g, 'sp:', 'Black Rose Dragon')); if (!sp) return { ok: false, msg: 'no Synchro Summon offered: ' + H.show(g) };
  E.act(g, [sp.key]); let saw = false;
  run(g, g => { if (offered(g, 1, 'Solemn Judgment')) saw = true; return pickPref(['Junk Synchron', 'Vorse Raider'])(g); }, g => idle0(g) && g.chain.length === 0);
  return { ok: saw, msg: `Solemn offered on a Main Phase Synchro Summon ${saw} (want true)` };
});

// ---------------------------------------------------------------- Watapon
report('Watapon #1: drawn by Graceful Charity, it can Special Summon itself after the discard', () => {
  const g = start(duel({ hand: ['Graceful Charity'], deckTop: ['Watapon', 'Mystic Tomato', 'Mystic Tomato', ...filler] }, {}));
  let saw = false;
  activate(g, 'Graceful Charity', g => { if (offered(g, 0, 'Watapon')) { saw = true; return take(g, 'Watapon'); } return pickPref(['Mystic Tomato'])(g); });
  return { ok: saw && names(g, 0, 'm').includes('Watapon'), msg: `Watapon offered ${saw}; field ${names(g, 0, 'm')} (want Watapon)` };
});

report('Watapon control: drawn by Upstart Goblin (a plain card-effect draw), it can Special Summon itself', () => {
  const g = start(duel({ hand: ['Upstart Goblin'], deckTop: ['Watapon', ...filler] }, {}));
  let saw = false;
  activate(g, 'Upstart Goblin', g => { if (offered(g, 0, 'Watapon')) { saw = true; return take(g, 'Watapon'); } return null; });
  return { ok: saw, msg: `Watapon offered ${saw}; hand ${names(g, 0, 'hand')}` };
});
report('Watapon #2: added by Painful Choice, it can Special Summon itself', () => {
  const g = start(duel({ hand: ['Painful Choice'], deckTop: ['Watapon', 'Mystic Tomato', 'Sangan', 'Kuriboh', 'Vorse Raider', ...filler] }, {}));
  let saw = false;
  activate(g, 'Painful Choice', g => { if (offered(g, 0, 'Watapon')) { saw = true; return take(g, 'Watapon'); } const p = g.prompt; if (p.type === 'pick' && p.p === 1) { const w = p.opts.find(o => nm(g, o.u) === 'Watapon'); if (w) return [w.key]; } return null; });
  return { ok: saw && names(g, 0, 'm').includes('Watapon'), msg: `Watapon offered ${saw}; hand ${names(g, 0, 'hand')}; field ${names(g, 0, 'm')}` };
});

// ---------------------------------------------------------------- Twin-Headed Behemoth
report('Twin-Headed Behemoth #5: once per Duel; after it revived itself, a second destruction gives no revive', () => {
  const g = start(duel({ m: ['Twin-Headed Behemoth'] }, { m: ['Vorse Raider'] }));
  toBattle(g); attack(g, 'Twin-Headed Behemoth', 'Vorse Raider');
  let first = false;
  run(g, g => { if (!first && offered(g, 0, 'Twin-Headed Behemoth')) { first = true; return take(g, 'Twin-Headed Behemoth'); } if (idle0(g)) return [g.prompt.opts.find(o => o.key === 'end' || /end/i.test(o.label)).key]; return null; }, idle(1));
  const back = monAtk(g, 0, 'Twin-Headed Behemoth');
  if (!first || back !== 1000) return { ok: false, msg: `first revive offered ${first}; ATK back ${back} (want true, 1000): ${H.show(g)}` };
  toBattle(g, 1); attack(g, 'Vorse Raider', 'Twin-Headed Behemoth', 1);
  let second = false;
  run(g, g => { if (offered(g, 0, 'Twin-Headed Behemoth')) second = true; if (idle(1)(g)) return [g.prompt.opts.find(o => o.key === 'end' || /end/i.test(o.label)).key]; return null; }, idle0, 120);
  return { ok: !second && names(g, 0, 'gy').includes('Twin-Headed Behemoth'), msg: `second revive offered ${second} (want false); A GY ${names(g, 0, 'gy')}` };
});

// ---------------------------------------------------------------- Twin Swords of Flashing Light - Tryce
const equipTryce = (g, to) => activate(g, 'Twin Swords of Flashing Light - Tryce', g => { const p = g.prompt; if (p.type !== 'pick') return null; const t = p.opts.find(o => nm(g, o.u) === to && g.p[0].m.some(c => c && c.u === o.u)); return t ? [t.key] : pickPref(['Mystic Tomato'])(g); });
report('Tryce #4: a monster that already attacks twice (Hayabusa Knight) gets no third attack', () => {
  const g = start(duel({ m: ['Hayabusa Knight'], hand: ['Twin Swords of Flashing Light - Tryce', 'Mystic Tomato'] }, {}));
  equipTryce(g, 'Hayabusa Knight');
  if (!names(g, 0, 'st').includes('Twin Swords of Flashing Light - Tryce')) return { ok: false, msg: 'Tryce not equipped: ' + names(g, 0, 'st') };
  toBattle(g); let n = 0;
  for (let i = 0; i < 4 && canAttack(g, 'Hayabusa Knight'); i++) { attack(g, 'Hayabusa Knight'); n++; settle(g); }
  return { ok: n === 2, msg: `attacks made ${n} (want 2); B LP ${lp(g, 1)}` };
});
report('Tryce #2: first attack negated by Magic Cylinder, the second attack is still allowed', () => {
  const g = start(duel({ m: ['Vorse Raider'], hand: ['Twin Swords of Flashing Light - Tryce', 'Mystic Tomato'] }, { st: [{ n: 'Magic Cylinder', pos: 'set' }] }));
  equipTryce(g, 'Vorse Raider');
  toBattle(g); attack(g, 'Vorse Raider'); let cyl = false;
  settle(g, g => { if (!cyl && offered(g, 1, 'Magic Cylinder')) { cyl = true; return take(g, 'Magic Cylinder'); } return null; });
  return { ok: cyl && canAttack(g, 'Vorse Raider'), msg: `Cylinder used ${cyl}; A LP ${lp(g, 0)}; second attack offered ${canAttack(g, 'Vorse Raider')} (want true)` };
});

// ---------------------------------------------------------------- Twin-Shield Defender (halves the current ATK; later changes)
const halveVorse = extra => {
  const g = start(duel({ m: ['Twin-Shield Defender'], hand: extra }, { m: ['Vorse Raider'] }));
  toBattle(g); attack(g, 'Twin-Shield Defender', 'Vorse Raider');
  settle(g, pickPref(['Vorse Raider']));
  if (g.prompt.opts.find(o => o.key === 'endbp')) { E.act(g, ['endbp']); settle(g); }
  return g;
};
report('Twin-Shield Defender #5: Rush Recklessly after the halving adds its 700 on top (950 + 700)', () => {
  const g = halveVorse(['Rush Recklessly']); const h = monAtk(g, 1, 'Vorse Raider');
  if (h !== 950) return { ok: false, msg: `Vorse after Twin-Shield ${h} (want 950) ${H.show(g)}` };
  activate(g, 'Rush Recklessly', pickPref(['Vorse Raider']));
  return { ok: monAtk(g, 1, 'Vorse Raider') === 1650, msg: `Vorse ATK ${monAtk(g, 1, 'Vorse Raider')} (want 1650)` };
});
report('Twin-Shield Defender #6/#8: Megamorph after the halving ends the halving (Vorse becomes 3800 or 950 by LP)', () => {
  const g = halveVorse(['Megamorph']); const h = monAtk(g, 1, 'Vorse Raider');
  if (h !== 950) return { ok: false, msg: `Vorse after Twin-Shield ${h} (want 950)` };
  activate(g, 'Megamorph', pickPref(['Vorse Raider']));
  const want = lp(g, 0) < lp(g, 1) ? 3800 : lp(g, 0) > lp(g, 1) ? 950 : 1900;
  return { ok: monAtk(g, 1, 'Vorse Raider') === want, msg: `A LP ${lp(g, 0)} B LP ${lp(g, 1)}; Vorse ATK ${monAtk(g, 1, 'Vorse Raider')} (want ${want})` };
});

// ---------------------------------------------------------------- Venom Swamp
report('Venom Swamp #2: destroying a monster reduced to 0 ATK does not start a chain', () => {
  const g = start(duel({ fz: 'Venom Swamp', m: [{ n: 'Kuriboh', pos: 'atk' }] }, { st: [{ n: 'Dust Tornado', pos: 'set' }] }));
  let chains = 0, wasEmpty = true;
  run(g, g => { const has = g.chain.length > 0 && g.chain.some(l => l && l.c && E.name(l.c) === 'Venom Swamp'); if (has && wasEmpty) chains++; wasEmpty = g.chain.length === 0; if (idle0(g)) return [g.prompt.opts.find(o => o.key === 'end' || /end/i.test(o.label)).key]; return null; }, idle(1), 80);
  return { ok: names(g, 0, 'gy').includes('Kuriboh') && chains === 1, msg: `Kuriboh destroyed ${names(g, 0, 'gy').includes('Kuriboh')}; chains started by Venom Swamp ${chains} (want 1: the counters only)` };
});

if (bad) process.exit(1);
