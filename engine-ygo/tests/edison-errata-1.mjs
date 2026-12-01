// Edison errata batch 1: each card's 2010 behaviour on a small board, driven through E.act.
//   node play/engine-ygo/tests/edison-errata-1.mjs        (from the repo root; VERBOSE=1 prints each duel log)
//   OFFICIAL=1 runs the same checks on the bundled scripts (YGOPro's) instead of ours, as a control: those should FAIL.
import { load } from '../test.mjs';
import fs from 'node:fs';
const ctx = await load(), E = ctx.EdisonEngine, F = ctx.FORMATS.edison; E.init(F.cards, { format: 'edison' });
const MINE = [89312388, 47297616, 42940404, 20932152, 88264978, 14878871, 21502796, 26202165, 12538374];
if (process.env.OFFICIAL) for (const c of MINE) {   // YGOPro's own script from the audit copy (Red-Eyes Darkness Metal Dragon's is in pre-errata/)
  const AUD = new URL('../../.audit/edopro/', import.meta.url);
  for (const d of ['official', 'pre-errata']) { const f = new URL(`${d}/c${c}.lua`, AUD); if (fs.existsSync(f)) { ctx.YGO_SCRIPTS.edison[`c${c}.lua`] = fs.readFileSync(f, 'utf8'); break; } }
}
const id = n => { const c = F.cards.find(c => c.n === n); if (!c) throw new Error('no card ' + n); return c.id; };
const FILL = 'Gene-Warped Warwolf';
const deck = (extra = []) => ({ name: 'T', main: Array(20).fill(id(FILL)), extra: extra.map(id) });
const duel = (b0, b1 = {}, ex0 = [], ex1 = []) => E.newDuel({ decks: [deck(ex0), deck(ex1)], seed: 7, first: 0, noShuffle: true, names: ['A', 'B'], board: [b0, b1] });

// answer helpers
const opt = (g, re) => { const o = g.prompt && g.prompt.opts.find(o => re instanceof RegExp ? re.test(o.label) || re.test(o.key) : o.key === re); return o; };
const show = g => g.prompt ? `${g.prompt.type} p${g.prompt.p} "${g.prompt.text}" [${g.prompt.opts.map(o => o.key + '=' + o.label).join(', ')}]` : 'no prompt';
function act(g, keys) { E.act(g, Array.isArray(keys) ? keys : [keys]); }
// pick the option on card c (by u) with a label matching re
const on = (g, c, re = /./) => { const o = g.prompt.opts.find(o => o.u === c.u && re.test(o.label)); if (!o) throw new Error(`no "${re}" on ${E.name(c)}: ${show(g)}`); return o.key; };
const pickName = (g, name) => { const o = g.prompt.opts.find(o => o.label === name); if (!o) throw new Error(`no ${name} to pick: ${show(g)}`); return o.key; };
// pass every response window / say no to optional prompts for the player who isn't p, until the prompt belongs to p (or stop() is true)
function settle(g, stop = () => false, n = 60) {
  while (g.prompt && n-- > 0 && !stop(g)) {
    const pr = g.prompt;
    if (pr.type === 'respond' && opt(g, 'pass')) act(g, 'pass');
    else if (pr.type === 'yesno') act(g, 'y');
    else if (pr.type === 'idle') return;
    else return;
  }
}
// advance to a given turn's prompt for player p (ending turns, passing windows, taking default answers)
function toTurn(g, turn, p, phase) {
  for (let i = 0; i < 200 && g.prompt; i++) {
    const pr = g.prompt;
    if (g.turnNo >= turn && pr.p === p && (!phase || g.phase === phase)) return;
    if (pr.type === 'idle') act(g, opt(g, 'end') ? 'end' : pr.opts[pr.opts.length - 1].key);
    else if (opt(g, 'pass')) act(g, 'pass');
    else if (pr.type === 'yesno') act(g, 'n');
    else act(g, pr.opts[0].key);
  }
}
// record the order of chain links, resolutions and card moves
function trace(g) { const t = []; g.hooks = { ev: (g, e) => { if (e.type === 'move') t.push(`move ${E.name(e.c)} ${e.from}>${e.to}`); else if (e.type === 'summon') t.push(`summon ${e.cs.map(E.name)}`); },
  note: (g, n) => { if (n.type === 'chain') t.push(`chain ${E.name(n.L.c)}`); else if (n.type === 'resolve') t.push(`resolve ${E.name(n.L.c)}`); } }; return t; }
