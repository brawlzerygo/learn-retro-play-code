// Edison card rulings, batch 22 (play/.audit/edison-rules/batch-22.json, edisonformat.com card rulings): Super Robolady to Wall of Ivy.
// Only the rulings where today's YGOPro scripts could plausibly differ are played out here; the rest were checked by reading the scripts.
//   node play/engine-ygo/tests/card-rulings/edison-22.mjs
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
// watch for player p being offered card n while driving to stop
const watch = (g, p, n, policy, stop, lim = 80) => { let saw = false; run(g, g => { if (offered(g, p, n)) saw = true; return policy ? policy(g) : null; }, stop, lim); return saw; };

// ---------------------------------------------------------------- Tethys, Goddess of Light
report('Tethys #7: a Fairy drawn by Upstart Goblin misses the timing (LP gain is the last thing)', () => {
  const g = start(duel({ m: ['Tethys, Goddess of Light'], hand: ['Upstart Goblin'], deckTop: ['Shining Angel', ...filler] }, {}));
  E.act(g, [actKey(g, 'Upstart Goblin')]);
  const saw = watch(g, 0, 'Tethys, Goddess of Light', null, idle0);
  const drew = names(g, 0, 'hand').includes('Shining Angel');
  return { ok: drew && !saw, msg: `drew Shining Angel ${drew}; Tethys offered ${saw} (want false)` };
});
report('Tethys #1 control: a Fairy drawn in the Draw Phase lets Tethys activate', () => {
  const g = start(duel({ m: ['Tethys, Goddess of Light'], deckTop: ['Shining Angel', ...filler] }, {}));
  let saw = false;
  for (let i = 0; i < 120 && g.prompt && !(g.prompt.type === 'idle' && g.turnNo === 3); i++) { if (offered(g, 0, 'Tethys, Goddess of Light')) saw = true; const p = g.prompt; E.act(g, p.type === 'idle' ? [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key] : dflt(g)); }
  return { ok: saw, msg: `Tethys offered after the turn-3 draw ${saw} (want true)` };
});

