// Edison rules compendium checks (edisonformat.net/rules/compendium, read 2026-12-01): one case per rule the engine must follow.
//   node play/engine-ygo/tests/edison-compendium.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 300) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
// answer every prompt with a default until fn(g) says stop; records each prompt
const drive = (g, stop, n = 40) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g, i); i++) { seen.push(H.show(g)); const p = g.prompt; if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); } return seen; };
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));

report('Zero-ATK monsters: 0 ATK attacks 0 ATK, both destroyed', () => {
  const g = duel({ m: ['Thousand-Eyes Idol'] }, { m: ['Thousand-Eyes Idol'] });
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); E.act(g, [optKey(g, 'atk', 'Thousand-Eyes Idol')]);
  if (g.prompt && g.prompt.type === 'pick') E.act(g, [g.prompt.opts[0].key]);
  drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  return { ok: gyNames(g, 0).includes('Thousand-Eyes Idol') && gyNames(g, 1).includes('Thousand-Eyes Idol'), msg: `A GY ${gyNames(g, 0)}; B GY ${gyNames(g, 1)} (want Idol in both)` };
});
report('Paying Life Points: a cost equal to your LP can’t be paid', () => {
  const g = duel({ hand: ['Brain Control'], lp: 800 }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Brain Control');
  return { ok: !o, msg: `Brain Control (800 LP) offered at 800 LP: ${!!o} (want false)` };
});
report('Changing Control: you can change the position of a monster your opponent summoned this turn', () => {
  const g = duel({ hand: ['Mystic Tomato', 'Brain Control'] }, { st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]);
  if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  for (let i = 0; i < 10 && g.prompt && !(g.prompt.p === 1 && g.prompt.type === 'respond'); i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : [g.prompt.opts[0].key]);
  const call = offer(g, 1, 'Call of the Haunted'); if (!call) return { ok: false, msg: 'B never offered Call: ' + H.show(g) };
  E.act(g, [call.key]); drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  const bc = offer(g, 0, 'Brain Control'); if (!bc) return { ok: false, msg: 'Brain Control not offered: ' + H.show(g) };
  E.act(g, [bc.key]); drive(g, g => g.prompt.type === 'idle' && g.prompt.p === 0);
  const pos = g.prompt.opts.find(o => o.key.startsWith('pos:') && H.name(g, o.u) === 'Vorse Raider');
  return { ok: !!pos, msg: `Change position offered for the stolen Vorse Raider: ${!!pos} (want true)` };
});
report('SEGOC and Early Trigger: Sangan Tributed for Caius triggers first', () => {
  const g = duel({ hand: ['Caius the Shadow Monarch'], m: ['Sangan'] }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]);
  const asked = []; let order = null;
  for (let i = 0; i < 20 && g.prompt; i++) {
    if (g.chain.length >= 2) { order = g.chain.map(l => E.name(l.c)); break; }
    asked.push(H.show(g).slice(0, 140)); const p = g.prompt;
    if (p.type === 'pick') E.act(g, [p.opts.find(o => /Sangan|Vorse/.test(H.name(g, o.u)) && H.name(g, o.u) !== 'Vorse Raider' ? o : null)?.key || p.opts[0].key]);
    else if (p.type === 'choose' && /first/.test(p.text || '')) { const caius = p.opts.find(o => H.name(g, o.u) === 'Caius the Shadow Monarch'); E.act(g, [(caius || p.opts[0]).key]); }   // try to put Caius first: the engine must not allow it
    else if (p.type === 'respond') E.act(g, ['pass']); else E.act(g, [p.opts[0].key]);
  }
  return { ok: !!order && order[0] === 'Sangan', msg: `chain ${order ? order.join(' > ') : 'never formed'} (want Sangan first); prompts: ${asked.join(' / ').slice(0, 300)}` };
});
report('Missing the Timing: a summon at Chain Link 2 can’t be answered by Bottomless Trap Hole', () => {
  const g = duel({ hand: ['Reinforcement of the Army'], deckTop: ['Marauding Captain', ...filler], st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Vorse Raider'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Reinforcement of the Army').key]);
  for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'respond' && offer(g, 0, 'Call of the Haunted')); i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : [g.prompt.opts[0].key]);
  const call = offer(g, 0, 'Call of the Haunted'); if (!call) return { ok: false, msg: 'A never offered Call in the chain: ' + H.show(g) };
  E.act(g, [call.key]); let saw = false;
  for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { if (offer(g, 1, 'Bottomless Trap Hole')) saw = true; const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : p.type === 'yesno' ? ['n'] : [p.opts[0].key]); }
  return { ok: !saw, msg: `B offered Bottomless after the chain: ${saw} (want false)` };
});
report('Missing the Timing: Dupe Frog Tributed for a Tribute Summon can’t activate', () => {
  const g = duel({ hand: ['Caius the Shadow Monarch'], m: ['Dupe Frog'], deckTop: ['Swap Frog', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]);
  let saw = false; for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { if (offer(g, 0, 'Dupe Frog')) saw = true; const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); }
  return { ok: !saw, msg: `Dupe Frog's effect offered: ${saw} (want false)` };
});
report('Ignition Priority after a Gemini Summon', () => {
  const g = duel({ m: ['Gigaplant', 'Red-Eyes Darkness Metal Dragon'], gy: ['Red-Eyes Black Dragon'] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); const gem = g.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Gigaplant') || g.prompt.opts.find(o => H.name(g, o.u) === 'Gigaplant' && /Summon/i.test(o.label));
  if (!gem) return { ok: false, msg: 'no Gemini Summon offered: ' + H.show(g) };
  E.act(g, [gem.key]); for (let i = 0; i < 3 && g.prompt && g.prompt.type === 'choose'; i++) E.act(g, [g.prompt.opts[0].key]);
  const o = offer(g, 0, 'Red-Eyes Darkness Metal Dragon');
  return { ok: !!o && g.prompt.type === 'respond', msg: `after the Gemini Summon: ${H.show(g).slice(0, 160)} (want A offered REDMD)` };
});
if (bad) process.exit(1);