const pos = g => { if (g.prompt && g.prompt.type === 'choose' && /position/i.test(g.prompt.text)) act(g, g.prompt.opts[0].key); };
const find = (g, p, zone, name) => (zone === 'm' || zone === 'st' ? g.p[p][zone].filter(Boolean) : g.p[p][zone]).find(c => E.name(c) === name);
const count = (g, p, zone, name) => (zone === 'm' || zone === 'st' ? g.p[p][zone].filter(Boolean) : g.p[p][zone]).filter(c => E.name(c) === name).length;
// read something from inside the core: Lua that prints with Debug.Message
function luaRead(g, code) { let out = null; const w = console.warn; ctx.YGO_DEBUG = true; console.warn = (...a) => { out = a.slice(1).join(' '); };
  try { E._lua(g, `Debug.Message(tostring(${code}))`); } finally { console.warn = w; ctx.YGO_DEBUG = false; } return out; }

const results = [];
function test(name, fn) {
  let g = null;
  try { const r = fn(x => (g = x)); results.push([name, r === true ? null : r]); }
  catch (e) { results.push([name, e.message.split('\n')[0]]); }
  if (process.env.VERBOSE && g) console.log(`--- ${name}\n${g.log.join('\n')}\n${show(g)}`);
}

/* Sangan: two Sangans sent to the GY in one turn both search (no once per turn), and the searched Quickdraw Synchron
   can still use its effect that turn (no "can't activate cards with that name"). */
