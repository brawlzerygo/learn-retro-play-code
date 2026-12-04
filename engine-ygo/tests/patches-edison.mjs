// Edison period scripts: one scenario per patched card, one ok/FAIL line each.
//   node play/engine-ygo/tests/patches-edison.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E);
const filler = ['Ally of Justice Catastor', 'Ally of Justice Catastor', 'Ally of Justice Catastor', 'Ally of Justice Catastor'];
const duel = (a, b) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
const report = (card, fn) => { try { const r = fn(); console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${card}: ${r.msg}`); } catch (e) { console.log(`FAIL ${card}: ${e.message}`); } };

// Armory Arm: Stardust Dragon (2500 + 1000) destroys Colossal Fighter (3000 on the field: 2800 + 2 Warriors in the GY).
// Colossal Fighter revives itself in a chain with the Arm's damage: the Edison ruling still deals its 3000 on-field ATK.
report('Armory Arm', () => {
  const g = duel({ m: ['Armory Arm', 'Stardust Dragon'] }, { m: ['Colossal Fighter'], gy: ['Marauding Captain', 'Marauding Captain'] });
  H.pick(g, /Equip this card/, 0); H.pick(g, /^Stardust/, 0);
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle Phase/, 0);
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Attack Colossal/, 0);
  H.passUntil(g, p => p.p === 1 && p.type === 'respond' && p.opts.some(o => /Special Summon/.test(o.label)));
  H.pick(g, /Special Summon/, 1); H.pick(g, /^Colossal Fighter$/, 1);
  H.passUntil(g, p => p.type === 'idle');
  const back = !!H.find(g, 1, 'm', 'Colossal Fighter'), lp = g.p[1].lp;
  return { ok: back && lp === 8000 - 500 - 3000, msg: `B's LP ${lp} (want 4500: 500 battle + 3000), Colossal Fighter back on the field: ${back}` };
});

