// Edison card rulings, batch 04 (play/.audit/edison-rules/batch-04.json, edisonformat.com card rulings): scenario checks for rulings that could differ from today's scripts.
//   node play/engine-ygo/tests/card-rulings/edison-04.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const step = g => { const p = g.prompt; if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); };
// answer every prompt with a default until stop(g); log collects each prompt; watch(g) runs before each answer
const drive = (g, stop, watch = () => {}, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g, i); i++) { seen.push(H.show(g).slice(0, 200)); const before = g.prompt; watch(g); if (g.prompt && g.prompt === before) step(g); } return seen; };
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const fieldNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const toIdle = g => H.passUntil(g, p => p.type === 'idle' && p.p === 0);
// A declares an attack (target name, or null for a direct attack); attack options are atk:<attacker>:<target u | d>
const attack = (g, who, target) => {
  if (g.prompt.text !== 'Battle Phase') E.act(g, ['bp']);
  for (let i = 0; i < 5 && g.prompt.p === 1; i++) step(g);
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === who && (target ? H.name(g, +o.key.split(':')[2]) === target : o.key.endsWith(':d')));
  if (!o) throw new Error(`no attack ${who} -> ${target}: ` + H.show(g));
  E.act(g, [o.key]);
};
const atBP0 = g => g.prompt.type === 'idle' && g.prompt.p === 0 && /Battle/.test(g.prompt.text);
const atMP2 = g => g.prompt.type === 'idle' && g.prompt.p === 0 && /Main Phase 2/.test(g.prompt.text);