test('Sangan', keep => {
  const g = keep(duel({ hand: ['Red-Eyes Black Dragon'], m: ['Sangan', 'Sangan'], deckTop: ['Quickdraw Synchron', 'Card Trooper'] }));
  const reb = find(g, 0, 'hand', 'Red-Eyes Black Dragon');
  act(g, on(g, reb, /Tribute Summon/));
  act(g, g.prompt.opts.map(o => o.key));                       // both Sangans as Tributes
  const acts = g.log.filter(l => /activated Sangan's effect/.test(l)).length;
  if (acts !== 2) return `expected 2 Sangan activations, saw ${acts}`;
  // resolve: Chain Link 2 first
  settle(g, g => g.prompt.type === 'pick'); act(g, pickName(g, 'Card Trooper'));
  settle(g, g => g.prompt.type === 'pick'); act(g, pickName(g, 'Quickdraw Synchron'));
  settle(g);
  if (!find(g, 0, 'hand', 'Quickdraw Synchron') || !find(g, 0, 'hand', 'Card Trooper')) return 'both searches should be in hand: ' + g.p[0].hand.map(E.name);
  const qd = find(g, 0, 'hand', 'Quickdraw Synchron');
  const k = g.prompt.opts.find(o => o.u === qd.u && o.kind === 'act');
  if (!k) return 'Quickdraw Synchron (searched by Sangan) should be able to activate this turn: ' + show(g);
  return true;
});

/* Quickdraw Synchron: an Ignition Effect from the hand that starts a Chain: the cost (a monster from the hand) is paid at
   activation, the opponent can respond while Quickdraw is still in the hand, and it is Special Summoned when it resolves. */
test('Quickdraw Synchron', keep => {
  const g = keep(duel({ hand: ['Quickdraw Synchron', 'Card Trooper'] }));
  const t = trace(g);
  const qd = find(g, 0, 'hand', 'Quickdraw Synchron');
  if (g.prompt.opts.some(o => o.u === qd.u && o.kind === 'sp')) return 'still offered as a Summon procedure';
  act(g, on(g, qd));                                             // activate
  if (g.prompt.type === 'pick') act(g, pickName(g, 'Card Trooper'));
  pos(g); settle(g);
  if (!find(g, 0, 'm', 'Quickdraw Synchron')) return 'not Special Summoned on resolution';
  const want = ['move Card Trooper hand>gy', 'chain Quickdraw Synchron', 'resolve Quickdraw Synchron'];
  const seq = t.filter(x => want.includes(x) || /^summon Quickdraw/.test(x));
  if (seq.join('|') !== 'chain Quickdraw Synchron|move Card Trooper hand>gy|summon Quickdraw Synchron|resolve Quickdraw Synchron') return 'expected cost, chain link, Summon on resolution; got ' + seq.join(' | ');
  return true;
});

/* Treeborn Frog: no once per turn. It comes back in the Standby Phase, the opponent's Torrential Tribute destroys it in
   that same Standby Phase, and it can activate again (ruling: "This effect can activate multiple times in the same Standby Phase"). */
test('Treeborn Frog', keep => {
  const g = keep(duel({ gy: ['Treeborn Frog'] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] }));
  // a preset board with Treeborn in the GY opens on its Standby Phase trigger; otherwise go round to A's next turn
  if (g.prompt.type === 'idle') act(g, 'end');
  for (let i = 0; i < 60 && g.prompt && g.phase !== 'standby' && g.turnNo < 3; i++) { const pr = g.prompt; if (pr.type === 'idle') act(g, 'end'); else if (opt(g, 'pass')) act(g, 'pass'); else if (pr.type === 'yesno') act(g, 'n'); else act(g, pr.opts[0].key); }
  for (let i = 0; i < 10 && g.prompt && g.phase === 'draw'; i++) act(g, opt(g, 'pass') ? 'pass' : g.prompt.opts[0].key);
  let n = 0, torrential = false;
  for (let i = 0; i < 80 && g.prompt && g.phase === 'standby'; i++) {
    const pr = g.prompt;
    const tf = pr.p === 0 && pr.opts.find(o => o.kind === 'act' && E.name(g.p[0].gy.find(c => c.u === o.u) || {}) === 'Treeborn Frog');
    const tt = pr.p === 1 && pr.opts.find(o => o.kind === 'act' && E.name(g.p[1].st.find(c => c && c.u === o.u) || {}) === 'Torrential Tribute');
    if (pr.p === 0 && pr.type === 'yesno' && /Treeborn/.test(pr.text)) { n++; act(g, 'y'); continue; }
    if (tf) { n++; act(g, tf.key); continue; }
    if (tt && find(g, 0, 'm', 'Treeborn Frog')) { torrential = true; act(g, tt.key); continue; }
    if (opt(g, 'pass')) { act(g, 'pass'); continue; }
    if (pr.type === 'yesno') { act(g, 'n'); continue; }
    act(g, pr.opts[0].key);
  }
  if (!torrential) return 'Torrential Tribute never got to destroy Treeborn in the Standby Phase: ' + g.log.slice(-6).join(' / ');
  if (n < 2) return `Treeborn activated ${n} time(s) in one Standby Phase, expected 2`;
  if (!find(g, 0, 'm', 'Treeborn Frog')) return 'Treeborn Frog not on the field after the second activation';
  return true;
});

/* Rescue Cat: no once per turn by name (two Cats both used in one turn) and the Beasts keep their effects. */
test('Rescue Cat', keep => {
  const g = keep(duel({ m: ['Rescue Cat', 'Rescue Cat'], deckTop: ['Nimble Momonga', 'Nimble Momonga', 'X-Saber Airbellum', 'X-Saber Airbellum'] }));
  for (const cat of g.p[0].m.filter(Boolean).filter(c => E.name(c) === 'Rescue Cat')) {
    const k = g.prompt.opts.find(o => o.u === cat.u && o.kind === 'act');
    if (!k) return 'second Rescue Cat could not activate: ' + show(g);
    act(g, k.key);
    for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) {
      const pr = g.prompt;
      if (pr.type === 'pick' && pr.p === 0) act(g, pr.max >= 2 ? pr.opts.slice(0, 2).map(o => o.key) : pr.opts[0].key);
      else if (pr.type === 'choose' && pr.p === 0) act(g, pr.opts[0].key);
      else if (opt(g, 'pass')) act(g, 'pass'); else act(g, pr.opts[0].key);
    }
  }
  const beasts = g.p[0].m.filter(Boolean).filter(c => E.name(c) !== 'Rescue Cat').length;
  if (beasts !== 4) return `expected 4 Beasts Summoned, got ${beasts}: ${g.p[0].m.filter(Boolean).map(E.name)}`;
  const dis = luaRead(g, 'Duel.GetMatchingGroupCount(Card.IsDisabled,0,LOCATION_MZONE,0,nil)');
  if (dis !== '0') return `${dis} Summoned Beast(s) have their effects negated`;
  toTurn(g, 2, 1);
  if (g.p[0].m.filter(Boolean).length !== 0) return 'Beasts should be destroyed in the End Phase';
  return true;
});