// ---------------------------------------------------------------- Trojan Gladiator Beast
report('Trojan Gladiator Beast #1: Bottomless Trap Hole can’t answer the Summon (the draw came last)', () => {
  const g = start(duel({ hand: ['Gladiator Beast Laquari'], st: [{ n: 'Trojan Gladiator Beast', pos: 'set' }] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] }));
  if (!offered(g, 0, 'Trojan Gladiator Beast')) return { ok: false, msg: 'Trojan not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Trojan Gladiator Beast')]);
  const saw = watch(g, 1, 'Bottomless Trap Hole', pickPref(['Gladiator Beast Laquari']), idle0);
  const on = names(g, 1, 'm').includes('Gladiator Beast Laquari');
  return { ok: on && !saw, msg: `Laquari on B's field ${on}; B offered Bottomless ${saw} (want false)` };
});
report('Trojan Gladiator Beast control: Bottomless answers a plain Monster Reborn of Laquari', () => {
  const g = start(duel({ hand: ['Monster Reborn'], gy: ['Gladiator Beast Laquari'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Monster Reborn')]);
  const saw = watch(g, 1, 'Bottomless Trap Hole', pickPref(['Gladiator Beast Laquari']), idle0);
  return { ok: saw, msg: `B offered Bottomless ${saw} (want true)` };
});

// ---------------------------------------------------------------- Tyrant Dragon
report('Tyrant Dragon #10: Monster Reborn can’t target it when you control no Dragon', () => {
  const g = start(duel({ hand: ['Monster Reborn'] }, { gy: ['Tyrant Dragon'] }));
  const o = offered(g, 0, 'Monster Reborn');
  return { ok: !o, msg: `Monster Reborn offered with no Dragon to Tribute ${o} (want false)` };
});
report('Tyrant Dragon #9-11 control: with a Dragon, Reborn brings it back and the Dragon is Tributed on resolution', () => {
  const g = start(duel({ hand: ['Monster Reborn'], m: ['Masked Dragon'] }, { gy: ['Tyrant Dragon'] }));
  if (!offered(g, 0, 'Monster Reborn')) return { ok: false, msg: 'Reborn not offered ' + H.show(g) };
  E.act(g, [actKey(g, 'Monster Reborn')]); run(g, pickPref(['Tyrant Dragon', 'Masked Dragon']), idle0);
  const on = names(g, 0, 'm'), gy = names(g, 0, 'gy');
  return { ok: on.includes('Tyrant Dragon') && gy.includes('Masked Dragon'), msg: `A field ${on}; A GY ${gy} (want Tyrant on field, Masked Dragon in GY)` };
});

// ---------------------------------------------------------------- Total Defense Shogun
report('Total Defense Shogun #3: nothing can be chained to his change to Defense Position', () => {
  const g = start(duel({ hand: ['Total Defense Shogun'], m: ['Mystic Tomato'] }, { st: [{ n: 'Spellbinding Circle', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Total Defense Shogun').key]);
  let sawOnShogun = false, ctl = false;
  run(g, g => { if (offered(g, 1, 'Spellbinding Circle')) { if (g.chain.length && E.name(g.chain[g.chain.length - 1].c) === 'Total Defense Shogun') sawOnShogun = true; else ctl = true; } return pickPref(['Mystic Tomato'])(g); }, idle0);
  const s = g.p[0].m.find(c => c && E.name(c) === 'Total Defense Shogun');
  return { ok: !sawOnShogun, msg: `B offered Spellbinding with Shogun's effect on the chain ${sawOnShogun} (want false); offered elsewhere ${ctl}; Shogun pos ${s && s.pos}` };
});
report('Total Defense Shogun #7: attacking in Defense Position as the only monster, Mirror Force can’t be activated', () => {
  const g = duel({ m: [{ n: 'Total Defense Shogun', pos: 'def' }] }, { m: ['Vorse Raider'], st: [{ n: 'Mirror Force', pos: 'set' }] });
  toBattle(g);
  const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Total Defense Shogun');
  if (!a) return { ok: false, msg: 'Shogun in Defense not offered an attack ' + H.show(g) };
  E.act(g, [a.key]);
  const saw = watch(g, 1, 'Mirror Force', pickPref(['Vorse Raider']), g => idle0(g), 40);
  return { ok: !saw, msg: `B offered Mirror Force ${saw} (want false)` };
});

// ---------------------------------------------------------------- Tongue Twister
const twister = setIt => {
  const g = start(duel({ hand: ['Tongue Twister', 'Dark Hole'], m: ['Mystic Tomato'] }, {}));
  const o = opt(g, setIt ? 'set:' : 'ns:', 'Tongue Twister'); if (!o) throw new Error('no ' + (setIt ? 'set' : 'ns') + ' ' + H.show(g));
  E.act(g, [o.key]); run(g, pickPref(['Mystic Tomato']), idle0);
  const h0 = g.p[0].hand.length;
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, null, idle0);
  return { drew: g.p[0].hand.length - (h0 - 1), gy: names(g, 0, 'gy').includes('Tongue Twister'), ban: names(g, 0, 'ban').includes('Tongue Twister') };
};
report('Tongue Twister #3: Tribute Set, then destroyed: no draw', () => {
  const r = twister(true);
  return { ok: r.drew === 0, msg: `drew ${r.drew} (want 0); in GY ${r.gy}, banished ${r.ban}` };
});
report('Tongue Twister #1 control: Tribute Summoned, then destroyed: draw 2 and banish it', () => {
  const r = twister(false);
  return { ok: r.drew === 2 && r.ban, msg: `drew ${r.drew} (want 2); banished ${r.ban}` };
});

// ---------------------------------------------------------------- Voltanis the Adjudicator
const voltanis = discard => {
  const g = start(duel({ hand: ['Mystical Space Typhoon', 'Upstart Goblin'] }, { hand: ['Voltanis the Adjudicator'], m: ['Mystic Tomato'], st: [{ n: 'Magic Drain', pos: 'set' }, { n: 'Mirror Force', pos: 'set' }] }));
  E.act(g, [actKey(g, 'Mystical Space Typhoon')]);
  let drained = false, saw = false, asked = '';
  run(g, g => {
    const p = g.prompt;
    if (offered(g, 1, 'Voltanis the Adjudicator')) saw = true;
    if (p.p === 1 && !drained && offered(g, 1, 'Magic Drain')) { drained = true; return [actKey(g, 'Magic Drain')]; }
    if (p.p === 0 && drained && (p.type === 'choose' || p.type === 'yesno' || p.type === 'pick')) {
      asked += ' ' + H.show(g).slice(0, 140);
      if (p.type === 'yesno') return [discard ? 'y' : 'n'];
      if (p.type === 'pick') return pickPref(['Upstart Goblin'])(g);
      return [p.opts[discard ? 0 : p.opts.length - 1].key];   // Option 1 = discard a Spell, Option 2 = don't
    }
    return pickPref(['Mirror Force'])(g);
  }, g => idle0(g) && g.chain.length === 0, 80);
  return { g, drained, saw, asked, discarded: names(g, 0, 'gy').includes('Upstart Goblin') };
};
report('Voltanis #11: opponent discards a Spell to stop Magic Drain, so Voltanis can’t activate', () => {
  const r = voltanis(true);
  if (!r.drained || !r.discarded) return { ok: false, msg: `setup: Magic Drain used ${r.drained}, A discarded ${r.discarded}; prompts${r.asked}` };
  return { ok: !r.saw, msg: `Voltanis offered ${r.saw} (want false)` };
});
report('Voltanis control: Magic Drain negates the Spell (no discard), Voltanis can activate', () => {
  const r = voltanis(false);
  if (!r.drained) return { ok: false, msg: 'setup: Magic Drain not used' };
  return { ok: r.saw && !r.discarded, msg: `A discarded ${r.discarded}; Voltanis offered ${r.saw} (want true)` };
});

// ---------------------------------------------------------------- Thunder Dragon
report('Thunder Dragon #1/#3: discardable with Banisher of the Light out; not without a Thunder Dragon in the Deck', () => {
  const g1 = start(duel({ hand: ['Thunder Dragon'], m: ['Banisher of the Light'], deckTop: ['Thunder Dragon', ...filler] }, {}));
  const a = offered(g1, 0, 'Thunder Dragon');
  const g2 = start(duel({ hand: ['Thunder Dragon'] }, {}));
  const b = offered(g2, 0, 'Thunder Dragon');
  return { ok: a && !b, msg: `offered with Banisher + Deck copy ${a} (want true); with no copy in Deck ${b} (want false)` };
});

// ---------------------------------------------------------------- Volcanic Hammerer / Volcanic Slicer
report('Volcanic Hammerer #2 / Volcanic Slicer #3: usable on the first turn of the Duel', () => {
  const g = start(duel({ m: ['Volcanic Hammerer', 'Volcanic Slicer'], gy: ['Volcanic Scattershot'] }, {}));
  const h = offered(g, 0, 'Volcanic Hammerer'), s = offered(g, 0, 'Volcanic Slicer');
  return { ok: h && s, msg: `turn ${g.turnNo}: Hammerer offered ${h}, Slicer offered ${s} (want both true)` };
});

// ---------------------------------------------------------------- Thousand Needles
report('Thousand Needles #1: attacker with ATK equal to its DEF is not destroyed', () => {
  const g = duel({ m: ['Elemental HERO Stratos'] }, { m: [{ n: 'Thousand Needles', pos: 'def' }] });
  toBattle(g); const a = g.prompt.opts.find(o => o.key.startsWith('atk:') && nm(g, o.u) === 'Elemental HERO Stratos');
  E.act(g, [a.key]); run(g, pickPref(['Thousand Needles']), g => idle0(g), 40);
  const alive = names(g, 0, 'm').includes('Elemental HERO Stratos');
  return { ok: alive, msg: `Stratos (1800) still on field after attacking Needles (DEF 1800) ${alive} (want true)` };
});

if (bad) process.exit(1);
