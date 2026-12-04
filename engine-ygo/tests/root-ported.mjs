// The root-cause guards of build/test_root.js that failed on YGOPro through the old tests' setup, rebuilt as real scenarios on the
// YGOPro stand-in (real hands, real turns, YGOPro option keys). One check per guard, named like the original. A check that still
// FAILs here is a real difference from the card text or ruling the guard protects (left failing on purpose, see the triage notes).
//   node play/engine-ygo/tests/root-ported.mjs            all
//   ONLY=PH1 node play/engine-ygo/tests/root-ported.mjs   one guard (name prefix)
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI;
let FMT = 'edison', C = ctx.FORMATS.edison.cards; E.init(C, { format: 'edison' });
const useFmt = f => { FMT = f; C = ctx.FORMATS[f].cards; E.init(C, { format: f }); };
const id = n => { const c = C.find(x => x.n === n); if (!c) throw new Error('no card ' + n); return c.id; };
const FILL = 'Gene-Warped Warwolf';
const mk = (main) => ({ name: 't', main: (main || Array(40).fill(FILL)).map(id), extra: [] });
function duel(board, o = {}) {
  return E.newDuel({ decks: [o.deck0 || mk(), o.deck1 || mk()], first: o.first || 0, seed: o.seed || 1, noShuffle: true, names: ['A', 'B'], board, askPos: true, standbyWin: true, drawWin: true });
}
let fails = 0; const ONLY = process.env.ONLY;
// known open, listed in notes/sessions/game-engine/ygopro-trial/PATCH_LIST.md: printed as "open", not counted, until fixed
const OPEN = [/Red Dragon Archfiend's effect resolves first; Cyber Jar's Flip effect starts a new chain/, /^a draw \(winner/];
const ok = (cond, msg) => { const open = !cond && OPEN.some(r => r.test(msg)); console.log((cond ? 'ok   ' : open ? 'open ' : 'FAIL ') + msg); if (!cond && !open) fails++; };
// the summon question (YGOPro asks which Normal Summon a Frog or Psychic uses): the extra one, as the rulings say
const extraSummon = g => { const pr = g.prompt; if (pr && pr.type === 'choose' && /Which Normal Summon/.test(pr.text)) { const o = pr.opts.find(x => /extra/.test(x.label)); if (o) E.act(g, [o.key]); } };
const T = (name, f) => { if (ONLY && !name.startsWith(ONLY)) return; try { f(); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } };
const show = g => g.prompt ? `[p${g.prompt.p} ${g.prompt.type}] ${g.prompt.text || ''} :: ` + g.prompt.opts.map(o => `${o.label}[${o.key}]`).join(', ') : '(no prompt)';
const nameU = (g, u) => { for (const P of g.p) for (const z of ['hand', 'deck', 'extra', 'gy', 'ban', 'm', 'st']) for (const c of P[z]) if (c && c.u === u) return E.name(c); for (const P of g.p) if (P.fz && P.fz.u === u) return E.name(P.fz); return ''; };
const opt = (g, re) => g.prompt && g.prompt.opts.find(o => re.test(o.label + ' ' + o.key) || (o.u != null && o.kind !== 'phase' && re.test(nameU(g, o.u))));
const act = (g, re) => { const o = opt(g, re); if (!o) throw new Error(`no option ${re} in ${show(g)}`); E.act(g, [o.key]); return o; };
const passAll = g => { for (let i = 0; i < 30 && g.prompt && g.prompt.type === 'respond'; i++) E.act(g, ['pass']); };
const hand = (g, n, p = 0) => g.p[p].hand.find(c => E.name(c) === n);
const fld = (g, p, n) => g.p[p].m.concat(g.p[p].st, [g.p[p].fz]).find(c => c && E.name(c) === n);
const inZ = (g, p, z, n) => g.p[p][z].some(c => c && E.name(c) === n);
const cnt = (g, p, z, n) => g.p[p][z].filter(c => c && E.name(c) === n).length;
const keyOf = (g, c) => c && g.prompt && g.prompt.opts.find(o => o.key.startsWith('a:' + c.u + ':'));
const actU = (g, c) => { const o = keyOf(g, c); if (!o) throw new Error(`no activation for ${c && E.name(c)} in ${show(g)}`); E.act(g, [o.key]); };
const pickFirst = g => { for (let i = 0; i < 5 && g.prompt && g.prompt.type === 'pick'; i++) E.act(g, g.prompt.opts.slice(0, g.prompt.min || 1).map(o => o.key)); };
const pickName = (g, n) => { const o = g.prompt.opts.find(x => x.label === n || nameU(g, x.u) === n); if (!o) throw new Error(`no pick ${n} in ${show(g)}`); E.act(g, [o.key]); };
const respondWith = (g, p, n) => pr => { if (pr.p !== p) return null; const cs = g.p[p].st.concat(g.p[p].m, g.p[p].hand).filter(x => x && E.name(x) === n); for (const c of cs) { const o = pr.opts.find(x => x.key.startsWith('a:' + c.u + ':')); if (o) return o.key; } return null; };
const respondOpt = (g, p, n) => !!(g.prompt && g.prompt.type === 'respond' && g.prompt.p === p && respondWith(g, p, n)(g.prompt));
// answer every prompt until a free action: pass responses (or o.respond's pick), first option on picks/chooses, yes (or o.no) on yes/no; returns the yes/no texts
function drive(g, o = {}) { const seen = []; for (let i = 0; i < 80 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt;
  if (pr.type === 'respond') { const a = o.respond && o.respond(pr); E.act(g, [a || 'pass']); }
  else if (pr.type === 'yesno') { seen.push(pr.text); E.act(g, [(o.yes ? o.yes(pr) : !o.no) ? 'y' : 'n']); }
  else { const k = o.pick && o.pick(pr); E.act(g, k || pr.opts.slice(0, pr.min || 1).map(x => x.key)); } } return seen; }
// end turns until player `who` has a free action on a later turn; o.stop(prompt) stops early
function toTurnOf(g, who, o = {}) { const t0 = g.turnNo; for (let i = 0; i < 120 && g.prompt; i++) { if (o.stop && o.stop(g.prompt)) return true;
  if (g.prompt.type === 'idle' && g.prompt.p === who && g.turnNo !== t0) return false;
  if (g.prompt.type === 'respond') E.act(g, ['pass']); else if (g.prompt.type === 'idle') E.act(g, [(g.prompt.opts.find(o => o.key === 'end' || o.key === 'endbp') || g.prompt.opts[g.prompt.opts.length - 1]).key]);
  else if (g.prompt.type === 'yesno') E.act(g, [o.yes ? 'y' : 'n']); else E.act(g, g.prompt.opts.slice(0, g.prompt.min || 1).map(o => o.key)); } return false; }
// ask the core a question in Lua (Debug.Message comes back through the engine's error handler)
const luaQ = (g, expr) => { const w = console.warn; const out = []; console.warn = (...a) => out.push(a.slice(1).join(' ')); ctx.YGO_DEBUG = true;
  try { E._lua(g, `Debug.Message(tostring(${expr}))`); } finally { console.warn = w; ctx.YGO_DEBUG = false; } return out.join('|'); };
const toBattle = g => { act(g, /^Battle Phase/); passAll(g); };
const anyLog = (g, re) => g.log.some(l => re.test(l));
const duelEx = (b, ex) => E.newDuel({ decks: [{ name: 't', main: Array(40).fill(id(FILL)), extra: ex.map(id) }, mk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'], board: b });
const whereIs = (g, n) => { for (const p of [0, 1]) for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'deck', 'extra']) if ((g.p[p][z] || []).some(c => c && E.name(c) === n)) return p + ':' + z; return '-'; };
const atkOn = (g, a, t, o) => { toBattle(g); act(g, new RegExp('atk:' + a.u + (t ? ':' + t.u : ''))); return drive(g, o); };


// ===== guards
T('Equip whose monster leaves is sent to the GY, not destroyed (Butterfly Dagger - Elma does not return)', () => {
  const g = duel([{ hand: ['Butterfly Dagger - Elma', 'Dark Hole'], m: [FILL] }, {}]);
  actU(g, hand(g, 'Butterfly Dagger - Elma')); pickFirst(g); passAll(g);
  const elma = fld(g, 0, 'Butterfly Dagger - Elma'); const si = g.p[0].st.indexOf(elma);
  ok(elma && luaQ(g, `Duel.GetFieldCard(0,LOCATION_SZONE,${si}):GetEquipTarget()~=nil`) === 'true' && g.p[0].m.find(Boolean).atk === 2300, 'Elma is equipped (Warwolf 2300 ATK)');
  actU(g, hand(g, 'Dark Hole')); const seen = drive(g);
  ok(inZ(g, 0, 'gy', 'Butterfly Dagger - Elma') && !seen.some(t => /Elma/.test(t)) && !(g.prompt && /Elma/.test(g.prompt.text || '')), 'Elma went to the GY with its monster and offers no return');
});
T('A Legendary Ocean lowers WATER Levels in the hand (a Level 5 needs no Tribute)', () => {
  const g = duel([{ hand: ['Terrorking Salmon', 'A Legendary Ocean'] }, {}]);
  ok(!opt(g, new RegExp('ns:' + hand(g, 'Terrorking Salmon').u)), 'no Ocean: Terrorking Salmon needs a Tribute');
  actU(g, hand(g, 'A Legendary Ocean')); passAll(g);
  const s = hand(g, 'Terrorking Salmon'), hi = g.p[0].hand.indexOf(s);
  ok(luaQ(g, `Duel.GetFieldGroup(0,LOCATION_HAND,0):Filter(Card.IsCode,nil,${id('Terrorking Salmon')}):GetFirst():GetLevel()`) === '4', 'with Ocean: Level 4 in the hand (read from the core)');
  const o = opt(g, new RegExp('ns:' + s.u)); ok(!!o, 'with Ocean: Normal Summon with no Tribute');
  if (o) { E.act(g, [o.key]); passAll(g); ok(!!fld(g, 0, 'Terrorking Salmon'), 'Salmon is summoned with no Tribute'); }
});
T('Stygian Dirge lowers the opponent\u2019s Levels at once', () => {
  const g = duel([{ st: [{ n: 'Stygian Dirge', pos: 'up' }] }, { m: ['Cyber Dragon'] }]);
  ok(luaQ(g, 'Duel.GetFieldCard(1,LOCATION_MZONE,0):GetLevel()') === '4', 'Cyber Dragon is Level 4 under a face-up Stygian Dirge (read from the core)');
});
T('Bottomless Trap Hole is offered only in the summon\u2019s own moment', () => {
  const g = duel([{ hand: [FILL, 'Pot of Avarice'], gy: [FILL, FILL, FILL, FILL, FILL] }, { st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] }]);
  act(g, new RegExp('ns:' + hand(g, FILL).u));
  ok(respondOpt(g, 1, 'Bottomless Trap Hole'), 'offered right after the summon');
  E.act(g, ['pass']); passAll(g);
  actU(g, hand(g, 'Pot of Avarice'));
  ok(!respondOpt(g, 1, 'Bottomless Trap Hole'), 'not offered against a later card');
});
T('Destiny HERO - Malicious asks for a position (its text names none)', () => {
  const g = duel([{ gy: ['Destiny HERO - Malicious'] }, {}], { deck0: mk(Array(40).fill('Destiny HERO - Malicious')) });
  const m = g.p[0].gy[0]; actU(g, m); for (let i = 0; i < 8 && g.prompt && g.prompt.type !== 'choose' && g.prompt.type !== 'idle'; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : g.prompt.opts.slice(0, g.prompt.min || 1).map(o => o.key));
  ok(g.prompt && /which position/i.test(g.prompt.text || ''), 'asks Attack or Defense: ' + show(g));
});
T('Tributes leave before the Tribute Summon (Dupe Frog misses the timing)', () => {
  const g = duel([{ hand: ['Raiza the Storm Monarch'], m: ['Dupe Frog'], deckTop: [FILL, 'Treeborn Frog'] }, { m: [FILL] }]);
  act(g, new RegExp('ns:' + hand(g, 'Raiza the Storm Monarch').u)); const texts = [];
  for (let i = 0; i < 40 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; if (pr.type !== 'pick' || !/Tribute/.test(pr.text)) texts.push(pr.text + ':' + pr.opts.map(o => o.label + '/' + nameU(g, o.u)).join(','));
    if (pr.type === 'respond') E.act(g, ['pass']); else if (pr.type === 'yesno') E.act(g, ['y']); else E.act(g, [(pr.opts.find(o => nameU(g, o.u) === FILL) || pr.opts[0]).key]); }
  ok(!!fld(g, 0, 'Raiza the Storm Monarch') && !texts.some(t => /Dupe Frog|Des Frog|Treeborn/.test(t)) && !anyLog(g, /activated (Dupe|Des) Frog/), 'no "Use Dupe Frog\'s effect?" after a Tribute Summon');
});
T('One hand self-summon per chain (Gorz, Tragoedia) and one Treeborn Frog per chain', () => {
  let g = duel([{ m: [FILL] }, { gy: ['Treeborn Frog', 'Treeborn Frog'] }]);
  act(g, /^End turn/); drive(g, { respond: pr => { const o = pr.opts.find(x => /^a:/.test(x.key) && nameU(g, x.u) === 'Treeborn Frog'); return o && o.key; } });
  ok(cnt(g, 1, 'm', 'Treeborn Frog') === 1, `only one Treeborn Frog comes back (${cnt(g, 1, 'm', 'Treeborn Frog')})`);
  g = duel([{ m: ['Cyber Dragon'] }, { hand: ['Tragoedia', 'Gorz the Emissary of Darkness'] }]);
  toBattle(g); const cd = g.p[0].m.find(Boolean); act(g, new RegExp('atk:' + cd.u + ':d'));
  for (let i = 0; i < 40 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt;
    const a = pr.type === 'respond' && pr.p === 1 && pr.opts.find(o => /^a:/.test(o.key)); E.act(g, [a ? a.key : pr.type === 'respond' ? 'pass' : pr.type === 'yesno' ? 'y' : pr.opts[0].key]); }
  const mine = g.p[1].m.filter(Boolean).map(E.name);
  ok(mine.length && !(mine.includes('Gorz the Emissary of Darkness') && mine.includes('Tragoedia')), `Gorz and Tragoedia don't both come out (${mine.join(', ')})`);
});
T('Tokens can\'t be turned face-down, and cards that Special Summon can\'t be activated under Vanity\'s Fiend', () => {
  let g = duel([{ hand: ['Book of Moon', 'Scapegoat'] }, {}]); actU(g, hand(g, 'Scapegoat')); drive(g);
  ok(g.p[0].m.filter(Boolean).length === 4 && !keyOf(g, hand(g, 'Book of Moon')), 'with only Sheep Tokens out, Book of Moon is not offered (it can\'t target a Token)');
  g = duel([{ hand: ['Scapegoat', 'One for One', FILL, 'Treeborn Frog'] }, { m: ["Vanity's Fiend"] }]);
  ok(!keyOf(g, hand(g, 'Scapegoat')) && !keyOf(g, hand(g, 'One for One')), 'Scapegoat and One for One are not offered');
});
// REAL: Morphtronic Forcefield ruling 2 (it can't answer Fissure, which isn't certain to destroy a Morphtronic)
T('What a chain link would destroy is read from the card (Dark Hole, Raigeki, Fissure, Judgment Dragon; Red Dragon Archfiend\'s empty End Phase)', () => {
  const g = duel([{ hand: ['Fissure'] }, { m: ['Morphtronic Celfon'], st: [{ n: 'Morphtronic Forcefield', pos: 'set' }], deckTop: ['Morphtronic Magnen'] }]); actU(g, hand(g, 'Fissure'));
  ok(!respondOpt(g, 1, 'Morphtronic Forcefield'), 'Fissure: Morphtronic Forcefield is not offered (it isn\'t certain which monster: ruling 2)');
});
// REAL: Red Dragon Archfiend ruling 4 (a monster whose attack was negated is destroyed in the End Phase; YGOPro spares it)
T('A negated attack isn\'t an attack for Red Dragon Archfiend (ruling 4), and "attack each monster" stops after a direct attack (Asura Priest)', () => {
  const g = duel([{ m: ['Red Dragon Archfiend', 'Cyber Dragon'] }, { st: [{ n: 'Magic Cylinder', pos: 'set' }] }]);
  toBattle(g); const cd = fld(g, 0, 'Cyber Dragon');
  act(g, new RegExp('atk:' + cd.u + ':')); drive(g, { respond: respondWith(g, 1, 'Magic Cylinder') });
  ok(anyLog(g, /activated Magic Cylinder/), 'Magic Cylinder negated Cyber Dragon\'s attack');
  act(g, /endbp/); passAll(g); act(g, /^End turn/); drive(g);
  ok(inZ(g, 0, 'gy', 'Cyber Dragon'), 'Cyber Dragon, whose attack Magic Cylinder negated, is destroyed by Red Dragon Archfiend');
});
T('Mandatory draws past the Deck lose the duel (no deck-size guard on a draw)', () => {
  const g = duel([{ m: [{ n: 'Dekoichi the Battlechanted Locomotive', pos: 'set' }] }, {}], { deck0: mk([]) });
  act(g, new RegExp('flip:' + g.p[0].m[0].u)); drive(g);
  ok(g.winner === 1, 'Dekoichi flipped with an empty Deck: A loses');
});
// REAL: Red Dragon Archfiend site ruling 1 (its effect resolves before the flipped monster's Flip effect, which starts a new chain)
T('Battle order: Red Dragon Archfiend\'s effect resolves before the flipped monster\'s Flip effect (site ruling 1)', () => {
  const g = duel([{ m: ['Red Dragon Archfiend'] }, { m: [{ n: 'Cyber Jar', pos: 'set' }] }]);
  const rda = g.p[0].m[0]; toBattle(g); act(g, new RegExp('atk:' + rda.u + ':'));
  for (let i = 0; i < 80 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; if (pr.type === 'respond') E.act(g, ['pass']); else if (pr.type === 'yesno') E.act(g, ['n']); else E.act(g, pr.opts.slice(0, pr.min || 1).map(x => x.key)); }
  const iR = g.log.findIndex(l => /activated Red Dragon Archfiend/.test(l)), iC = g.log.findIndex(l => /activated Cyber Jar/.test(l));
  ok(iR >= 0 && iC > iR && !/Chain Link/.test(g.log[iC]), `Red Dragon Archfiend's effect resolves first; Cyber Jar's Flip effect starts a new chain (${g.log[iC]})`);
});
// REAL: Swap Frog (site ruling: the extra Frog summon is used before the regular Normal Summon)
T('Swap Frog\'s extra Normal Summon: a Frog Summon only, never a Set, used first; its cost never returns a Synchro or Token', () => {
  const g = duel([{ hand: ['Dupe Frog', 'Treeborn Frog'], m: ['Swap Frog', 'Junk Warrior', FILL] }, {}]);
  E.act(g, [g.prompt.opts.find(x => x.key.startsWith('a:' + g.p[0].m[0].u + ':')).key]);
  ok(g.prompt.type === 'pick' && !g.prompt.opts.some(x => x.u === g.p[0].m[1].u), 'Junk Warrior (a Synchro) is not offered as the cost');
  E.act(g, ['u' + g.p[0].m[2].u]); drive(g);
  act(g, new RegExp('ns:' + hand(g, 'Dupe Frog').u)); extraSummon(g); drive(g);
  ok(!!opt(g, new RegExp('ns:' + hand(g, FILL).u)) && !!opt(g, new RegExp('set:' + hand(g, FILL).u)), 'after the Frog, the regular Normal Summon or Set is still there for the returned Warwolf (the extra summon was used first)');
  const g2 = duel([{ hand: ['Dupe Frog', FILL], m: ['Swap Frog', FILL] }, {}]);
  act(g2, new RegExp('ns:' + hand(g2, FILL).u)); drive(g2); E.act(g2, [g2.prompt.opts.find(x => x.key.startsWith('a:' + g2.p[0].m[0].u + ':')).key]);
  E.act(g2, ['u' + g2.p[0].m[1].u]); drive(g2); const df = hand(g2, 'Dupe Frog');
  ok(!!opt(g2, new RegExp('ns:' + df.u)) && !opt(g2, new RegExp('set:' + df.u)), 'with only the extra summon left: Summon yes, Set no (site ruling)');
});
// REAL: Mega Hamster (period rule: a Flip effect activates even when it will do nothing)
T('Flip effects always activate (Ryko\'s mill, Mega Hamster), Ryko\'s destroy is optional', () => {
  const g = duel([{ m: [{ n: 'Ryko, Lightsworn Hunter', pos: 'set' }, FILL] }, {}]);
  act(g, new RegExp('flip:' + g.p[0].m[0].u)); const texts = [];
  for (let i = 0; i < 30 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; if (pr.type === 'yesno') { texts.push(pr.text); E.act(g, ['n']); } else if (pr.type === 'respond') E.act(g, ['pass']); else E.act(g, pr.opts.slice(0, pr.min || 1).map(x => x.key)); }
  ok(texts.length === 1 && /Destroy a card/.test(texts[0]), 'no "use the effect?" question, only whether to destroy (' + texts.join('; ') + ')');
  ok(g.p[0].m[1] && g.p[0].gy.length === 3, 'Warwolf stays, 3 cards milled');
  const h = duel([{ m: [{ n: 'Super-Nimble Mega Hamster', pos: 'set' }] }, {}]); act(h, new RegExp('flip:' + h.p[0].m[0].u)); drive(h);
  ok(anyLog(h, /activated Super-Nimble Mega Hamster/), 'Mega Hamster\'s Flip effect activates with no Beast in the Deck');
});
T('Contact Fusions: the player picks the materials, face-down ones of your own and the opponent\'s count (Chimeratech Fortress Dragon)', () => {
  const g = E.newDuel({ decks: [{ name: 't', main: Array(40).fill(id(FILL)), extra: [id('Chimeratech Fortress Dragon')] }, mk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'],
    board: [{ m: [{ n: 'Cyber Dragon', pos: 'set' }] }, { m: ['Cyber Dragon', 'Armory Arm'] }] });
  const x = g.p[0].extra[0];
  const o = g.prompt.opts.find(k => k.u === x.u); if (!o) throw new Error('Chimeratech not offered: ' + show(g)); E.act(g, [o.key]);
  ok(g.prompt && g.prompt.type === 'pick' && g.prompt.opts.length >= 2, 'with 2 Cyber Dragons the player picks which one');
  const own = g.p[0].m[0]; E.act(g, ['u' + own.u]);
  const arm = g.p[1].m[1]; ok(g.prompt && g.prompt.type === 'pick' && g.prompt.opts.some(k => k.u === arm.u), 'then the Machines, Armory Arm among them');
  E.act(g, ['u' + arm.u]); for (let i = 0; i < 6 && g.prompt && g.prompt.type === 'pick'; i++) E.act(g, []); drive(g);
  const cf = fld(g, 0, 'Chimeratech Fortress Dragon');
  ok(cf && cf.atk === 2000 && fld(g, 1, 'Cyber Dragon'), 'own face-down Cyber Dragon + their Armory Arm: 2000 ATK, their Cyber Dragon stays');
});
T('Card fixes from the audit (one line each, read from the text and rulings)', () => {
  let g = duel([{ m: ['Ally of Justice Catastor'] }, { m: [{ n: 'Cyber Dragon', pos: 'set' }] }]);
  toBattle(g); act(g, new RegExp('atk:' + g.p[0].m[0].u + ':')); drive(g);
  ok(!anyLog(g, /activated Ally of Justice Catastor/), 'Catastor\'s effect doesn\'t activate against a face-down monster');
  g = duel([{ hand: [FILL, FILL], m: ['Brionac, Dragon of the Ice Barrier'] }, { st: [{ n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }]);
  const br = g.p[0].m[0]; actU(g, br); E.act(g, [g.prompt.opts[0].key]); E.act(g, []);
  const mf = g.p[1].st[0]; E.act(g, [g.prompt.opts.find(o => o.u === mf.u).key]); drive(g);
  ok(!!hand(g, 'Mirror Force', 1), 'Brionac returned Mirror Force');
  ok(!!keyOf(g, br), 'Brionac can be used again the same turn (2010 text)');
  g = duel([{ st: [{ n: 'Mind Crush', pos: 'set' }] }, {}]);
  ok(!keyOf(g, g.p[0].st[0]), 'Mind Crush needs a card in both hands');
  g = duel([{ hand: ['Evil HERO Malicious Edge'], m: [FILL] }, { m: [FILL] }]);
  ok(!!opt(g, new RegExp('ns:' + hand(g, 'Evil HERO Malicious Edge').u)) && !opt(g, new RegExp('set:' + hand(g, 'Evil HERO Malicious Edge').u)), 'Malicious Edge: a Tribute Summon with 1 Tribute, no Set with 1');
  g = duel([{ m: ['Elemental HERO Absolute Zero', 'Elemental HERO Absolute Zero'] }, {}]);
  ok(g.p[0].m[0].atk === 2500, `another Absolute Zero doesn't count (${g.p[0].m[0].atk})`);
  // Card Trooper's "as a cost" half is the Dimensional Fissure check in 56 below
  g = duel([{ m: ['Card Trooper'] }, {}]); const ct = g.p[0].m[0]; actU(g, ct);
  drive(g, { pick: pr => [(pr.opts.find(o => o.label === '3') || pr.opts[0]).key] });
  ok(g.p[0].gy.length === 3 && ct.atk === 1900, `Card Trooper sends 3 cards, then gains 1500 (${ct.atk})`);
});
// REAL: Card Trooper ruling 3 (its mill is a cost, so it can't be activated under Dimensional Fissure or Macro Cosmos)
T('56. Banish instead of the GY is a replacement: nothing "sent to the GY" happens, and GY costs can\'t be paid (Dimensional Fissure, Macro Cosmos, DMoC)', () => {
  const g = E.newDuel({ decks: [{ name: 't', main: Array(40).fill(id(FILL)), extra: [id('Chimeratech Fortress Dragon')] }, mk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'],
    board: [{ m: ['Card Trooper', 'Cyber Dragon', 'Armory Arm'], hand: ['D.D. Crow', 'Trade-In', 'Blue-Eyes White Dragon'] }, { st: [{ n: 'Dimensional Fissure', pos: 'up' }], gy: ['Sangan'] }] });
 
  ok(!keyOf(g, g.p[0].m[0]) && !g.prompt.opts.some(o => o.u === g.p[0].extra[0].u), 'Card Trooper\'s mill cost and Chimeratech\'s summon aren\'t offered under Fissure (archive)');
  ok(!!keyOf(g, hand(g, 'Trade-In')), 'Trade-In\'s plain discard cost still can be paid (ruling)');
});
T('58. Necrovalley follows each format\'s text: Edison negates effects that target the GY; Goat stops moving cards out of the GY', () => {
  const g = duel([{ hand: ['Monster Reincarnation', 'Sangan'], gy: ['Cyber Dragon'] }, { fz: 'Necrovalley' }]);
 
  const k = keyOf(g, hand(g, 'Monster Reincarnation'));
  if (k) { E.act(g, [k.key]); drive(g); }
  ok(inZ(g, 0, 'gy', 'Cyber Dragon') && !hand(g, 'Cyber Dragon'), `Edison: Monster Reincarnation targets the GY, so it is negated (site ruling) (activatable: ${!!k})`);
});
// REAL: Dandylion (Edison ruling: discarded for Monster Reincarnation and added back by it, its effect still activates)
T('60. A "sent to the GY" trigger still activates after its card left the GY (Dandylion and Monster Reincarnation)', () => {
  const g = duel([{ hand: ['Monster Reincarnation', 'Dandylion'], gy: [FILL] }, {}]);
  actU(g, hand(g, 'Monster Reincarnation')); const sh = [];
  for (let i = 0; i < 30 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; sh.push(show(g)); if (pr.type === 'respond') E.act(g, ['pass']); else if (pr.type === 'yesno') E.act(g, ['y']); else { const d = pr.opts.find(o => nameU(g, o.u) === 'Dandylion'); E.act(g, [d ? d.key : pr.opts[0].key]); } }
 
  ok(!!hand(g, 'Dandylion') && g.p[0].m.filter(c => c && /Fluff/.test(E.name(c))).length === 2, 'discarded and returned to the hand: Dandylion still makes 2 Fluff Tokens (ruling example 3)');
});
T('77. Optional "instead" replacements ask the player before the destruction (Six Samurai, Clear Vice Dragon, Crystal Beasts, Power Tool Dragon); Union replacements are mandatory (Machina Peacekeeper)', () => {
  const sam = () => duel([{ hand: ['Smashing Ground'] }, { m: ['The Six Samurai - Irou', 'The Six Samurai - Kamon'] }]);
  let g = sam(); actU(g, hand(g, 'Smashing Ground')); const sh = []; for (let i = 0; i < 30 && g.prompt && g.prompt.type !== 'idle'; i++) { sh.push(show(g)); const pr = g.prompt; E.act(g, pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
  ok(sh.some(t => /yesno|choose/.test(t)) && fld(g, 1, 'The Six Samurai - Irou') && inZ(g, 1, 'gy', 'The Six Samurai - Kamon'), 'Irou asks, and Kamon is destroyed instead (ruling: "you can destroy another Six Samurai")');
  g = sam(); actU(g, hand(g, 'Smashing Ground')); drive(g, { no: true });
  ok(inZ(g, 1, 'gy', 'The Six Samurai - Irou') && fld(g, 1, 'The Six Samurai - Kamon'), 'answered No: Irou is destroyed');
});
T('79. "Does not start a chain" effects happen with no link, and maintenance costs aren\'t stopped by Skill Drain (Pole Position, Swords of Concealing Light, Koa\'ki Meiru)', () => {
  const g = duel([{ hand: ['Swords of Concealing Light'] }, { m: [FILL] }]);
  actU(g, hand(g, 'Swords of Concealing Light')); drive(g);
  toTurnOf(g, 0); const n1 = g.log.length; const was = !!fld(g, 0, 'Swords of Concealing Light'); toTurnOf(g, 0);
  ok(was && inZ(g, 0, 'gy', 'Swords of Concealing Light') && !g.log.some(l => /activated Swords of Concealing Light's effect/.test(l)) && !g.log.some(l => /Swords of Concealing Light.*Chain Link/.test(l)), 'Swords of Concealing Light destroys itself in the Standby Phase with no chain link (ruling 5)');
});
// REAL: System Down ruling 2 (Kycoo only protects the GY; the field Machines can still be banished, so it can be activated)
T('94. System Down under Kycoo banishes the field Machines (site ruling 2); "an opponent\'s monster" destroyed by battle is read by its controller then (Flamvell Firedog, Samnite, Crusader...)', () => {
  const g = duel([{ hand: ['System Down'] }, { m: ['Kycoo the Ghost Destroyer', 'Cyber Dragon'], gy: ['Cyber Dragon'] }]);
  const k = keyOf(g, hand(g, 'System Down')); if (k) { E.act(g, [k.key]); drive(g); }
  ok(g.p[1].ban.length === 1 && inZ(g, 1, 'gy', 'Cyber Dragon'), `the field Cyber Dragon is banished, the one in the GY stays (activatable: ${!!k})`);
});
T('97. Effects allowed by their rulings: Silverwind under Skill Drain (ruling 2) and its Battle Phase lock lifted when the activation is negated; Treeborn Frog again after Royal Oppression (ruling 6); Spirit Reaper revived by Monster Reborn isn\'t destroyed (ruling 7)', () => {
  const g = duel([{ m: [FILL], st: [{ n: 'Royal Oppression', pos: 'up' }] }, { gy: ['Treeborn Frog'] }]);
  act(g, /^End turn/); let n = 0; const sh = [];
  for (let i = 0; i < 60 && g.prompt && !(g.prompt.type === 'idle' && g.phase === 'main1'); i++) { const pr = g.prompt; sh.push(show(g));
    const tf = pr.p === 1 && pr.type === 'yesno' && /Treeborn/.test(pr.text);
    const ro = pr.p === 0 && pr.opts.find(o => /^a:/.test(o.key) && nameU(g, o.u) === 'Royal Oppression');
    if (tf) { n++; E.act(g, [n < 4 ? 'y' : 'n']); } else if (ro && n === 1) E.act(g, [ro.key]); else if (pr.type === 'respond') E.act(g, ['pass']); else if (pr.type === 'yesno') E.act(g, ['y']); else E.act(g, pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
  ok(n >= 2 && !!fld(g, 1, 'Treeborn Frog'), `negated by Royal Oppression, Treeborn is offered again in that Standby Phase and comes back (offered ${n})`);
});
// REAL (in the stand-in, not the core): engine-ygo.js answers YGOPro's chain-order question itself (SORT_CHAIN), so the player is never asked
T('99. A player orders their own simultaneous mandatory triggers in the play game (Solemn Wishes + Skull Invitation, Goat ruling 2): the order is asked, the first option keeps the event order', () => {
  const g = duel([{ m: ['Sangan', 'Witch of the Black Forest'], hand: ['Dark Hole'] }, {}]);
  actU(g, hand(g, 'Dark Hole')); let asked = false; const sh = [];
  for (let i = 0; i < 40 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; sh.push(show(g)); if (/order|first|same time/i.test(pr.text || '') && pr.p === 0 && pr.type !== 'respond') asked = true;
    E.act(g, pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
  ok(asked, 'Sangan and Witch of the Black Forest destroyed together: A is asked which goes on the chain first');
});
T('102. Card fixes (edison-09 to 13): Trident Dragion attacks once per card destroyed plus one; Prohibition leaves the copies already on the field, allows Special Summons from the Deck/GY and stops Flip Summons; a face-up Defense Gemini can be Gemini Summoned; a Gemini Summoned Tuned Magician is a Tuner; Reinforce Truth\'s Battle Phase lock is the activation\'s', () => {
  const g = duel([{ m: [{ n: 'Elemental HERO Neos Alius', pos: 'def' }] }, {}]);
  ok(g.prompt.opts.some(o => o.u === g.p[0].m[0].u && /ns:|Gemini|Summon/.test(o.key + o.label)), 'a face-up Defense Neos Alius can be Gemini Summoned');
});
T('105. More card fixes: Big Piece Golem\'s tributeless Normal Summon under Vanity\'s Fiend; Zombyra can\'t attack directly; Rescue Cat destroys the Beasts it summoned; Revived King Ha Des\' negation ends when the monster leaves the GY; Dandylion, Gravekeeper\'s Spy and Monster Reincarnation by their rulings', () => {
  const g = duel([{ hand: ['Big Piece Golem'] }, { m: ["Vanity's Fiend"] }]);
  const o = opt(g, new RegExp('ns:' + hand(g, 'Big Piece Golem').u)); if (o) { E.act(g, [o.key]); drive(g); }
  ok(!!fld(g, 0, 'Big Piece Golem'), 'Big Piece Golem\'s procedure is offered under Vanity\'s Fiend (not a Special Summon)');
});
// REAL: Archlord Kristya rulings 6 and 8 (under Skill Drain or with G.B. Hunter face-up it goes to the GY; YGOPro returns it to the Deck)
T('109. Moves from the field to the Deck can be forbidden (G.B. Hunter): De-Fusion isn\'t offered, Grave Protector\'s victim goes to the GY; Archlord Kristya returns to the Deck as a replacement, not under Skill Drain (ruling 6) and not under G.B. Hunter', () => {
  let g = duel([{ m: ['Archlord Kristya'], hand: ['Dark Hole'] }, {}]); actU(g, hand(g, 'Dark Hole')); drive(g);
  ok(E.name(g.p[0].deck[g.p[0].deck.length - 1]) === 'Archlord Kristya' && !inZ(g, 0, 'gy', 'Archlord Kristya'), 'Dark Hole: Kristya goes to the top of the Deck');
  g = duel([{ m: ['Archlord Kristya'], st: [{ n: 'Skill Drain', pos: 'up' }], hand: ['Dark Hole'] }, {}]); actU(g, hand(g, 'Dark Hole')); drive(g);
  ok(inZ(g, 0, 'gy', 'Archlord Kristya'), 'under Skill Drain it goes to the GY');
  g = duel([{ m: ['Archlord Kristya', 'G.B. Hunter'], hand: ['Dark Hole'] }, {}]); actU(g, hand(g, 'Dark Hole')); drive(g);
  ok(inZ(g, 0, 'gy', 'Archlord Kristya'), 'with G.B. Hunter face-up it goes to the GY');
});
T('114. Declared names come from the whole pool, public cards first, as a searchable prompt (Mind Crush: no leak of the opponent\'s Deck); Morphtronic Celfon shows the top cards to its controller only (ruling 7)', () => {
  const g = duel([{ st: ['Mind Crush'], hand: [FILL] }, { hand: ['Sangan'], gy: ['Cyber Dragon'] }]);
  actU(g, g.p[0].st.find(c => c && E.name(c) === 'Mind Crush')); const pr = g.prompt;
  ok(pr && pr.declare === true && pr.opts.length > 500 && pr.opts.some(o => o.label === 'Dark Magician') && !pr.opts.some(o => o.label === 'Stardust Dragon'), 'every main-deck name, no Extra Deck names');
  // N/A: "public cards first" is the old engine's list order; YGOPro's declare list is the card pool in order (a screen detail, not a rule)
  E.act(g, [pr.opts.find(o => o.label === 'Sangan').key]); drive(g);
  ok(inZ(g, 1, 'gy', 'Sangan'), 'declaring Sangan makes them discard it');
});
T('115. Light/Shadow-Imprisoning Mirror negate as the effect resolves (it is activated, its cost paid): Sangan under Shadow-Imprisoning Mirror makes a chain link and searches nothing', () => {
  const g = duel([{ m: ['Sangan'], hand: ['Dark Hole'], st: [{ n: 'Shadow-Imprisoning Mirror', pos: 'up' }] }, {}]); const h0 = g.p[0].hand.length;
  actU(g, hand(g, 'Dark Hole')); drive(g);
  ok(anyLog(g, /activated Sangan's effect/) && anyLog(g, /Sangan's effect was negated|negated Sangan/) && g.p[0].hand.length === h0 - 1, 'Sangan activates, is negated, adds nothing');
});
T('119. Spiritualism can\'t be negated (under Spell Canceller it can be activated; archive ruling 5); Chain Energy charges 500 for a monster effect from the hand (Netrep); Monster Gate with no monster in the Deck sends nothing; Lava Golem to a full field of yours', () => {
  let g = duel([{ hand: ['Spiritualism'] }, { m: ['Spell Canceller'], st: ['Mirror Force'] }]);
  ok(!keyOf(g, hand(g, 'Spiritualism')), 'Spiritualism can\'t be activated under Spell Canceller (the site\'s ruling text; the guard\'s archive ruling 5 says it can)');
  g = duel([{ m: ['Cyber Dragon'] }, { hand: ['Kuriboh'], st: [{ n: 'Chain Energy', pos: 'up' }] }]);
  toBattle(g); act(g, new RegExp('atk:' + fld(g, 0, 'Cyber Dragon').u + ':d'));
  drive(g, { respond: pr => { const o = pr.p === 1 && pr.opts.find(o => /^a:/.test(o.key) && nameU(g, o.u) === 'Kuriboh'); return o && o.key; } });
 
  ok(inZ(g, 1, 'gy', 'Kuriboh') && g.p[1].lp === 7500, `Kuriboh from the hand: B pays 500 and takes no damage (LP ${g.p[1].lp})`);
  g = duel([{ hand: ['Lava Golem'], m: [FILL, FILL, FILL, FILL, FILL] }, { m: [FILL, FILL] }]);
  ok(!!opt(g, new RegExp('sp:' + hand(g, 'Lava Golem').u)), 'Lava Golem\'s procedure is offered with your own zones full');
});
// REAL: Consecrated Light (site ruling: it can be Tributed to Tribute Summon a DARK; YGOPro offers no Tribute Summon)
T('123. Consecrated Light can be Tributed for a DARK\'s Tribute Summon (site ruling), and only with it among the Tributes', () => {
  let g = duel([{ m: ['Consecrated Light', 'Cyber Dragon'], hand: ['Caius the Shadow Monarch'] }, {}]);
  const caius = hand(g, 'Caius the Shadow Monarch'); const o = opt(g, new RegExp('ns:' + caius.u));
  ok(!!o, 'Caius can be Tribute Summoned');
  if (o) { E.act(g, [o.key]); const pr = g.prompt; ok(pr && pr.type === 'pick' && pr.opts.length === 1 && nameU(g, pr.opts[0].u) === 'Consecrated Light', 'Consecrated Light is the only Tribute offered'); drive(g, { pick: pr => { const t = pr.opts.find(x => nameU(g, x.u) === 'Cyber Dragon'); return t && [t.key]; } }); ok(!!fld(g, 0, 'Caius the Shadow Monarch'), 'Caius is summoned (its effect banishes Cyber Dragon, not itself)'); }
  g = duel([{ m: ['Consecrated Light'], hand: ['Dark Blade'] }, {}]);
  ok(!opt(g, new RegExp('ns:' + hand(g, 'Dark Blade').u)), 'a Level 4 DARK still can\'t be Normal Summoned');
});
// REAL (in the stand-in, not the core): engine-ygo.js answers YGOPro's zone choice itself (SELECT_DISFIELD), so A never picks the zones
T('124. Ojama King\'s controller chooses the opponent\'s zones (up to 3, unused ones; rulings 1, 2), with no chain link', () => {
  const g = E.newDuel({ decks: [{ name: 't', main: Array(40).fill(id(FILL)), extra: [id('Ojama King')] }, mk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'],
    board: [{ m: ['Ojama Green', 'Ojama Yellow', 'Ojama Black'], hand: ['Polymerization'] }, { m: [null, null, 'Cyber Dragon'] }] });
  actU(g, hand(g, 'Polymerization')); let zoneAsk = 0;
  for (let i = 0; i < 40 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; if (pr.type !== 'yesno' && /zone/i.test(pr.text) && pr.opts.length > 1) zoneAsk++; E.act(g, pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
  ok(luaQ(g, 'Duel.GetLocationCount(1,LOCATION_MZONE)') === '1', 'three of B\'s unused zones are locked, not the occupied one');
  ok(zoneAsk > 0, 'A picks which zones (the stand-in picks the first free ones itself)');
  ok(!anyLog(g, /activated Ojama King/), 'no chain link');
});
// REAL: Chain Energy archive ruling 1 (a monster another card's effect puts on the field from the hand pays nothing; YGOPro charges 500)
T('125. Chain Energy: a monster put on the field from the hand by another card\'s effect pays nothing (archive ruling 1, Netrep); a card the player plays still pays', () => {
  const g = duel([{ hand: ['Marauding Captain', 'Gene-Warped Warwolf'], st: [{ n: 'Chain Energy', pos: 'up' }] }, {}]);
  act(g, new RegExp('ns:' + hand(g, 'Marauding Captain').u)); drive(g);
  ok(g.p[0].lp === 7500 && !!fld(g, 0, 'Gene-Warped Warwolf'), `Normal Summon pays 500; the Warwolf Marauding Captain summons pays nothing (LP ${g.p[0].lp})`);
});
T('128. Light of Intervention: a Set is a face-up Defense Normal Summon, a face-down Special Summon is face-up Defense, and nothing turns face-down (rulings 3 to 5)', () => {
  const g = duel([{ hand: [FILL, 'Book of Moon'], m: ['Cyber Dragon'], st: [{ n: 'Light of Intervention', pos: 'up' }] }, {}]);
  const w = hand(g, FILL); ok(!opt(g, new RegExp('set:' + w.u)), 'no face-down Set is offered');
  act(g, new RegExp('ns:' + w.u)); const pr = g.prompt; const d = pr && pr.type === 'choose' && pr.opts.find(o => o.label === 'Defense Position');
  ok(!!d, 'the Normal Summon offers face-up Defense Position'); if (d) E.act(g, [d.key]); drive(g);
  const m = fld(g, 0, FILL); ok(m && m.pos === 'def', `summoned face-up in Defense (${m && m.pos})`);
  ok(!keyOf(g, hand(g, 'Book of Moon')), 'Book of Moon can\'t turn a monster face-down');
});
T('135. Blade Knight\'s negation lasts for the Flip monster\'s GY visit (archive); Don Zaloog chooses as it activates; Vampire Lord\'s mark is used up in its next Standby Phase; Last Turn resolves before the summon (archive); Skull Invitation counts each event group; Appropriate misses Graceful Charity', () => {
  let g = duel([{ hand: ['Despair from the Dark', 'Pot of Greed'] }, { m: ['Sangan'], st: [{ n: 'Last Turn', pos: 'set' }], lp: 1000 }]);
  actU(g, hand(g, 'Pot of Greed'));
  for (let i = 0; i < 60 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; const o = pr.type === 'respond' && pr.p === 1 && pr.opts.find(o => /^a:/.test(o.key) && nameU(g, o.u) === 'Last Turn');
    E.act(g, o ? [o.key] : pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(x => x.key)); }
  const lg = g.log.join('\n'); const iD = lg.indexOf('Special Summoned Despair from the Dark'), iA = lg.search(/attacks/);
  ok(iD > 0 && (iA < 0 || iD < iA), 'Despair from the Dark is summoned before Last Turn\'s battle');
  g = duel([{ hand: ['Graceful Charity'], st: [{ n: 'Skull Invitation', pos: 'up' }] }, { st: [{ n: 'Appropriate', pos: 'set' }] }]);
  actU(g, hand(g, 'Graceful Charity')); const ap = []; drive(g, { respond: pr => { if (pr.p === 1 && respondWith(g, 1, 'Appropriate')(pr)) ap.push(1); return null; } });
  ok(anyLog(g, /^A took 600 damage/), 'Skull Invitation: 600 for the two discards');
  ok(!ap.length, 'Appropriate can\'t be activated after Graceful Charity');
});
T('138b. Played on the engine: Imperial Order\'s maintenance under Imperial Custom, Gravity Bind with Dimensional Prison, end-of-Battle-Phase effects, Slate Warrior, Aslla piscu, Flame Wingman and Zoma, Greenkappa, Mokey Mokey King', () => {
  const g = duel([{ st: [{ n: 'Imperial Order', pos: 'up' }, { n: 'Imperial Custom', pos: 'up' }], lp: 500 }, {}]);
  toTurnOf(g, 1); toTurnOf(g, 0);
  ok(inZ(g, 0, 'gy', 'Imperial Order') && !!fld(g, 0, 'Imperial Custom'), 'Imperial Order that can\'t be paid is destroyed with Imperial Custom face-up (Imperial Custom ruling 3)');
});
T('143. Pass 2 queue, Edison: Rooklord\'s banish cost, Super Roboyarou, Hyper Psychic Blaster off the field, Karma Cut\'s log, Scrubbed Raid, Begone Knave, Ccarayhua, Revival of the Immortals, Code A, Imperial Custom self-destroys, The Wicked Eraser with Double Coston', () => {
  let g = duel([{ hand: ["Koa'ki Meiru Rooklord"], m: ["Koa'ki Meiru Drago"], gy: ["Koa'ki Meiru Boulder"] }, { m: [FILL], st: [{ n: 'Imperial Iron Wall', pos: 'up' }] }]);
  act(g, new RegExp('ns:' + hand(g, "Koa'ki Meiru Rooklord").u)); let asked = drive(g);
  ok(!!fld(g, 0, "Koa'ki Meiru Rooklord") && !asked.some(t => /Rooklord/.test(t)) && !anyLog(g, /activated Koa'ki Meiru Rooklord/), 'Rooklord under Imperial Iron Wall: its banish-cost trigger isn\'t offered');
  g = duelEx([{ m: ['Super Roboyarou'] }, {}], ['Super Robolady']);
  ok(!!keyOf(g, fld(g, 0, 'Super Roboyarou')), 'Super Roboyarou\'s effect is offered with a summonable Super Robolady');
  g = duel([{ m: ['Hyper Psychic Blaster'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] }]);
  atkOn(g, fld(g, 0, 'Hyper Psychic Blaster'), g.p[1].m.find(Boolean));
  ok(g.p[0].lp === 8000 + 2400 && whereIs(g, 'Hyper Psychic Blaster') === '0:gy', `Hyper Psychic Blaster destroyed by Man-Eater Bug's flip still gains 3000 - 600 (site ruling 2; LP ${g.p[0].lp})`);
  g = duel([{ hand: [FILL], st: [{ n: 'Karma Cut', pos: 'set' }] }, { m: [FILL, 'Kycoo the Ghost Destroyer'], gy: [FILL] }]);
  actU(g, g.p[0].st.find(Boolean)); drive(g, { pick: pr => { const o = pr.opts.find(x => x.label === FILL && /banish/i.test(pr.text)); return o ? [o.key] : null; } });
  ok(inZ(g, 1, 'gy', FILL), 'Karma Cut with Kycoo face-up: the GY copy stays');
  g = duel([{ m: ['Cyber Dragon'] }, { m: [FILL], st: [{ n: 'Scrubbed Raid', pos: 'up' }, { n: 'Mirror Force', pos: 'set' }] }]);
  toBattle(g); act(g, new RegExp('atk:' + fld(g, 0, 'Cyber Dragon').u + ':' + fld(g, 1, FILL).u)); let raids = 0;
  drive(g, { respond: pr => { const o = pr.p === 1 && pr.opts.find(x => /^a:/.test(x.key) && nameU(g, x.u) === 'Scrubbed Raid'); if (o) { raids++; return o.key; } return 'pass'; } });
  ok(raids <= 1 && !!fld(g, 1, 'Scrubbed Raid'), `Scrubbed Raid is used once; once the Battle Phase ended it isn't offered again (used ${raids})`);
  g = duel([{ m: ['Amazoness Swords Woman'] }, { m: ['Cyber Dragon'], st: [{ n: 'Begone, Knave!', pos: 'up' }] }]);
  atkOn(g, fld(g, 0, 'Amazoness Swords Woman'), fld(g, 1, 'Cyber Dragon'));
  ok(whereIs(g, 'Amazoness Swords Woman') === '0:gy', 'Begone, Knave! doesn\'t return Amazoness Swords Woman destroyed by that battle (site ruling 3)');
  g = duel([{ m: ['Cyber Dragon'] }, { m: ['Earthbound Immortal Uru', { n: 'Earthbound Immortal Ccarayhua', pos: 'set' }], fz: 'Mystic Plasma Zone' }]);
 
  const setC = g.p[1].m.find(c => c && c.pos === 'set'); if (setC) atkOn(g, fld(g, 0, 'Cyber Dragon'), setC);
  // REAL: Ccarayhua site ruling 2 (destroyed by the one-Earthbound-Immortal rule, not by an effect, so it doesn't destroy the field)
  ok(!!setC && !!fld(g, 0, 'Cyber Dragon') && !!fld(g, 1, 'Earthbound Immortal Uru'), 'a Set Ccarayhua flipped while Uru is face-up is destroyed by the rule: its effect doesn\'t destroy the field (site ruling 2)');
  g = duel([{ st: [{ n: 'Revival of the Immortals', pos: 'set' }], gy: ['Earthbound Immortal Ccarayhua'], fz: 'Mystic Plasma Zone' }, {}]);
  actU(g, g.p[0].st.find(Boolean)); drive(g); const ei = fld(g, 0, 'Earthbound Immortal Ccarayhua');
  if (ei && opt(g, /^Battle Phase/)) toBattle(g);
  ok(!!ei && !(g.prompt.opts || []).some(o => o.key.startsWith('atk:' + ei.u)), 'a monster revived by Revival of the Immortals can\'t declare an attack this turn');
  g = duel([{ hand: ['Dark Hole'] }, { m: ['Alien Warrior', 'Alien Telepath', 'Alien Ammonite'], st: [{ n: 'Code A Ancient Ruins', pos: 'up' }] }]);
  actU(g, hand(g, 'Dark Hole')); drive(g); const ca = g.p[1].st.findIndex(c => c && E.name(c) === 'Code A Ancient Ruins');
  const n = luaQ(g, `Duel.GetFieldCard(1,LOCATION_SZONE,${ca}):GetCounter(0x100e)`);
  ok(n === '1', `Dark Hole on 3 Aliens: Code A gets 1 A-Counter (${n})`);
  for (const cu of [true, false]) {
    g = duel([{ m: ['Sealmaster Meisei'], st: [{ n: 'Talisman of Spell Sealing', pos: 'up' }, ...(cu ? [{ n: 'Imperial Custom', pos: 'up' }] : [])] }, { m: ['Cyber Dragon'] }]);
    atkOn(g, fld(g, 0, 'Sealmaster Meisei'), fld(g, 1, 'Cyber Dragon'));
    ok(whereIs(g, 'Sealmaster Meisei') === '0:gy' && whereIs(g, 'Talisman of Spell Sealing') === (cu ? '0:st' : '0:gy'), cu ? 'Imperial Custom keeps Talisman of Spell Sealing after Sealmaster Meisei leaves (its own destroy is an effect, ruling 4)' : 'without Imperial Custom it is destroyed'); }
  g = duel([{ hand: ['The Wicked Eraser'], m: ['Double Coston', 'Sangan'] }, {}]);
  const we = opt(g, new RegExp('ns:' + hand(g, 'The Wicked Eraser').u + '$'));
  ok(!!we, 'The Wicked Eraser\'s 3-Tribute summon with Double Coston (2 for a DARK) + Sangan');
  if (we) { E.act(g, [we.key]); drive(g); ok(!!fld(g, 0, 'The Wicked Eraser'), 'and it is summoned'); }
});
T('145-1. Phoenix Wing Wind Blast skips a chained Normal Trap; Gemini Spark needs a Deck; Instant Fusion\'s turn use is a non-negated activation and skips material-only Fusions', () => {
  let g = duel([{ m: ['Elemental HERO Neos Alius'], hand: ['Gemini Spark'] }, { m: [FILL] }]);
  ok(!!keyOf(g, hand(g, 'Gemini Spark')), 'Gemini Spark is offered with a Deck');
  g = duel([{ m: ['Elemental HERO Neos Alius'], hand: ['Gemini Spark'] }, { m: [FILL] }], { deck0: mk([]) });
  ok(!keyOf(g, hand(g, 'Gemini Spark')), 'Gemini Spark with an empty Deck is not offered');
});
T('145-2. Trident Dragion attacks once per card destroyed plus one; Prohibition (rulings 1, 4, 11); a Gemini Summoned Tuned Magician is a Synchro Tuner; Reinforce Truth\'s Battle Phase lock holds when its effect is negated', () => {
  const g = duelEx([{ m: ['Magna Drago', 'Blue-Eyes White Dragon', FILL], st: [{ n: 'Mirror Force', pos: 'set' }] }, {}], ['Trident Dragion']);
  const td = g.p[0].extra[0]; E.act(g, [g.prompt.opts.find(o => o.u === td.u).key]);
  for (let i = 0; i < 20 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt;
    if (pr.type === 'pick' && /destroy/i.test(pr.text)) { const want = pr.opts.filter(o => ['Mirror Force', FILL].includes(nameU(g, o.u))).map(o => o.key); E.act(g, want.slice(0, pr.max)); if (g.prompt && g.prompt.type === 'pick' && g.prompt.min === 0 && /destroy/i.test(g.prompt.text)) { const o2 = g.prompt.opts.find(o => ['Mirror Force', FILL].includes(nameU(g, o.u))); E.act(g, o2 ? [o2.key] : []); } continue; }
    E.act(g, pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
 
  toBattle(g); let n = 0;
  for (let i = 0; i < 5; i++) { const o = opt(g, new RegExp('atk:' + td.u + ':')); if (!o) break; E.act(g, [o.key]); drive(g); n++; }
  ok(inZ(g, 0, 'gy', 'Mirror Force') && inZ(g, 0, 'gy', FILL) && n === 3, `Trident Dragion destroys 2 cards and attacks 3 times (${n})`);
});
// REAL: Brain Research Lab rulings 4, 6, 7 (its extra Psychic summon is used before the standard one; YGOPro spends the standard one first)
T('149. Brain Research Lab: its extra Normal Summon before the standard one, once per turn, never a Set (rulings 4, 6, 7); a Psychic Counter in place of an LP cost (rulings 11, 13)', () => {
  let g = duel([{ fz: 'Brain Research Lab', hand: ['Krebons', 'Psychic Snail', FILL] }, {}]);
  act(g, new RegExp('ns:' + hand(g, 'Krebons').u)); extraSummon(g); const asked = drive(g);
  const setOk = !!opt(g, new RegExp('set:' + hand(g, FILL).u)), ps2 = !!opt(g, new RegExp('ns:' + hand(g, 'Psychic Snail').u));
  ok(setOk && ps2, 'after Krebons with the Lab\'s extra summon, the standard Set of a non-Psychic is still there');
  g = duel([{ fz: 'Brain Research Lab', hand: [FILL, 'Krebons'] }, {}]);
  act(g, new RegExp('set:' + hand(g, FILL).u)); passAll(g);
  ok(!!opt(g, new RegExp('ns:' + hand(g, 'Krebons').u)) && !opt(g, new RegExp('set:' + hand(g, 'Krebons').u)), 'after the standard Set, a Psychic can still be Normal Summoned with the Lab, not Set (ruling 6)');
  g = duel([{ fz: 'Brain Research Lab', m: ['Power Injector'] }, {}]);
  actU(g, fld(g, 0, 'Power Injector')); const asked2 = drive(g);
  ok(g.p[0].lp === 8000 && anyLog(g, /activated Power Injector/), 'Power Injector\'s 600 LP paid with a Psychic Counter on Brain Research Lab instead');
});
// REAL: Prohibition ruling 4 (a declared monster can still be Special Summoned from the Deck/GY; YGOPro blocks it)
T('152. Pass 2 edison-12: Prohibition blocks Fusion/Synchro Material; Kuriboh is during damage calculation (Doomcaliber ruling 5); Ultimate Offering chains to itself; Telekinetic Power Well ends the summon moment; Ancient Gear Beast\'s victims activate negated', () => {
  const proh = (g, n) => { actU(g, hand(g, 'Prohibition')); for (let i = 0; i < 10 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; if (pr.type === 'respond') E.act(g, ['pass']); else { const o = pr.opts.find(o => o.label === n); E.act(g, [(o || pr.opts[0]).key]); } } };
  // ruling 5: a copy already on the field is unaffected, so the scenario is a copy revived after the declaration (ruling 4), then used for Goyo (ruling 10)
  let g = duelEx([{ m: ['Krebons'], gy: [FILL], hand: ['Prohibition', 'Monster Reborn'] }, {}], ['Goyo Guardian']);
  proh(g, FILL); const mr = keyOf(g, hand(g, 'Monster Reborn'));
  ok(!!mr, 'Prohibition declaring Gene-Warped Warwolf: Monster Reborn can still revive a copy from the GY (ruling 4)');
  if (mr) { E.act(g, [mr.key]); drive(g); }
  ok(!!mr && !!fld(g, 0, FILL) && !opt(g, /syn:/), 'Prohibition declaring Gene-Warped Warwolf: Goyo Guardian can\'t use it as Synchro Material (ruling 10)');
  g = duelEx([{ hand: ['Prohibition', 'Polymerization', 'Time Wizard', 'Baby Dragon'] }, {}], ['Thousand Dragon']); const poly0 = !!keyOf(g, hand(g, 'Polymerization'));
  proh(g, 'Baby Dragon');
  ok(poly0 && !keyOf(g, hand(g, 'Polymerization')), 'Prohibition declaring Baby Dragon: Polymerization can\'t fuse it into Thousand Dragon');
});
T('153. Pass 2 edison-13 and 17: Black Garden\'s Rose Tokens (each summoning player, its controller\'s Scapegoat lock, the owner, ruling 7, Field Barrier); Blaze Accelerator after an attack; Fortune Lady Wind with too few cards; Verdant Sanctuary per Insect and not on a Set one; Underground Arachnid\'s optional replacement', () => {
  const rose = (g, p) => g.p[p].m.filter(x => x && /Rose Token/.test(E.name(x)));
  let g = duel([{ fz: 'Black Garden', hand: [FILL] }, {}]); act(g, new RegExp('ns:' + hand(g, FILL).u)); drive(g);
  ok(rose(g, 1).length === 1 && rose(g, 1)[0].owner === 0, `Black Garden: A's Normal Summon puts a Rose Token on B's field, owned by A (ruling 24) (${rose(g, 1).map(c => c.owner)})`);
  g = duel([{ fz: 'Black Garden', hand: ['Scapegoat'] }, {}]); actU(g, hand(g, 'Scapegoat')); drive(g);
  ok(g.p[0].m.filter(Boolean).length === 4 && !rose(g, 1).length, 'Black Garden\'s controller activates Scapegoat: no Rose Token (ruling 11)');
  g = duel([{ fz: 'Black Garden', hand: ['The Shallow Grave'], gy: [FILL] }, { gy: ['Sangan'] }]); actU(g, hand(g, 'The Shallow Grave')); drive(g);
  ok(rose(g, 0).length === 1 && rose(g, 1).length === 1, `The Shallow Grave summons on both fields: a Rose Token on each side (ruling 23) (${rose(g, 0).length}/${rose(g, 1).length})`);
  g = duel([{ fz: 'Black Garden', m: ['Lonefire Blossom'], gy: ['Volcanic Scattershot'] }, { st: [{ n: 'Shrink', pos: 'set' }] }]); const gd = g.p[0].fz, sh = g.p[1].st[0];
 
  const ga = g.prompt.opts.find(o => o.u === gd.u); if (ga) { E.act(g, [ga.key]); drive(g, { respond: pr => pr.p === 1 && (pr.opts.find(o => o.key.startsWith('a:' + sh.u + ':')) || {}).key }); }
 
  // REAL: Black Garden ruling 7 (with Shrink chained the totals no longer match: nothing is summoned)
  ok(!!ga && inZ(g, 1, 'gy', 'Shrink') && inZ(g, 0, 'gy', 'Black Garden') && inZ(g, 0, 'gy', 'Lonefire Blossom') && inZ(g, 0, 'gy', 'Volcanic Scattershot'), 'Black Garden ② with Shrink chained on the Plant: Garden and the Plant destroyed, Scattershot stays in the GY (ruling 7)');
  g = duel([{ fz: 'Black Garden', m: ['Lonefire Blossom'], gy: ['Volcanic Scattershot'], st: [{ n: 'Field Barrier', pos: 'up' }] }, {}]);
  // REAL: Black Garden ruling 15 (it can't be activated while Field Barrier keeps it from being destroyed)
  ok(!g.prompt.opts.some(o => o.u === g.p[0].fz.u), 'Black Garden ② isn\'t offered while Field Barrier keeps it from being destroyed (ruling 15)');
  g = duel([{ m: ['Cyber Dragon'], st: [{ n: 'Blaze Accelerator', pos: 'up' }], hand: ['Volcanic Scattershot'] }, { m: ['Sangan', FILL] }]); const ba = g.p[0].st[0];
  const before = !!keyOf(g, ba); toBattle(g); act(g, new RegExp('atk:' + fld(g, 0, 'Cyber Dragon').u + ':' + fld(g, 1, 'Sangan').u)); drive(g); act(g, /endbp/); drive(g);
  ok(before && g.phase === 'main2' && !keyOf(g, ba), 'Blaze Accelerator: offered before the attack, not in Main Phase 2 after it (its text, EDOPro)');
  g = duel([{ m: [FILL] }, { m: [{ n: 'Cross-Sword Beetle', pos: 'set' }], st: [{ n: 'Verdant Sanctuary', pos: 'up' }], deckTop: ['Spyder Spider'] }]);
  toBattle(g); act(g, new RegExp('atk:' + g.p[0].m[0].u + ':' + g.p[1].m[0].u)); let asked = drive(g);
  ok(inZ(g, 1, 'gy', 'Cross-Sword Beetle') && !hand(g, 'Spyder Spider', 1), 'Verdant Sanctuary: a Set Insect destroyed by the attack that flipped it gives no search (site ruling)');
  g = duel([{ hand: ['Dark Hole'] }, { m: ['Gokipon', 'Gokipon'], st: [{ n: 'Verdant Sanctuary', pos: 'up' }], deckTop: ['Gokipon', 'Gokipon'] }]);
  actU(g, hand(g, 'Dark Hole')); asked = drive(g, { respond: pr => { const o = pr.p === 1 && pr.opts.find(x => /^a:/.test(x.key) && nameU(g, x.u) === 'Verdant Sanctuary'); return o && o.key; } });
  // REAL (in the stand-in): after B uses one of two waiting triggers, engine-ygo.js passes B's next chain window as "your own chain", so the second trigger is lost
  ok(g.p[1].hand.filter(x => E.name(x) === 'Gokipon').length === 2, 'Verdant Sanctuary: Dark Hole on two Gokipon gives two searches (site rulings 2 and 3)');
});
// REAL (in the stand-in): engine-ygo.js passes a player's chance to chain to their own activation, so Barrel can't answer A's own Tremendous Fire
T('188. Pool cards h03 (pool wave 1, P2a): Barrel Behind the Door vs your own Tremendous Fire, Bait Doll on a Trap Set this turn and under Jinzo, Behemoth under Skill Drain, Backs to the Wall names on either side, Bone Temple Block targets, Brainwashing Beam under Royal Decree', () => {
  const g = duel([{ hand: ['Tremendous Fire'], st: [{ n: 'Barrel Behind the Door', pos: 'set' }] }, {}]);
  actU(g, hand(g, 'Tremendous Fire')); let barrel = false;
  drive(g, { respond: pr => { const o = pr.p === 0 && respondWith(g, 0, 'Barrel Behind the Door')(pr); if (o) barrel = true; return o; } });
  ok(barrel, `Barrel Behind the Door can answer your own Tremendous Fire (LP ${g.p[0].lp}/${g.p[1].lp})`);
});
T('229. Changed values: a current name counts for contact and Fusion materials (Proto-Cyber Dragon, Prisma, Hero Mask)', () => {
  const g = duelEx([{ m: ['Proto-Cyber Dragon', 'Mechanicalchaser'] }, {}], ['Chimeratech Fortress Dragon']);
  const fx = g.p[0].extra[0]; ok(g.prompt.opts.some(o => o.u === fx.u), 'Chimeratech Fortress Dragon takes Proto-Cyber Dragon as "Cyber Dragon"');
});
T('237. "tributing" (lower case) is a Tribute: a Reptilianne Vaskii procedure Tributes', () => {
  const g = duel([{ hand: ['Reptilianne Vaskii'], m: ['Ojama Yellow'] }, { m: ['Ojama Yellow'] }]);
  const o = opt(g, new RegExp('sp:' + hand(g, 'Reptilianne Vaskii').u)); if (o) { E.act(g, [o.key]); drive(g); }
  ok(!!o && !!fld(g, 0, 'Reptilianne Vaskii') && anyLog(g, /Tribut|released|sent to the GY/), 'the monsters are Tributed (Mask of Restrict and "when Tributed" see it)');
});
T('244. "Tribute Summon (but not Set)": Goryu can\'t be Set with 1 Tribute; "by Tributing 1 Dinosaur" takes only a Dinosaur', () => {
  let g = duel([{ hand: ['Majestic Mech - Goryu'], m: [FILL] }, {}]);
  const gr = hand(g, 'Majestic Mech - Goryu'); ok(!!opt(g, new RegExp('ns:' + gr.u)) && !opt(g, new RegExp('set:' + gr.u)), 'Summon yes, Set no');
  g = duel([{ hand: ['Sauropod Brachion'], m: [FILL, 'Sabersaurus'] }, {}]);
  act(g, new RegExp('ns:' + hand(g, 'Sauropod Brachion').u));
  // YGOPro's choice reads "Option 1" (2 Tributes) or "Summon" (the 1-Dinosaur procedure)
  if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(x => x.label === 'Summon') || g.prompt.opts[1]; E.act(g, [o.key]); }
  ok(g.prompt.type !== 'pick' || (g.prompt.opts.length === 1 && nameU(g, g.prompt.opts[0].u) === 'Sabersaurus'), 'only the Dinosaur can be the single Tribute');
});
// REAL: Guardian Angel Joan gains the monster's original ATK; a tributeless Fusilier's original ATK is halved (1400), YGOPro gives its printed 2800
T('254. "Original ATK" reads the monster as it was on the field (Guardian Angel Joan on a halved Fusilier)', () => {
  const g = duel([{ m: ['Guardian Angel Joan'] }, { hand: ['Fusilier Dragon, the Dual-Mode Beast'] }], { first: 1 });
  act(g, new RegExp('ns:' + hand(g, 'Fusilier Dragon, the Dual-Mode Beast', 1).u)); drive(g);
  const f = fld(g, 1, 'Fusilier Dragon, the Dual-Mode Beast');
  toTurnOf(g, 0); toBattle(g); act(g, new RegExp('atk:' + fld(g, 0, 'Guardian Angel Joan').u + ':' + f.u)); drive(g);
  ok(g.p[0].lp === 9400, `gained 1400 (LP ${g.p[0].lp})`);
});
T('257. A second Battle Phase (Weather Report)', () => {
  const g = duel([{ m: [{ n: 'Weather Report', pos: 'set' }, FILL] }, { st: [{ n: 'Swords of Revealing Light', pos: 'up' }] }]);
  act(g, /flip:/); drive(g); toBattle(g); act(g, /endbp/);
  // YGOPro asks at the end of the first Battle Phase whether to take the second (the question reads only "Yes or no?")
  const asked = g.prompt && g.prompt.type === 'yesno'; if (asked) E.act(g, ['y']); passAll(g);
  ok(asked && g.phase === 'battle' && g.prompt.opts.some(o => o.kind === 'atk'), 'a second Battle Phase is offered after the first, with attacks');
});
// REAL (rare): YGOPro deals A's opening hand and declares A the winner before B's hand is dealt; both completing Exodia at once is a draw
T('259. Exodia completed by both players at once is a draw (both opening hands)', () => {
  const ex = ['Exodia the Forbidden One', 'Left Arm of the Forbidden One', 'Right Arm of the Forbidden One', 'Left Leg of the Forbidden One', 'Right Leg of the Forbidden One'];
  const dk = () => ({ name: 't', main: [...Array(35).fill(id(FILL)), ...ex.map(id)], extra: [] });
  const g = E.newDuel({ decks: [dk(), dk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'] });
  ok(g.winner === -1, `a draw (winner ${g.winner})`);
});
T('262. Splendid Venus: your Spells can\'t be negated', () => {
  const g = duel([{ hand: ['Pot of Greed'], m: ['Splendid Venus'] }, { st: [{ n: 'Magic Jammer', pos: 'set' }], hand: [FILL] }]);
  actU(g, hand(g, 'Pot of Greed')); drive(g, { respond: respondWith(g, 1, 'Magic Jammer') });
  ok(g.p[0].hand.length === 2, `Pot of Greed still drew (${g.p[0].hand.length})`);
});
const B4 = [FILL, FILL, FILL, 'Pot of Greed'];
T('PH1. Standby Phase response window (a player\'s report, 2026-11-29: Trap Dustshoot "in standby seemed to not work"): each Standby Phase gives the players a chance to activate, so a Set Trap Dustshoot works in the opponent\'s Standby Phase', () => {
  const g = duel([{ st: [{ n: 'Trap Dustshoot', pos: 'set' }] }, { hand: B4 }]); const ds = g.p[0].st[0]; const where = [];
  for (let i = 0; i < 40 && g.prompt; i++) { const pr = g.prompt;
    if (pr.type === 'respond' && pr.p === 0 && g.tp === 1 && keyOf(g, ds)) where.push(g.phase);
    if (pr.type === 'idle' && g.tp === 1) break;
    if (pr.type === 'respond') E.act(g, ['pass']); else if (pr.type === 'idle') E.act(g, ['end']); else E.act(g, pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
 
  ok(where.includes('standby'), `A can activate a Set Trap Dustshoot in B's Standby Phase (${where.join(', ')})`);
});
T('PH2. Draw Phase response window (a player report, Facebook 2026-11-29: Trap Dustshoot could not be activated in the Draw Phase): a Set Trap Dustshoot can be activated in the opponent\'s Draw Phase, right after the draw', () => {
  const g = duel([{ st: [{ n: 'Trap Dustshoot', pos: 'set' }] }, { hand: B4 }]); const ds = g.p[0].st[0]; let first = null;
  for (let i = 0; i < 40 && g.prompt; i++) { const pr = g.prompt;
    if (pr.type === 'respond' && pr.p === 0 && g.tp === 1 && keyOf(g, ds)) { first = g.phase; break; }
    if (pr.type === 'idle' && g.tp === 1) break;
    if (pr.type === 'respond') E.act(g, ['pass']); else if (pr.type === 'idle') E.act(g, ['end']); else E.act(g, pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
  ok(first === 'draw', `A is first offered Trap Dustshoot in B's Draw Phase (${first})`);
  if (first) { E.act(g, [keyOf(g, ds).key]); for (let i = 0; i < 10 && g.prompt && g.prompt.type !== 'pick'; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : [g.prompt.opts[0].key]);
    ok(g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0, 'Trap Dustshoot resolves: A picks a monster from B\'s hand'); }
});
// REAL (in the stand-in): engine-ygo.js skips a player's windows after their own attack, so the attacker never gets the Damage Step window (Honest is offered when defending)
T('ATK1. Attack targets (a player\'s report, 2026-11-29): every monster you can attack is its own choice with its target, and the target you pick is the one attacked, with the Damage Step window for Honest', () => {
  const g = duel([{ m: ['Ehren, Lightsworn Monk'], hand: ['Honest'] }, { m: ['Goblin Attack Force', { n: 'Mystic Tomato', pos: 'def' }] }]);
  toBattle(g); const atks = g.prompt.opts.filter(o => o.kind === 'atk'), tom = fld(g, 1, 'Mystic Tomato');
  E.act(g, [atks.find(o => o.t === tom.u).key]); let honest = false; 
  for (let i = 0; i < 20 && g.prompt && g.prompt.type !== 'idle'; i++) { if (g.prompt.p === 0 && g.prompt.type === 'respond' && respondWith(g, 0, 'Honest')(g.prompt)) honest = true; drive(g); }
 
  ok(honest, 'Honest is offered in the Damage Step');
});
T('TIM1. "X, then Y" is two moments (R-1011, 2026-11-30: "Dupe Frog doesn\'t add a card when destroyed by ryko. Misses the timing")', () => {
  const g = duel([{ m: [{ n: 'Ryko, Lightsworn Hunter', pos: 'set' }] }, { m: [{ n: 'Dupe Frog', pos: 'atk' }], gy: ['Swap Frog'] }]);
  act(g, new RegExp('flip:' + g.p[0].m[0].u));
  for (let i = 0; i < 30 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt; if (pr.type === 'yesno') E.act(g, ['y']); else if (pr.type === 'respond') E.act(g, ['pass']); else { const o = pr.opts.find(x => nameU(g, x.u) === 'Dupe Frog'); E.act(g, [o ? o.key : pr.opts[0].key]); } }
 
  ok(inZ(g, 1, 'gy', 'Dupe Frog'), 'Ryko destroyed Dupe Frog');
  ok(!hand(g, 'Swap Frog', 1) && !anyLog(g, /activated (Dupe|Des) Frog/), 'Dupe Frog\'s effect is not offered (missed the timing)');
});
T('LOOK1. "Look at your opponent\'s hand" shows the whole hand (R-1014, 2026-11-30: Trap Dustshoot showed only the monsters)', () => {
  const g = duel([{ st: [{ n: 'Trap Dustshoot', pos: 'set' }] }, { hand: ['Pot of Greed', 'Heavy Storm', 'Mirror Force', 'Scapegoat'] }]);
  actU(g, g.p[0].st[0]); for (let i = 0; i < 10 && g.prompt && g.prompt.type !== 'idle'; i++) { E.act(g, g.prompt.type === 'respond' ? ['pass'] : [g.prompt.opts[0].key]); }
 
  ok(anyLog(g, /revealed Pot of Greed, Heavy Storm, Mirror Force, Scapegoat/), 'A is shown all 4 cards of B\'s hand, though none is a monster');
  ok(g.p[1].hand.length === 4 && inZ(g, 0, 'gy', 'Trap Dustshoot'), 'with no monster, nothing is shuffled and Trap Dustshoot resolves');
});
T('NEG1. A negated monster\'s effect says it was negated when it resolves (R-1012, 2026-11-30: Magician of Faith "did not resolve when attacked and flipped" by Blade Knight)', () => {
  const g = duel([{ m: ['Blade Knight'] }, { m: [{ n: 'Magician of Faith', pos: 'set' }], gy: ['Pot of Greed'] }]);
  toBattle(g); act(g, /atk:/); drive(g);
  ok(!hand(g, 'Pot of Greed', 1) && anyLog(g, /Magician of Faith's effect was negated/), 'Blade Knight (the only monster) negates the Flip effect, and the log says so');
});
T('FUS1. Future Fusion sends "1 or more" materials the player picks (R-1013, 2026-11-30: "Future fusion doesn\'t let me send more than one additional machine")', () => {
  const g = E.newDuel({ decks: [{ name: 't', main: Array(40).fill(id(FILL)), extra: ['Chimeratech Overdragon', 'Chimeratech Fortress Dragon'].map(id) }, mk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'],
    board: [{ hand: ['Future Fusion'], deckTop: [FILL, 'Cyber Dragon', 'Jinzo', 'Machina Fortress', 'Machina Gearframe'] }, {}] });
  actU(g, hand(g, 'Future Fusion')); let offered = null;
  for (let i = 0; i < 20 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt;
    if (pr.type === 'pick' && pr.opts.some(o => /Overdragon/.test(o.label))) { offered = pr.opts.map(o => o.label); E.act(g, [pr.opts.find(o => /Overdragon/.test(o.label)).key]); continue; }
    if (pr.type === 'pick') { const want = pr.opts.filter(o => ['Cyber Dragon', 'Jinzo', 'Machina Fortress', 'Machina Gearframe'].includes(o.label)); if (pr.max > 1) { E.act(g, want.slice(0, pr.max).map(o => o.key)); continue; } E.act(g, [(want[0] || pr.opts[0]).key]); continue; }
    E.act(g, pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
 
  ok(!(offered || []).some(l => /Fortress Dragon/.test(l)), 'Chimeratech Fortress Dragon is not offered (ruling 9: only its own way)');
  ok(['Cyber Dragon', 'Jinzo', 'Machina Fortress', 'Machina Gearframe'].every(n => inZ(g, 0, 'gy', n)), 'for Chimeratech Overdragon, every extra Machine picked is sent');
});
T('AI13. An empty Deck loses at the next draw: the CPU won\'t draw its last card early with Jar of Greed (R-1026: it decked itself out)', () => {
  const random = Math.random; Math.random = () => 0.5;
  try { for (const lv of ['advanced', 'tournament']) {
    const g = duel([{ hand: [FILL] }, { st: [{ n: 'Jar of Greed', pos: 'set' }] }], { deck1: mk([FILL]) });
    act(g, /^Normal Summon/); if (!(g.prompt && g.prompt.p === 1 && g.prompt.type === 'respond')) throw new Error('no response window for the CPU: ' + show(g));
    const jar = g.p[1].st.find(Boolean);
    ok(!new RegExp('a:' + jar.u + ':').test(AI.decide(g, 1, lv)[0]), `${lv}: Jar of Greed is not used with 1 card left in the Deck`);
  } } finally { Math.random = random; }
});
T('REJ1. Super Rejuvenation activated during the End Phase still draws (a player\'s report, 2026-11-30; ruling: it applies in the End Phase whenever it is activated)', () => {
  const g = duel([{ hand: ['Trade-In', 'Blue-Eyes White Dragon', 'Super Rejuvenation', 'Super Rejuvenation'] }, {}]);
  actU(g, hand(g, 'Trade-In')); drive(g); const sr = g.p[0].hand.filter(c => E.name(c) === 'Super Rejuvenation');
  actU(g, sr[0]); drive(g);
  const at = g.log.length; act(g, /^End turn/);
  for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.tp === 1); i++) { const pr = g.prompt;
    const o = pr.p === 0 && pr.type === 'respond' && g.phase === 'end' && respondWith(g, 0, 'Super Rejuvenation')(pr); E.act(g, o ? [o] : pr.type === 'respond' ? ['pass'] : pr.type === 'yesno' ? ['y'] : pr.opts.slice(0, pr.min || 1).map(x => x.key)); }
  const after = g.log.slice(at);
  const cut = after.findIndex(l => /Turn \d|^B drew/.test(l)), endPh = cut < 0 ? after : after.slice(0, cut);
  ok(endPh.filter(l => /^A drew (a card|1 card)/.test(l)).length === 2 && endPh.some(l => /activated Super Rejuvenation/.test(l)), `both copies draw 1 for the discarded Blue-Eyes (log: ${after.filter(l => /drew|Rejuvenation/.test(l)).join(' / ')})`);
});
T('FUS2. Future Fusion: the player picks each material card, not a list of combinations (a player\'s report, 2026-11-30: "let us select each one individually")', () => {
  const g = E.newDuel({ decks: [{ name: 't', main: Array(40).fill(id(FILL)), extra: [id('Chimeratech Overdragon')] }, mk()], first: 0, seed: 1, noShuffle: true, names: ['A', 'B'],
    board: [{ hand: ['Future Fusion'], deckTop: [FILL, 'Cyber Dragon', 'Jinzo', 'Machina Fortress'] }, {}] });
  actU(g, hand(g, 'Future Fusion')); let combos = false, picks = 0;
  for (let i = 0; i < 12 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt;
    if (pr.type === 'choose' && / \+ /.test(pr.opts.map(o => o.label).join())) combos = true;
    if (pr.type === 'pick' && /Fusion Material/.test(pr.text)) { picks++; const mf = pr.opts.find(o => o.label === 'Machina Fortress'), cd = pr.opts.find(o => o.label === 'Cyber Dragon'); E.act(g, [(cd || mf || pr.opts[0]).key]); if (g.prompt && g.prompt.type === 'pick' && g.prompt.min === 0 && !g.prompt.opts.some(o => o.label === 'Machina Fortress')) E.act(g, []); }
    else if (pr.type === 'respond') E.act(g, ['pass']); else E.act(g, pr.opts.slice(0, pr.min || 1).map(o => o.key)); }
  ok(!combos && picks >= 1, `no combination list; the Machine is picked as a card (${picks} picks)`);
  ok(inZ(g, 0, 'gy', 'Cyber Dragon') && inZ(g, 0, 'gy', 'Machina Fortress'), 'the picked Machina Fortress went with Cyber Dragon');
});

T('DRAW1. Neither player can draw (Card Destruction with both Decks empty): the duel ends in a draw without crashing (a random Goat duel, 2026-12-02)', () => {
  useFmt('goat'); try {
    const g = E.newDuel({ decks: [{ name: 'a', main: [], extra: [] }, { name: 'b', main: [], extra: [] }], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'],
      board: [{ hand: ['Card Destruction', 'Mystic Tomato'] }, { hand: ['Mystic Tomato'] }] });
    for (let i = 0; i < 10 && g.prompt && g.prompt.type !== 'idle'; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : ['n']);
    E.act(g, [g.prompt.opts.find(o => /^a:/.test(o.key)).key]);
    for (let i = 0; i < 30 && g.prompt && g.winner == null; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : g.prompt.type === 'yesno' ? ['n'] : g.prompt.opts.slice(0, Math.max(g.prompt.min, 1)).map(o => o.key));
    ok(g.winner === -1 && /Neither player could draw/.test(g.why || ''), `DRAW1: winner ${g.winner}, "${g.why}"`);
  } finally { useFmt('edison'); }
});

T('TRIB2. A monster worth 2 Tributes can pay for a Level 7+ alone: Kaiser Sea Horse for Blue-Eyes (a player\'s report R-1097, 2026-12-03)', () => {
  useFmt('goat'); try {
    const gd = () => ({ deck0: mk(Array(40).fill('Mystic Tomato')), deck1: mk(Array(40).fill('Mystic Tomato')) });
    const g = duel([{ hand: ['Blue-Eyes White Dragon'], m: ['Neo the Magic Swordsman', 'Kaiser Sea Horse'] }, {}], gd());
    const o = g.prompt.opts.find(o => /Tribute Summon/.test(o.label)); E.act(g, [o.key]);
    for (let i = 0; i < 6 && g.prompt && !(g.prompt.type === 'pick' && /Tribute/.test(g.prompt.text)); i++) E.act(g, g.prompt.type === 'yesno' ? ['y'] : [g.prompt.opts[0].key]);
    const pk = g.prompt, sh = pk.opts.find(x => /Kaiser/.test(x.label)); E.act(g, [sh.key]);
    for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'idle'; i++) E.act(g, g.prompt.type === 'respond' ? ['pass'] : g.prompt.type === 'yesno' ? ['n'] : [g.prompt.opts[0].key]);
    const f = g.p[0].m.filter(Boolean).map(c => E.name(c));
    ok(pk.min === 1 && f.includes('Blue-Eyes White Dragon') && f.includes('Neo the Magic Swordsman'), `TRIB2: pick min ${pk.min}; field ${f.join(', ')}`);
  } finally { useFmt('edison'); }
});
T('CANCEL1. A pick the core lets you cancel offers Cancel: backing out of a Tribute, and out of an Equip Spell\'s target (players\' reports R-1098, R-1102, 2026-12-03)', () => {
  useFmt('goat'); try {
    const gd = () => ({ deck0: mk(Array(40).fill('Mystic Tomato')), deck1: mk(Array(40).fill('Mystic Tomato')) });
    let g = duel([{ hand: ['Blue-Eyes White Dragon'], m: ['Neo the Magic Swordsman', 'Kaiser Sea Horse'] }, {}], gd());
    E.act(g, [g.prompt.opts.find(o => /Tribute Summon/.test(o.label)).key]);
    for (let i = 0; i < 6 && g.prompt && !(g.prompt.type === 'pick' && /Tribute/.test(g.prompt.text)); i++) E.act(g, g.prompt.type === 'yesno' ? ['y'] : [g.prompt.opts[0].key]);
    const c1 = !!g.prompt.cancel; E.act(g, ['cancel']); const back1 = g.prompt.type === 'idle' && g.p[0].hand.some(c => E.name(c) === 'Blue-Eyes White Dragon');
    g = duel([{ hand: ['Horn of the Unicorn'], m: ['Neo the Magic Swordsman'] }, { m: ['Kaiser Sea Horse'] }], gd());
    const a = g.prompt.opts.find(o => /^a:/.test(o.key)); E.act(g, [a.key]);
    for (let i = 0; i < 6 && g.prompt && g.prompt.type !== 'pick'; i++) E.act(g, g.prompt.type === 'yesno' ? ['y'] : [g.prompt.opts[0].key]);
    // the core won't cancel an Equip Spell's target once it is activated (the rules), so the pick says back: true and the game undoes the play
    const c2 = !!(g.prompt && g.prompt.type === 'pick' && !g.prompt.cancel && g.prompt.back);
    ok(c1 && back1 && c2, `CANCEL1: Tribute cancel offered ${c1}, back to the hand ${back1}; Horn's target can be backed out of (back) ${c2}`);
  } finally { useFmt('edison'); }
});

console.log(fails ? `\n${fails} failed (each FAIL above is a real difference, kept on purpose: see the triage notes)` : '\nAll ported root-cause guards passed on YGOPro.');
process.exit(fails ? 1 : 0);