/* Red-Eyes Darkness Metal Dragon: two copies Special Summoned from the hand in one turn, and both copies use their
   revive effect the same turn. */
test('Red-Eyes Darkness Metal Dragon', keep => {
  const g = keep(duel({ hand: ['Red-Eyes Darkness Metal Dragon', 'Red-Eyes Darkness Metal Dragon'], m: ['Debris Dragon', 'Mirage Dragon'], gy: ['Red-Eyes Black Dragon', 'Red-Eyes Black Dragon'] }));
  for (let i = 0; i < 2; i++) {
    const r = g.p[0].hand.find(c => E.name(c) === 'Red-Eyes Darkness Metal Dragon');
    const k = g.prompt.opts.find(o => o.u === r.u && o.kind === 'sp');
    if (!k) return `copy ${i + 1} could not be Special Summoned from the hand: ${show(g)}`;
    act(g, k.key);
    if (g.prompt.type === 'pick' && g.prompt.p === 0) act(g, pickName(g, i === 0 ? 'Debris Dragon' : 'Mirage Dragon'));
    pos(g); settle(g);
  }
  if (count(g, 0, 'm', 'Red-Eyes Darkness Metal Dragon') !== 2) return 'expected both copies on the field';
  let revived = 0;
  for (const r of g.p[0].m.filter(Boolean).filter(c => E.name(c) === 'Red-Eyes Darkness Metal Dragon')) {
    const k = g.prompt.opts.find(o => o.u === r.u && o.kind === 'act');
    if (!k) return `copy ${revived + 1}'s revive effect is not usable: ${show(g)}`;
    act(g, k.key); settle(g, g => g.prompt.type === 'pick' && g.prompt.p === 0);
    if (g.prompt.type === 'pick') act(g, g.prompt.opts[0].key);
    if (g.prompt.type === 'choose' && g.prompt.p === 0) act(g, g.prompt.opts[0].key);
    settle(g); revived++;
  }
  if (g.p[0].m.filter(Boolean).length !== 4) return 'expected 2 REDMD plus 2 revived Dragons: ' + g.p[0].m.filter(Boolean).map(E.name);
  return true;
});

/* Ryko: the card to destroy is a target chosen when the Flip effect activates (so it is already locked in while the
   opponent can respond), and the mill comes after the destroy. Played on turn 3 so the opponent's Set MST can respond. */