// Swap Frog: bounce itself, Special Summon it again (discarding a WATER), and use the bounce a second time that turn;
// the extra Frog Summon still comes only once (Normal Summon + 1 extra, then no more).
report('Swap Frog', () => {
  const g = duel({ m: ['Swap Frog'], hand: ['Treeborn Frog', 'Treeborn Frog', 'Treeborn Frog', 'Treeborn Frog'] }, {});
  const bounce = () => { E.act(g, [act().key]); H.pick(g, /^Swap Frog$/, 0); H.passUntil(g, p => p.type === 'idle'); };
  const act = () => g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Swap Frog');
  if (!act()) throw new Error('no bounce option at the start: ' + H.show(g));
  bounce();
  const sp = g.prompt.opts.find(o => o.kind === 'sp' && H.name(g, o.u) === 'Swap Frog'); if (!sp) throw new Error('cannot Special Summon Swap Frog: ' + H.show(g));
  E.act(g, [sp.key]); if (g.prompt.type === 'pick') H.pick(g, /Treeborn/, 0);
  H.passUntil(g, p => p.type === 'idle');
  const again = !!act(); if (!again) return { ok: false, msg: 'the re-summoned Swap Frog cannot use its bounce again: ' + H.show(g) };
  bounce();
  const acts = g.log.filter(l => /activated Swap Frog's effect/.test(l)).length;
  let summons = 0; for (let i = 0; i < 4; i++) { const ns = g.prompt.opts.find(o => o.kind === 'ns' && H.name(g, o.u) === 'Treeborn Frog'); if (!ns) break; E.act(g, [ns.key]); H.passUntil(g, p => p.type === 'idle'); summons++; }
  return { ok: acts >= 2 && summons === 2, msg: `bounce used ${acts} times; Treeborn Frogs Normal Summoned ${summons} (want 2: the Normal Summon + 1 extra)` };
});

// Dark Horus (YGOPro's own script is right; guard): B's Dark Horus triggers only after A's Main Phase Spell has resolved (a new chain), never in response to it.
report('Dark Horus', () => {
  const dk = Array(6).fill('Gene-Warped Warwolf');
  const g = duel({ hand: ['Upstart Goblin'], deckTop: dk }, { m: ['Dark Horus'], gy: ['Armageddon Knight'], deckTop: dk });
  E.act(g, [g.prompt.opts.find(o => o.key.startsWith('a:') && H.name(g, o.u) === 'Upstart Goblin').key]);
  let offered = null;
  for (let i = 0; i < 40 && g.prompt && !(g.prompt.p === 0 && g.prompt.type === 'idle'); i++) {
    const o = g.prompt.p === 1 && g.prompt.opts.find(o => o.u != null && H.name(g, o.u) === 'Dark Horus');
    if (o && offered == null) { offered = !!H.find(g, 0, 'gy', 'Upstart Goblin'); E.act(g, [o.key]); if (g.prompt && g.prompt.type === 'pick') H.pick(g, /Armageddon Knight/, 1); continue; }
    if (g.prompt.type === 'yesno' && g.prompt.p === 1 && offered == null && /Dark Horus/.test(g.prompt.text || '')) { offered = !!H.find(g, 0, 'gy', 'Upstart Goblin'); E.act(g, ['y']); if (g.prompt && g.prompt.type === 'pick') H.pick(g, /Armageddon Knight/, 1); continue; }
    if (g.prompt.type === 'respond') E.act(g, ['pass']); else if (g.prompt.type === 'yesno') E.act(g, ['n']); else E.act(g, [g.prompt.opts[0].key]);
  }
  const up = !!H.find(g, 1, 'm', 'Armageddon Knight');
  return { ok: offered === true && up, msg: `offered after Upstart Goblin resolved: ${offered}; Armageddon Knight Summoned: ${up}` };
});

// Rivalry of Warlords: with a face-up Warrior, A can still Tribute it for a Fiend (Edison ruling), and can't Special Summon a Spellcaster.
report('Rivalry of Warlords', () => {
  const g = duel({ st: [{ n: 'Rivalry of Warlords', pos: 'up' }], m: ['Marauding Captain'], hand: ['Caius the Shadow Monarch', 'The Tricky', 'Upstart Goblin'] }, {});
  const sp = g.prompt.opts.find(o => o.kind === 'sp' && H.name(g, o.u) === 'The Tricky');
  const ts = g.prompt.opts.find(o => (o.kind === 'ns') && H.name(g, o.u) === 'Caius the Shadow Monarch');
  return { ok: !sp && !!ts, msg: `The Tricky Special Summon offered: ${!!sp} (want false); Caius Tribute Summon offered: ${!!ts} (want true)` };
});

// Dark Horus, part 2: a Spell negated by Solemn Judgment never resolved, so Dark Horus doesn't trigger (YGOPro's version triggers on the activation).
report('Dark Horus (negated Spell)', () => {
  const dk = Array(6).fill('Gene-Warped Warwolf');
  const g = duel({ hand: ['Upstart Goblin'], deckTop: dk }, { m: ['Dark Horus'], st: ['Solemn Judgment'], gy: ['Armageddon Knight'], deckTop: dk });
  E.act(g, [g.prompt.opts.find(o => o.key.startsWith('a:') && H.name(g, o.u) === 'Upstart Goblin').key]);
  let offered = false, solemn = false;
  for (let i = 0; i < 40 && g.prompt && !(g.prompt.p === 0 && g.prompt.type === 'idle'); i++) {
    const P = g.prompt;
    const hor = P.p === 1 && P.opts.find(o => o.u != null && H.name(g, o.u) === 'Dark Horus');
    if (hor || (P.type === 'yesno' && P.p === 1 && /Dark Horus/.test(P.text || ''))) offered = true;
    const sj = !solemn && P.p === 1 && P.type === 'respond' && P.opts.find(o => o.u != null && H.name(g, o.u) === 'Solemn Judgment');
    if (sj) { solemn = true; E.act(g, [sj.key]); continue; }
    if (P.type === 'respond') E.act(g, ['pass']); else if (P.type === 'yesno') E.act(g, ['n']); else E.act(g, [P.opts[0].key]);
  }
  return { ok: solemn && !offered, msg: `Solemn Judgment used: ${solemn}; Dark Horus offered: ${offered} (want false)` };
});

// Shared driver for the scenarios below: pass or answer every prompt until A is back at a free action.
// respond(P) may answer a prompt itself (return true); otherwise respond windows pass, yes/no says yes (A) or no (B),
// and picks take the first option (or as many as allowed).
const runOut = (g, respond = () => false) => {
  for (let i = 0; i < 40 && g.prompt && !(g.prompt.p === 0 && g.prompt.type === 'idle'); i++) {
    const P = g.prompt; if (respond(P)) continue;
    if (P.type === 'respond') E.act(g, ['pass']); else if (P.type === 'yesno') E.act(g, [P.p === 0 ? 'y' : 'n']);
    else if (P.type === 'pick' && P.max > 1) E.act(g, P.opts.slice(0, P.max).map(o => o.key)); else E.act(g, [P.opts[0].key]);
  }
};
const useCard = (g, n) => { const o = g.prompt.opts.find(o => o.key.startsWith('a:') && H.name(g, o.u) === n); if (!o) throw new Error(`can't activate ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const chainOnce = (g, p, n, targetRe) => { let used = false; return P => {
  if (!used && P.p === p && P.type === 'respond') { const o = P.opts.find(o => o.u != null && H.name(g, o.u) === n); if (o) { used = true; E.act(g, [o.key]); return true; } }
  if (used && targetRe && P.p === p && P.type === 'pick') { H.pick(g, targetRe, p); return true; }
  return false; }; };
const warwolves = n => Array(n).fill('Gene-Warped Warwolf');

// Fortune Lady Light: Set face-down and destroyed by A's own Dark Hole, it still Summons a Fortune Lady from the Deck
// (Edison ruling: it activates even when it goes to the hand or Deck, and a face-down one is shown; YGOPro's needs it face-up).
report('Fortune Lady Light', () => {
  const g = duel({ m: [{ n: 'Fortune Lady Light', pos: 'set' }], hand: ['Dark Hole'], deckTop: ['Fortune Lady Fire', ...warwolves(6)] }, {});
  useCard(g, 'Dark Hole'); runOut(g);
  const up = !!H.find(g, 0, 'm', 'Fortune Lady Fire');
  return { ok: up, msg: `Fortune Lady Fire Summoned from the Deck after a face-down Light was destroyed: ${up} (want true)` };
});

// Machine Duplication: B answers with Book of Moon on the target Card Trooper; A still Summons 2 Card Troopers from the Deck
// (Edison ruling: if the target is flipped face-down or leaves the field, you still Special Summon; YGOPro's stops).
report('Machine Duplication', () => {
  const g = duel({ m: ['Card Trooper'], hand: ['Machine Duplication'], deckTop: ['Card Trooper', 'Card Trooper', ...warwolves(6)] }, { st: ['Book of Moon'], deckTop: warwolves(6) });
  useCard(g, 'Machine Duplication'); runOut(g, chainOnce(g, 1, 'Book of Moon', /Card Trooper/));
  const moon = g.log.some(l => /Card Trooper was turned face-down/.test(l)), n = g.p[0].m.filter(c => c && E.name(c) === 'Card Trooper').length;
  return { ok: moon && n === 3, msg: `Book of Moon on the target: ${moon}; Card Troopers on the field ${n} (want 3: the face-down target + 2 from the Deck)` };
});

// Verdant Sanctuary: A's Warwolf attacks B's Set Giant Flea and destroys it; no search (Edison ruling: the effect does not
// activate for a face-down Insect attacked and destroyed). Guard: a face-up Defense Position Giant Flea still gets the search.
report('Verdant Sanctuary', () => {
  const run = pos => {
    const g = duel({ m: ['Gene-Warped Warwolf'], deckTop: warwolves(6) }, { m: [{ n: 'Giant Flea', pos }], st: [{ n: 'Verdant Sanctuary', pos: 'up' }], deckTop: ['Girochin Kuwagata', ...warwolves(6)] });
    H.pick(g, /Battle Phase/, 0); H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Attack/, 0);
    let offered = false;
    runOut(g, P => { if (P.p === 1 && P.type === 'yesno' && /Verdant/.test(P.text || '')) { offered = true; E.act(g, ['y']); return true; } return false; });
    return offered && !!H.find(g, 1, 'hand', 'Girochin Kuwagata');
  };
  const setOne = run('set'), upOne = run('def');
  return { ok: !setOne && upOne, msg: `search after the Set Insect was attacked: ${setOne} (want false); after a face-up Defense one: ${upOne} (want true)` };
});

// Freed the Brave Wanderer: B answers Freed's effect with Book of Moon on Freed; Blue-Eyes is still destroyed
// (Edison ruling: if Freed is flipped face-down or leaves the field, the target is still destroyed; YGOPro's saves it).
report('Freed the Brave Wanderer', () => {
  const g = duel({ m: ['Freed the Brave Wanderer'], gy: ['Ancient Elf', 'Bio-Mage'], deckTop: warwolves(6) }, { m: ['Blue-Eyes White Dragon'], st: ['Book of Moon'], deckTop: warwolves(6) });
  useCard(g, 'Freed the Brave Wanderer'); runOut(g, chainOnce(g, 1, 'Book of Moon', /Freed/));
  const moon = g.log.some(l => /Freed the Brave Wanderer was turned face-down/.test(l)), gone = !!H.find(g, 1, 'gy', 'Blue-Eyes White Dragon');
  return { ok: moon && gone, msg: `Book of Moon on Freed: ${moon}; Blue-Eyes destroyed: ${gone} (want true)` };
});

// Crystal Seer (a player's report R-1036, 2026-12-01): only you look at the top 2; the card you add stays hidden
// (Edison ruling: "The cards aren't revealed to your opponent"); YGOPro's reveals both and shows the added card.
report('Crystal Seer', () => {
  const g = duel({ m: [{ n: 'Crystal Seer', pos: 'set' }], deckTop: ['Heavy Storm', 'Dark Hole', ...filler] }, {});
  E.act(g, [g.prompt.opts.find(o => /^flip/.test(o.key)).key]);
  H.passUntil(g, p => p.type === 'pick'); H.pick(g, /Heavy Storm/, 0); H.passUntil(g, p => p.type === 'idle');
  const added = !!H.find(g, 0, 'hand', 'Heavy Storm'), shown = g.log.some(l => /revealed/.test(l));
  return { ok: added && !shown, msg: `Heavy Storm added: ${added}; anything revealed: ${shown} (want false)` };
});

// Mausoleum of the Emperor (a player's report R-1037, 2026-12-01): Evil HERO Malicious Edge needs 1 Tribute while the opponent
// controls a monster, so Mausoleum costs 1000 LP; with an empty opposing field it still costs 2000. YGOPro's always asked 2000.
report('Mausoleum of the Emperor', () => {
  const lp = opp => { const g = duel({ hand: ['Evil HERO Malicious Edge'], fz: 'Mausoleum of the Emperor' }, opp ? { m: ['Ally of Justice Catastor'] } : {});
    const o = g.prompt.opts.find(o => /^a:/.test(o.key) && H.name(g, o.u) !== 'Evil HERO Malicious Edge'); E.act(g, [o.key]);
    for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'n' : g.prompt.opts[0].key]);
    return [g.p[0].lp, !!H.find(g, 0, 'm', 'Evil HERO Malicious Edge')]; };
  const [a, ea] = lp(true), [b, eb] = lp(false);
  return { ok: a === 7000 && b === 6000 && ea && eb, msg: `LP after: ${a} with an opposing monster (want 7000), ${b} without (want 6000); summoned ${ea}/${eb}` };
});

// A Wingbeat of Giant Dragon (shared cards check, 2026-12-02): returning the Dragon is the cost. Solemn Judgment negates it: the
// Red-Eyes is still back in hand and their Set Mirror Force stays.
report('A Wingbeat of Giant Dragon', () => {
  const g = duel({ m: ['Red-Eyes Black Dragon'], hand: ['A Wingbeat of Giant Dragon'] }, { st: [{ n: 'Solemn Judgment', pos: 'set' }, { n: 'Mirror Force', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  const a = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'A Wingbeat of Giant Dragon'); if (!a) throw new Error('not offered: ' + H.show(g));
  E.act(g, [a.key]); let sj = false;
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) {
    const p = g.prompt, o = p.p === 1 && p.type === 'respond' && p.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Solemn Judgment');
    if (o && !sj) { sj = true; E.act(g, [o.key]); continue; }
    E.act(g, [p.type === 'respond' ? 'pass' : p.type === 'yesno' ? 'y' : p.opts[0].key]);
  }
  const back = !!H.find(g, 0, 'hand', 'Red-Eyes Black Dragon'), mf = !!g.p[1].st.find(c => c && E.name(c) === 'Mirror Force');
  return { ok: sj && back && mf, msg: `Solemn chained ${sj}; Red-Eyes back in hand ${back} (want true); Mirror Force stays ${mf} (want true)` };
});

// Burning Land (shared cards check, 2026-12-02): Edison text "If there are any Field Spell Cards on the field, destroy them", so it can be
// activated with no Field Spell on the field; the Goat version needs one.
report('Burning Land', () => {
  const g = duel({ hand: ['Burning Land'] }, {});
  const a = g.prompt && g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Burning Land');
  return { ok: !!a, msg: `offered with no Field Spell on the field: ${!!a} (want true)` };
});

// YGOPro's Goat-era versions ported to Edison (shared cards, 2026-12-03). A floater activates even with nothing left to summon (Edison
// rulings for Sangan, Witch of the Black Forest and Gravekeeper's Spy): Mystic Tomato destroyed by battle with no DARK in the Deck.
report('Mystic Tomato (no DARK in the Deck)', () => {
  const g = E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ deckTop: ['Vorse Raider', 'Vorse Raider', 'Vorse Raider'], m: ['Mystic Tomato'] }, { deckTop: filler, m: ['Vorse Raider'] }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, ['bp']); H.passUntil(g, p => p.type === 'idle' && p.p === 0);
  E.act(g, [g.prompt.opts.find(o => /^atk:/.test(o.key)).key]); let offered = false;
  for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { const p = g.prompt;
    if (p.p === 0 && ((p.type === 'yesno' && /Mystic Tomato/.test(p.text)) || (p.opts || []).some(o => /^a:/.test(o.key) && H.name(g, o.u) === 'Mystic Tomato'))) offered = true;
    E.act(g, [p.type === 'respond' ? 'pass' : p.type === 'yesno' ? 'y' : p.opts[0].key]); }
  return { ok: offered, msg: `its effect offered with no DARK in the Deck: ${offered} (want true)` };
});
// Gravekeeper's Spy flipped with no Gravekeeper's in the Deck: its mandatory Flip effect still activates (Edison ruling)
report("Gravekeeper's Spy (no Gravekeeper's in the Deck)", () => {
  const g = E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], board: [{ deckTop: filler, m: [{ n: "Gravekeeper's Spy", pos: 'set' }] }, { deckTop: filler }] });
  H.passUntil(g, p => p.type === 'idle'); const f = g.prompt.opts.find(o => /^flip:|^pos:/.test(o.key) && H.name(g, o.u) === "Gravekeeper's Spy");
  if (!f) throw new Error('no Flip Summon: ' + H.show(g)); E.act(g, [f.key]);
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'y' : g.prompt.opts[0].key]);
  const act = g.log.some(l => /activated Gravekeeper's Spy/.test(l));
  return { ok: act, msg: `Flip effect activated with no Gravekeeper's in the Deck: ${act} (want true)` };
});
// Super Rejuvenation counts the opponent's Dragon you Tribute with Soul Exchange (Edison ruling). The modern script does; YGOPro's
// Goat-era version credits it to the Dragon's controller instead, so it is not ported
report('Super Rejuvenation (Soul Exchange)', () => {
  const g = duel({ hand: ['Soul Exchange', 'Super Rejuvenation', 'Caius the Shadow Monarch'], deckTop: ['Vorse Raider', 'Vorse Raider', 'Vorse Raider'] }, { m: ['Luster Dragon'] });
  H.passUntil(g, p => p.type === 'idle');
  const a = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Super Rejuvenation'); E.act(g, [a.key]);
  for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'y' : g.prompt.opts[0].key]);
  const se = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Soul Exchange'); E.act(g, [se.key]);
  for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { const p = g.prompt; if (p.type === 'pick') { E.act(g, [(p.opts.find(o => H.name(g, o.u) === 'Luster Dragon') || p.opts[0]).key]); continue; } E.act(g, [p.type === 'respond' ? 'pass' : p.type === 'yesno' ? 'y' : p.opts[0].key]); }
  const ns = g.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Caius the Shadow Monarch'); E.act(g, [ns.key]);
  for (let i = 0; i < 10 && g.prompt && g.prompt.type === 'pick'; i++) E.act(g, [(g.prompt.opts.find(o => H.name(g, o.u) === 'Luster Dragon') || g.prompt.opts[0]).key]);
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'n' : g.prompt.opts[0].key]);
  const deck0 = g.p[0].deck.length; E.act(g, ['end']);
  for (let i = 0; i < 30 && g.prompt && g.tp === 0; i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'y' : g.prompt.opts[0].key]);
  const drew = deck0 - g.p[0].deck.length;
  return { ok: drew === 1, msg: `drew ${drew} in the End Phase for the Tributed Luster Dragon (want 1)` };
});

