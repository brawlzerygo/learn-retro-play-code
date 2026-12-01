// Your own chances to respond (rules revision 2): offered and never marked minor right after your own play, so
// "Skip minor chances" can't pass them (2026-12-01, players' reports: a second Trap chained to Heavy Storm, Injection
// Fairy Lily on its own attack, Tribe-Infecting Virus's priority after its summon, a second Gladiator Beast tag-out).
//   node play/engine-ygo/tests/chances.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.goat.cards, { format: 'goat' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], yv: 2, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && g.prompt.type === 'respond' && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n);
// pass until player p is offered card n (or the duel moves on to an idle prompt); returns the prompt or null
const until = (g, p, n) => { for (let i = 0; i < 40 && g.prompt; i++) { if (offer(g, p, n)) return g.prompt; if (g.prompt.type === 'idle') return null; if (g.prompt.type === 'respond') E.act(g, ['pass']); else if (g.prompt.type === 'yesno') E.act(g, ['n']); else E.act(g, [g.prompt.opts[0].key]); } return null; };

report('a second Trap chained to your own first one', () => {
  const g = duel({ hand: ['Heavy Storm'] }, { st: ['Scapegoat', 'Waboku'] });
  H.pick(g, /Heavy Storm/, 0);
  const p1 = until(g, 1, 'Scapegoat'); if (!p1) return { ok: false, msg: 'B never offered Scapegoat' };
  E.act(g, [offer(g, 1, 'Scapegoat').key]);
  const p2 = until(g, 1, 'Waboku'); if (!p2) return { ok: false, msg: 'B never offered Waboku after its own Scapegoat' };
  return { ok: !p2.minor, msg: `B offered Waboku right after its own Scapegoat; minor ${!!p2.minor} (want false)` };
});
report('Injection Fairy Lily on its own attack', () => {
  const g = duel({ m: ['Injection Fairy Lily'] }, { m: ['Summoned Skull'] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.pick(g, /Injection Fairy Lily/, 0);
  if (g.prompt && g.prompt.type === 'pick') H.pick(g, /Summoned Skull/, 0);
  const p = until(g, 0, 'Injection Fairy Lily'); if (!p) return { ok: false, msg: 'A never offered Lily during its attack' };
  return { ok: !p.minor, msg: `A offered Lily during its own attack; minor ${!!p.minor} (want false)` };
});
report("Tribe-Infecting Virus's priority after its summon", () => {
  const g = duel({ hand: ['Tribe-Infecting Virus', 'Mystic Tomato'] }, { m: ['Summoned Skull'], st: ['Book of Moon'] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Normal Summon/, 0);
  if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  const p = g.prompt; const o = offer(g, 0, 'Tribe-Infecting Virus');
  return { ok: !!o && !p.minor, msg: `first chance after the summon goes to ${p ? 'p' + p.p + ' ' + p.type : 'none'}; Virus offered ${!!o}, minor ${p && !!p.minor} (want true, false)` };
});
// Edison: Arcane Apprentice's search when another material's effect (Witch of the Black Forest) triggers at the same time: revision 1
// skipped it (a player's report R-1065, 2026-12-01)
E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
report("Arcane Apprentice's search after your own Synchro Summon", () => {
  const g = duel({ m: ['Arcane Apprentice', 'Witch of the Black Forest'], extra: ['Goyo Guardian'], deckTop: ['Assault Mode Activate', ...filler.slice(1)] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => o.kind === 'syn'); if (!o) return { ok: false, msg: 'no Synchro Summon offered: ' + H.show(g) };
  E.act(g, [o.key]);
  for (let i = 0; i < 10 && g.prompt && g.prompt.type === 'pick'; i++) { const want = g.prompt.opts.filter(x => /Arcane Apprentice|Witch/.test(H.name(g, x.u))).map(x => x.key); E.act(g, want.length ? want : [g.prompt.opts[0].key]); }
  const p = until(g, 0, 'Arcane Apprentice'); if (!p) return { ok: false, msg: 'A never offered Arcane Apprentice after the Synchro Summon: ' + H.show(g) };
  E.act(g, [offer(g, 0, 'Arcane Apprentice').key]);
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, g.prompt.type === 'pick' ? g.prompt.opts.slice(0, Math.max(g.prompt.min, 1)).map(o => o.key) : g.prompt.type === 'respond' ? ['pass'] : g.prompt.type === 'yesno' ? ['y'] : [g.prompt.opts[0].key]);
  const got = g.p[0].hand.some(c => E.name(c) === 'Assault Mode Activate');
  return { ok: !p.minor && got, msg: `offered after its own Synchro Summon, minor ${!!p.minor} (want false); Assault Mode Activate added ${got}` };
});
if (bad) process.exit(1);