test('Ryko, Lightsworn Hunter', keep => {
  const g = keep(duel({ m: [{ n: 'Ryko, Lightsworn Hunter', pos: 'set' }] }, { m: ['Card Trooper'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }));
  toTurn(g, 3, 0, 'main1');
  const t = trace(g);
  const ryko = find(g, 0, 'm', 'Ryko, Lightsworn Hunter');
  act(g, on(g, ryko, /Flip/));
  settle(g, g => g.prompt.p === 0 && g.prompt.type !== 'respond');
  if (g.prompt.type === 'yesno' && g.prompt.p === 0) act(g, 'y');   // "destroy a card?"
  if (g.prompt.type === 'pick' && g.prompt.p === 0) act(g, pickName(g, 'Card Trooper'));
  if (!(g.prompt.type === 'respond' && g.prompt.p === 1)) return 'expected the opponent\'s response window: ' + show(g);
  const L = g.chain[g.chain.length - 1];
  if (!L || E.name(L.c) !== 'Ryko, Lightsworn Hunter' || !L.t.some(c => E.name(c) === 'Card Trooper')) return 'Card Trooper is not targeted at activation';
  act(g, 'pass'); settle(g);
  if (!find(g, 1, 'gy', 'Card Trooper')) return 'target not destroyed';
  if (g.p[0].gy.length !== 3) return `expected 3 milled cards, GY has ${g.p[0].gy.length}`;
  const iD = t.indexOf('move Card Trooper m>gy'), iM = t.findIndex(x => /deck>gy/.test(x));
  if (!(iD >= 0 && iD < iM)) return 'expected destroy, then mill; got ' + t.join(' | ');
  return true;
});

/* Machina Gearframe: old Union rule, only 1 Union per monster: with Gearframe A equipped to Machina Soldier,
   Gearframe B can't equip to it. Unequipping Summons in face-up Attack Position. */
test('Machina Gearframe', keep => {
  const g = keep(duel({ m: ['Machina Soldier', 'Machina Gearframe', 'Machina Gearframe'] }));
  const [a, b] = g.p[0].m.filter(Boolean).filter(c => E.name(c) === 'Machina Gearframe');
  const ka = g.prompt.opts.find(o => o.u === a.u && o.kind === 'act');
  if (!ka) return 'Gearframe A has no equip effect: ' + show(g);
  act(g, ka.key);
  if (g.prompt.type === 'pick' && g.prompt.p === 0) act(g, pickName(g, 'Machina Soldier'));
  settle(g);
  if (!g.p[0].st.filter(Boolean).some(c => c.u === a.u)) return 'Gearframe A was not equipped';
  const kb = g.prompt.opts.find(o => o.u === b.u && o.kind === 'act');
  if (kb) {
    act(g, kb.key);
    if (g.prompt.type === 'pick' && g.prompt.p === 0 && opt(g, /Machina Soldier/)) return 'Gearframe B could target the Soldier that already has a Union equipped';
    return 'Gearframe B was offered an equip with no legal target: ' + show(g);
  }
  return true;
});
test('Machina Gearframe (unequip)', keep => {
  const g = keep(duel({ m: ['Machina Soldier', 'Machina Gearframe'] }));
  const a = find(g, 0, 'm', 'Machina Gearframe');
  act(g, g.prompt.opts.find(o => o.u === a.u && o.kind === 'act').key);
  if (g.prompt.type === 'pick' && g.prompt.p === 0) act(g, pickName(g, 'Machina Soldier'));
  settle(g);
  toTurn(g, 3, 0, 'main1');
  const k = g.prompt.opts.find(o => o.u === a.u && o.kind === 'act');
  if (!k) return 'no unequip option: ' + show(g);
  act(g, k.key);
  if (g.prompt && g.prompt.p === 0 && g.prompt.type === 'choose' && /Defense/.test(g.prompt.opts.map(o => o.label).join())) return 'offered a Defense Position Summon';
  settle(g);
  const gf = find(g, 0, 'm', 'Machina Gearframe');
  if (!gf || gf.pos !== 'atk') return 'not Summoned in face-up Attack Position';
  return true;
});

/* Elemental HERO Prisma: no cost. The Deck monster is sent when the effect resolves, so while the Chain is open
   nothing has left the Deck yet. */
test('Elemental HERO Prisma', keep => {
  // turn 3, so the opponent's Set MST gives a response window while Prisma's effect is on the Chain
  const g = keep(duel({ m: ['Elemental HERO Prisma'], deckTop: [FILL, 'Elemental HERO Avian'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }, ['Elemental HERO Flame Wingman']));
  toTurn(g, 3, 0, 'main1');
  const pr = find(g, 0, 'm', 'Elemental HERO Prisma');
  act(g, g.prompt.opts.find(o => o.u === pr.u && o.kind === 'act').key);
  if (g.prompt.type === 'pick' && g.prompt.p === 0) return 'asked to reveal or send at activation (a cost): ' + show(g);
  if (!(g.prompt.type === 'respond' && g.prompt.p === 1)) return 'expected the opponent\'s response window: ' + show(g);
  if (find(g, 0, 'gy', 'Elemental HERO Avian')) return 'Avian left the Deck at activation';
  act(g, 'pass');
  for (let i = 0; i < 10 && g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0; i++)
    act(g, opt(g, /Flame Wingman/) ? pickName(g, 'Elemental HERO Flame Wingman') : pickName(g, 'Elemental HERO Avian'));
  settle(g);
  if (!find(g, 0, 'gy', 'Elemental HERO Avian')) return 'Avian not sent on resolution';
  const code = luaRead(g, 'Duel.GetFieldCard(0,LOCATION_MZONE,' + g.p[0].m.indexOf(pr) + '):GetCode()');
  if (code !== String(id('Elemental HERO Avian'))) return `Prisma's name did not become Avian (code ${code})`;
  return true;
});
test('Elemental HERO Prisma (leaves the field)', keep => {
  // the opponent chains Compulsory Evacuation Device to bounce Prisma: nothing is revealed or sent (Edison errata)
  const g = keep(duel({ m: ['Elemental HERO Prisma'], deckTop: [FILL, 'Elemental HERO Avian'] }, { st: [{ n: 'Compulsory Evacuation Device', pos: 'set' }] }, ['Elemental HERO Flame Wingman']));
  toTurn(g, 3, 0, 'main1');
  const pr = find(g, 0, 'm', 'Elemental HERO Prisma');
  act(g, g.prompt.opts.find(o => o.u === pr.u && o.kind === 'act').key);
  const ced = g.prompt.p === 1 && g.prompt.opts.find(o => o.kind === 'act');
  if (!ced) return 'expected the opponent to be able to chain Compulsory Evacuation Device: ' + show(g);
  act(g, ced.key);
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle'); i++) {
    const p = g.prompt; if (p.type === 'pick' && p.p === 1) act(g, pickName(g, 'Elemental HERO Prisma'));
    else if (p.type === 'pick' && p.p === 0) return 'Prisma asked to reveal or send although it left the field: ' + show(g);
    else if (opt(g, 'pass')) act(g, 'pass'); else act(g, p.opts[0].key);
  }
  if (!find(g, 0, 'hand', 'Elemental HERO Prisma')) return 'Prisma was not bounced';
  if (g.p[0].gy.length) return 'a card was sent anyway: ' + g.p[0].gy.map(E.name);
  return true;
});

/* Light and Darkness Dragon: destroyed by battle with a monster in the GY: all your cards are destroyed first, then the
   target is Special Summoned as a separate step and stays on the field. YGOPro's script already plays it this way
   (Duel.BreakEffect between the two), so no Edison version is needed; this checks it. */
test('Light and Darkness Dragon', keep => {
  const g = keep(duel({ m: ['Light and Darkness Dragon', 'Card Trooper'], gy: ['Red-Eyes Black Dragon'], st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] }, { m: ['Five-Headed Dragon'] }));
  const t = trace(g);
  act(g, 'bp');
  const ladd = find(g, 0, 'm', 'Light and Darkness Dragon');
  const atk = g.prompt.opts.find(o => o.u === ladd.u && o.kind === 'atk');
  if (!atk) return 'no attack: ' + show(g);
  act(g, atk.key);
  for (let i = 0; i < 40 && g.prompt && !(g.prompt.type === 'idle' || (g.prompt.p === 0 && /Battle/.test(g.prompt.text) && opt(g, 'endbp'))); i++) {
    const p = g.prompt; if (p.type === 'pick' && p.p === 0) act(g, opt(g, /Red-Eyes Black/) ? pickName(g, 'Red-Eyes Black Dragon') : p.opts[0].key);
    else if (opt(g, 'pass')) act(g, 'pass'); else if (p.type === 'yesno') act(g, 'y'); else act(g, p.opts[0].key);
  }
  if (!find(g, 0, 'gy', 'Light and Darkness Dragon')) return 'LADD not destroyed';
  if (!find(g, 0, 'gy', 'Mystical Space Typhoon') || find(g, 0, 'm', 'Card Trooper')) return 'your other cards were not destroyed';
  if (!find(g, 0, 'm', 'Red-Eyes Black Dragon')) return 'the target was not Special Summoned (or was destroyed with the rest)';
  const iD = Math.max(t.indexOf('move Card Trooper m>gy'), t.indexOf('move Mystical Space Typhoon st>gy')), iS = t.findIndex(x => /^summon Red-Eyes Black Dragon/.test(x));
  if (!(iD >= 0 && iS > iD)) return 'expected destroy, then Summon; got ' + t.join(' | ');
  return true;
});

let bad = 0;
for (const [n, err] of results) { console.log(`${err ? 'FAIL' : 'ok  '} ${n}${err ? ': ' + err : ''}`); if (err) bad++; }
process.exitCode = bad ? 1 : 0;