// Levia-Dragon - Daedalus (shared cards check, 2026-12-03): flipped face-down by Book of Moon in response, it still isn't destroyed by its
// own effect (Edison ruling)
report('Levia-Dragon - Daedalus (Book of Moon in response)', () => {
  const g = duel({ m: ['Levia-Dragon - Daedalus'], fz: 'Umi' }, { m: ['Vorse Raider'], st: [{ n: 'Book of Moon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  const a = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Levia-Dragon - Daedalus'); if (!a) throw new Error('not offered: ' + H.show(g));
  E.act(g, [a.key]); let book = false;
  for (let i = 0; i < 30 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) { const p = g.prompt;
    const o = p.p === 1 && p.type === 'respond' && p.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Book of Moon');
    if (o && !book) { book = true; E.act(g, [o.key]); continue; }
    if (p.type === 'pick' && p.p === 1) { E.act(g, [(p.opts.find(o => H.name(g, o.u) === 'Levia-Dragon - Daedalus') || p.opts[0]).key]); continue; }
    E.act(g, [p.type === 'respond' ? 'pass' : p.type === 'yesno' ? 'y' : p.opts[0].key]); }
  const stays = !!g.p[0].m.find(c => c && E.name(c) === 'Levia-Dragon - Daedalus'), vorse = !!g.p[1].m.find(c => c && E.name(c) === 'Vorse Raider');
  return { ok: book && stays && !vorse, msg: `Book of Moon chained ${book}; Daedalus stays ${stays} (want true); Vorse Raider destroyed ${!vorse} (want true)` };
});
// Crimson Sentry (shared cards check, 2026-12-03): used before the battle, it returns your next monster destroyed by battle this turn
// (Edison ruling: "can be activated before or after your monster(s) are destroyed in battle, similar to Last Will")
report('Crimson Sentry (before the battle)', () => {
  const g = duel({ m: ['Crimson Sentry', 'Mystic Tomato'] }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle');
  const a = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Crimson Sentry'); if (!a) throw new Error('not offered before a battle: ' + H.show(g));
  E.act(g, [a.key]);
  for (let i = 0; i < 20 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'y' : g.prompt.opts[0].key]);
  E.act(g, ['bp']); H.passUntil(g, p => p.type === 'idle' && p.p === 0); E.act(g, [g.prompt.opts.find(o => /^atk:/.test(o.key)).key]);
  for (let i = 0; i < 40 && g.prompt && !(g.prompt.type === 'idle' && g.prompt.p === 0); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? (/Mystic Tomato/.test(g.prompt.text) ? 'n' : 'y') : g.prompt.opts[0].key]);
  const back = g.p[0].deck.some(c => E.name(c) === 'Mystic Tomato') && !g.p[0].gy.some(c => E.name(c) === 'Mystic Tomato');
  return { ok: back, msg: `Mystic Tomato destroyed by battle went back to the Deck: ${back} (want true)` };
});