report('Exploder Dragon: battle damage is 0 only while it is attacking (defending: damage applies)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Exploder Dragon', pos: 'atk' }] });
  toIdle(g); attack(g, 'Vorse Raider', 'Exploder Dragon'); drive(g, atBP0);
  return { ok: g.p[1].lp === 7100 && gyNames(g, 0).includes('Vorse Raider'), msg: `B LP ${g.p[1].lp} (want 7100); A GY ${gyNames(g, 0)} (want Vorse Raider, by Exploder's trigger)` };
});
report('Exploder Dragon: attacking, battle damage to its controller is 0', () => {
  const g = duel({ m: [{ n: 'Exploder Dragon', pos: 'atk' }] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] });
  toIdle(g); attack(g, 'Exploder Dragon', 'Vorse Raider'); drive(g, atBP0);
  return { ok: g.p[0].lp === 8000 && gyNames(g, 1).includes('Vorse Raider'), msg: `A LP ${g.p[0].lp} (want 8000); B GY ${gyNames(g, 1)}` };
});
report('Skyscraper: a HERO attacking a Defense monster with higher ATK gains 1000', () => {
  const g = duel({ m: [{ n: 'Elemental HERO Avian', pos: 'atk' }], fz: 'Skyscraper' }, { m: [{ n: 'Vorse Raider', pos: 'def' }] });
  toIdle(g); attack(g, 'Elemental HERO Avian', 'Vorse Raider'); drive(g, atBP0);
  return { ok: gyNames(g, 1).includes('Vorse Raider') && g.p[0].lp === 8000, msg: `B GY ${gyNames(g, 1)} (want Vorse Raider, 2000 vs 1200 DEF); A LP ${g.p[0].lp}` };
});
report('Ancient Forest: a monster whose attack was negated by Magic Cylinder is not destroyed at the end of the Battle Phase', () => {
  const g = duel({ m: [{ n: 'Vorse Raider', pos: 'atk' }], fz: 'Ancient Forest' }, { st: [{ n: 'Magic Cylinder', pos: 'set' }] });
  toIdle(g); attack(g, 'Vorse Raider', null); let used = false;
  drive(g, atBP0, g => { const o = offer(g, 1, 'Magic Cylinder'); if (o && !used) { used = true; E.act(g, [o.key]); } });
  if (!used) return { ok: false, msg: 'Magic Cylinder never offered' };
  E.act(g, ['endbp']); drive(g, atMP2);
  return { ok: fieldNames(g, 0).includes('Vorse Raider') && g.p[0].lp === 6100, msg: `A field ${fieldNames(g, 0)} (want Vorse Raider kept); A LP ${g.p[0].lp} (want 6100)` };
});
report('Ancient Forest (control): a monster that attacked is destroyed at the end of the Battle Phase', () => {
  const g = duel({ m: [{ n: 'Vorse Raider', pos: 'atk' }], fz: 'Ancient Forest' }, {});
  toIdle(g); attack(g, 'Vorse Raider', null); drive(g, atBP0); E.act(g, ['endbp']); drive(g, atMP2);
  return { ok: !fieldNames(g, 0).includes('Vorse Raider'), msg: `A field ${fieldNames(g, 0)} (want Vorse Raider gone)` };
});
report('Magic Cylinder: the negated attacker still counts as having attacked (no position change in Main Phase 2)', () => {
  const g = duel({ m: [{ n: 'Vorse Raider', pos: 'atk' }] }, { st: [{ n: 'Magic Cylinder', pos: 'set' }] });
  toIdle(g); attack(g, 'Vorse Raider', null); let used = false;
  drive(g, atBP0, g => { const o = offer(g, 1, 'Magic Cylinder'); if (o && !used) { used = true; E.act(g, [o.key]); } });
  E.act(g, ['endbp']); drive(g, atMP2);
  const pos = g.prompt.opts.find(o => o.key.startsWith('pos:') && H.name(g, o.u) === 'Vorse Raider');
  return { ok: used && !pos, msg: `Cylinder used ${used}; position change offered ${!!pos} (want false)` };
});
const tagOffered = (g) => { let saw = false; E.act(g, ['endbp']); drive(g, atMP2, g => { if (offer(g, 0, 'Gladiator Beast Laquari')) saw = true; }); return saw; };
report('Gladiator Beast Laquari: a direct attack counts as "attacked", so it can tag out', () => {
  const g = duel({ m: [{ n: 'Gladiator Beast Laquari', pos: 'atk' }], deckTop: ['Gladiator Beast Bestiari', ...filler] }, {});
  toIdle(g); attack(g, 'Gladiator Beast Laquari', null); drive(g, atBP0);
  const saw = tagOffered(g);
  return { ok: saw, msg: `tag-out offered after a direct attack: ${saw} (want true); B LP ${g.p[1].lp}` };
});
report('Gladiator Beast Laquari: tag-out offered after battling a monster (control)', () => {
  const g = duel({ m: [{ n: 'Gladiator Beast Laquari', pos: 'atk' }], deckTop: ['Gladiator Beast Bestiari', ...filler] }, { m: [{ n: 'Gemini Elf', pos: 'def' }] });
  toIdle(g); attack(g, 'Gladiator Beast Laquari', 'Gemini Elf'); drive(g, atBP0);
  const saw = tagOffered(g);
  return { ok: saw, msg: `tag-out offered: ${saw} (want true)` };
});
report('Gladiator Beast Laquari: no tag-out when its attack was negated (Magic Cylinder)', () => {
  const g = duel({ m: [{ n: 'Gladiator Beast Laquari', pos: 'atk' }], deckTop: ['Gladiator Beast Bestiari', ...filler] }, { m: [{ n: 'Gemini Elf', pos: 'def' }], st: [{ n: 'Magic Cylinder', pos: 'set' }] });
  toIdle(g); attack(g, 'Gladiator Beast Laquari', 'Gemini Elf'); let used = false;
  drive(g, g => atBP0(g) || (g.prompt.p === 0 && g.prompt.type === 'idle' && !/Battle/.test(g.prompt.text)), g => { const o = offer(g, 1, 'Magic Cylinder'); if (o && !used) { used = true; E.act(g, [o.key]); } });
  if (!used) return { ok: false, msg: 'Magic Cylinder never offered' };
  if (!atBP0(g)) return { ok: false, msg: `left the Battle Phase early: ${H.show(g)}` };
  const saw = tagOffered(g);
  return { ok: !saw, msg: `tag-out offered: ${saw} (want false)` };
});
report('Doomcaliber Knight: Sangan Tributed for Zaborg; Doomcal must negate Zaborg (chained directly to it), Sangan still resolves', () => {
  const g = duel({ hand: ['Zaborg the Thunder Monarch'], m: ['Sangan'], deckTop: ['Mystic Tomato', ...filler] }, { m: [{ n: 'Doomcaliber Knight', pos: 'atk' }, { n: 'Vorse Raider', pos: 'atk' }] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Zaborg the Thunder Monarch')]); let chain = null, yn = [];
  drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0, g => { if (g.chain.length >= 3 && !chain) chain = g.chain.map(l => E.name(l.c)); if (g.prompt.type === 'yesno') yn.push(g.prompt.text); const p = g.prompt; if (p.type === 'pick' && /Sangan|Zaborg|first|order/i.test(p.text || '')) {} });
  const ok = gyNames(g, 0).includes('Zaborg the Thunder Monarch') && gyNames(g, 1).includes('Doomcaliber Knight') && g.p[0].hand.some(c => E.name(c) === 'Mystic Tomato') && fieldNames(g, 1).includes('Vorse Raider');
  return { ok, msg: `chain ${chain}; A GY ${gyNames(g, 0)}; B GY ${gyNames(g, 1)}; A hand ${g.p[0].hand.map(E.name)}; B field ${fieldNames(g, 1)}; yes/no asked: ${yn.join(' / ').slice(0, 120)}` };
});
report('Doomcaliber Knight: its effect is mandatory (not offered as a pass-able choice)', () => {
  const g = duel({ m: [{ n: 'Exploder Dragon', pos: 'atk' }, { n: 'Mystic Tomato', pos: 'atk' }], deckTop: ['Sangan', ...filler] }, { m: [{ n: 'Doomcaliber Knight', pos: 'atk' }] });
  toIdle(g); attack(g, 'Mystic Tomato', 'Doomcaliber Knight'); let asked = false;
  drive(g, atBP0, g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno' && /Mystic Tomato/.test(g.prompt.text)) E.act(g, ['y']); if (g.prompt.p === 1 && (g.prompt.type === 'yesno' && /Doomcaliber/.test(g.prompt.text) || g.prompt.type === 'respond' && offer(g, 1, 'Doomcaliber Knight'))) asked = true; });
  return { ok: gyNames(g, 1).includes('Doomcaliber Knight') && !asked, msg: `B GY ${gyNames(g, 1)} (want Doomcaliber, Tributed vs Mystic Tomato; Tomato negated); B was asked/able to skip: ${asked} (want false); A hand ${g.p[0].hand.map(E.name)}` };
});
report('Prohibition: a Set card already on the field is unaffected', () => {
  const g = duel({ m: [{ n: 'Vorse Raider', pos: 'atk' }], hand: ['Prohibition'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] });
  toIdle(g); E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Prohibition').key]);
  if (g.prompt.type !== 'pick') return { ok: false, msg: 'no declare prompt: ' + H.show(g) };
  const mf = E.cards().find(c => c.n === 'Mirror Force').id; E.act(g, ['cd:' + mf]);
  toIdle(g); attack(g, 'Vorse Raider', null); let saw = false;
  drive(g, atBP0, g => { if (offer(g, 1, 'Mirror Force')) saw = true; });
  return { ok: saw, msg: `Mirror Force offered after Prohibition named it: ${saw} (want true)` };
});
report('Queen of Thorns: Tributing the face-up Queen for a non-Plant Tribute Summon still costs 1000', () => {
  const g = duel({ m: [{ n: 'Queen of Thorns', pos: 'atk' }], hand: ['Zaborg the Thunder Monarch'] }, { m: [{ n: 'Gemini Elf', pos: 'atk' }] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Zaborg the Thunder Monarch')]); drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  const summoned = g.log.some(l => /Summoned Zaborg/.test(l));
  return { ok: summoned && g.p[0].lp === 7000, msg: `Zaborg summoned ${summoned}; A LP ${g.p[0].lp} (want 7000)` };
});
report('Phoenixian Cluster Amaryllis: destroyed after damage calculation when it attacks, then 800 damage', () => {
  const g = duel({ m: [{ n: 'Phoenixian Cluster Amaryllis', pos: 'atk' }] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] });
  toIdle(g); attack(g, 'Phoenixian Cluster Amaryllis', 'Vorse Raider'); drive(g, atBP0);
  return { ok: g.p[1].lp === 6900 && gyNames(g, 0).includes('Phoenixian Cluster Amaryllis'), msg: `B LP ${g.p[1].lp} (want 6900 = 300 battle + 800); A GY ${gyNames(g, 0)}` };
});
report('Ancient Gear Gadjiltron Dragon: the opponent can’t activate Spells/Traps while it attacks', () => {
  const g = duel({ m: [{ n: 'Ancient Gear Gadjiltron Dragon', pos: 'atk' }, { n: 'Vorse Raider', pos: 'atk' }] }, { st: [{ n: 'Mirror Force', pos: 'set' }] });
  toIdle(g); attack(g, 'Ancient Gear Gadjiltron Dragon', null); let saw = false;
  drive(g, atBP0, g => { if (offer(g, 1, 'Mirror Force')) saw = true; });
  attack(g, 'Vorse Raider', null); let saw2 = false;
  drive(g, g => atBP0(g) || saw2, g => { if (offer(g, 1, 'Mirror Force')) saw2 = true; });
  return { ok: !saw && saw2, msg: `Mirror Force offered vs Gadjiltron ${saw} (want false); vs Vorse Raider ${saw2} (want true)` };
});
report('Zombie World: a non-Zombie in hand can’t be Tribute Summoned', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Zaborg the Thunder Monarch'], fz: 'Zombie World' }, {});
  toIdle(g); const o = g.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Zaborg the Thunder Monarch');
  const g2 = duel({ m: ['Vorse Raider'], hand: ['Zaborg the Thunder Monarch'] }, {}); toIdle(g2);
  const o2 = g2.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g2, o.u) === 'Zaborg the Thunder Monarch');
  return { ok: !o && !!o2, msg: `Zaborg Tribute Summon offered with Zombie World ${!!o} (want false), without ${!!o2} (want true)` };
});
report('Botanical Lion: Brain Control can’t take a face-up Botanical Lion', () => {
  const g = duel({ hand: ['Brain Control'] }, { m: [{ n: 'Botanical Lion', pos: 'atk' }, { n: 'Vorse Raider', pos: 'atk' }] });
  toIdle(g); E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Brain Control').key]);
  const p = g.prompt; const names = p.type === 'pick' ? p.opts.map(o => H.name(g, o.u)) : [];
  return { ok: names.includes('Vorse Raider') && !names.includes('Botanical Lion'), msg: `Brain Control targets: ${names} (want Vorse Raider only)` };
});
const actOn = (g, card, target) => { E.act(g, [g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === card).key]);
  for (let i = 0; i < 12 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { const p = g.prompt;
    if (p.type === 'pick' && p.p === 0 && target) { const o = p.opts.find(o => H.name(g, o.u) === target); E.act(g, [(o || p.opts[0]).key]); } else step(g); } };
const frogUse = g => g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Flip Flop Frog');
report('Flip Flop Frog: once per turn is reset by more flips (Book of Moon, then Book of Taiyou)', () => {
  const g = duel({ m: [{ n: 'Flip Flop Frog', pos: 'atk' }], hand: ['Book of Taiyou', 'Book of Moon', 'Book of Taiyou'] }, { m: [{ n: 'Vorse Raider', pos: 'atk' }] });
  toIdle(g); const first = frogUse(g); if (!first) return { ok: false, msg: 'Frog (1) not offered at all: ' + H.show(g) };
  const frog = () => g.p[0].m.find(c => c && E.name(c) === 'Flip Flop Frog');
  E.act(g, [first.key]); drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0); const p1 = frog().pos;
  actOn(g, 'Book of Taiyou', 'Flip Flop Frog'); const p2 = frog().pos, a1 = !!frogUse(g);
  actOn(g, 'Book of Moon', 'Flip Flop Frog'); const p3 = frog().pos;
  actOn(g, 'Book of Taiyou', 'Flip Flop Frog'); const p4 = frog().pos, a2 = !!frogUse(g);
  return { ok: a2, msg: `positions ${p1} > ${p2} > ${p3} > ${p4}; (1) offered after its own flip + Taiyou: ${a1}; after Book of Moon + Taiyou: ${a2} (want true)` };
});
console.log(`${pass} pass, ${bad} fail`);
if (bad) process.exit(1);
