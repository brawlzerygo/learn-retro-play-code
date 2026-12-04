// Edison guards from players' reports, checked by edison-engine (one case per report; no player names).
//   node play/engine-ygo/tests/edison-reports.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0, yv = E.defaultYv) =>   // the newest rules revision (4 since 2026-12-01)
 E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv, standbyWin: true, drawWin: true, askPos: true, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const actOf = (g, n) => g.prompt.opts.find(o => /^a:/.test(o.key) && H.name(g, o.u) === n);
// answer prompts until idle: pick(g) may answer first (return true when it did); otherwise pass / no / first option
const settle = (g, pick = () => false, n = 40) => { for (let i = 0; i < n && g.prompt && g.prompt.type !== 'idle'; i++) { if (pick(g)) continue; const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); } };

/* ---------- a player's report, 2026-12-01: Future Fusion for Chimeratech Overdragon sent only 3 of 4 picked Machines ---------- */
// the engine asks for the Machines one at a time ("or none to finish"); every one picked must be sent
report('Future Fusion: Chimeratech Overdragon with Cyber Dragon and 4 Machines picked one at a time sends all 5', () => {
  const g = duel({ hand: ['Future Fusion'], extra: ['Chimeratech Overdragon'], deckTop: ['Cyber Dragon', 'Jinzo', 'Jinzo - Returner', 'Machina Gearframe', 'Machina Fortress', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Future Fusion').key]);
  const want = ['Cyber Dragon', 'Jinzo', 'Jinzo - Returner', 'Machina Gearframe', 'Machina Fortress']; let picked = 0;
  settle(g, g => { const p = g.prompt; if (p.type !== 'pick' || p.p !== 0) return false;
    const o = p.opts.find(o => want.includes(H.name(g, o.u)) && !names(g, 0, 'gy').includes(H.name(g, o.u)));
    if (o && /Material/.test(p.text)) { picked++; E.act(g, [o.key]); return true; }
    if (/Material/.test(p.text) && p.min === 0) { E.act(g, []); return true; } return false; });
  const sent = want.filter(n => names(g, 0, 'gy').includes(n));
  return { ok: picked === 5 && sent.length === 5, msg: `rev ${g.yv}: picked ${picked}, sent ${sent.length} (want 5 and 5): ${sent}` };
});

/* ---------- a player's report, 2026-12-02: Tempest Magician's discards didn't count for Super Rejuvenation ---------- */
// Edison text: "discard any number of cards" (scripts/edison/c63101919.lua); the modern script sends them, which isn't a discard
report('Tempest Magician discards a Dragon: Super Rejuvenation draws 1 in the End Phase', () => {
  const g = duel({ m: ['Tempest Magician'], hand: ['Luster Dragon', 'Super Rejuvenation'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  E.act(g, [actOf(g, 'Tempest Magician').key]); let disc = '';
  settle(g, g => { const p = g.prompt; if (p.p !== 0 || p.type !== 'pick') return false; const o = p.opts.find(o => H.name(g, o.u) === 'Luster Dragon');
    if (o && !disc) { disc = 'Luster Dragon'; E.act(g, [o.key]); return true; } if (p.min === 0 && disc) { E.act(g, []); return true; } return false; });
  const discarded = names(g, 0, 'gy').includes('Luster Dragon');
  H.passUntil(g, p => p.type === 'idle' && p.p === 0); E.act(g, [actOf(g, 'Super Rejuvenation').key]); settle(g);
  H.passUntil(g, p => p.type === 'idle' && p.p === 0); const deck0 = g.p[0].deck.length;
  E.act(g, [g.prompt.opts.find(o => o.key === 'end').key]); H.passUntil(g, p => g.tp === 1);
  const drew = deck0 - g.p[0].deck.length;
  return { ok: discarded && drew === 1, msg: `rev ${g.yv}: Luster Dragon discarded ${discarded}, Super Rejuvenation drew ${drew} (want 1)` };
});

// the same check on The Secret of the Bandit (found 2026-12-02): "your opponent discards 1 random card" must count as a discard
report('The Secret of the Bandit: the random card is discarded, so Broww, Huntsman of Dark World draws', () => {
  const g = duel({ m: ['Gene-Warped Warwolf'], hand: ['The Secret of the Bandit'] }, { hand: ['Broww, Huntsman of Dark World'] });
  H.passUntil(g, p => p.type === 'idle');
  E.act(g, [actOf(g, 'The Secret of the Bandit').key]); settle(g, g => { const p = g.prompt; if (p.p === 0 && p.type === 'pick') { E.act(g, [p.opts[0].key]); return true; } return false; });
  H.passUntil(g, p => p.type === 'idle' && p.p === 0); E.act(g, ['bp']); H.passUntil(g, p => p.type === 'idle' && p.p === 0);
  const deck1 = g.p[1].deck.length; E.act(g, [g.prompt.opts.find(o => /^atk:\d+:d$/.test(o.key)).key]);
  settle(g, g => { const p = g.prompt; if (p.p === 1 && p.type === 'yesno') { E.act(g, ['y']); return true; } return false; });
  const inGy = names(g, 1, 'gy').includes('Broww, Huntsman of Dark World'), drew = deck1 - g.p[1].deck.length;
  return { ok: inGy && drew >= 1, msg: `rev ${g.yv}: Broww discarded ${inGy}, opponent drew ${drew} (want 1 or more)` };
});

/* ---------- text-check.mjs, 2026-12-02: Spirit's Invitation, you pick the opponent's monster ---------- */
// Edison text: "select 1 monster on your opponent's side of the field and return it"; the modern script lets the opponent choose
report("Spirit's Invitation: when Asura Priest returns, you pick which of their monsters goes back", () => {
  const g = duel({ hand: ['Asura Priest'], st: [{ n: "Spirit's Invitation", pos: 'set' }] }, { m: ['Mystic Tomato', 'Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle'); let picker = null;
  E.act(g, [actOf(g, "Spirit's Invitation").key]); settle(g); H.passUntil(g, p => p.type === 'idle' && p.p === 0);   // a Continuous Trap: activated first
  E.act(g, [g.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Asura Priest').key]); settle(g); H.passUntil(g, p => p.type === 'idle' && p.p === 0);
  E.act(g, [g.prompt.opts.find(o => o.key === 'end').key]);
  settle(g, g => { const p = g.prompt; if (p.type === 'pick' && p.opts.some(o => H.name(g, o.u) === 'Vorse Raider')) { picker = p.p; const o = p.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); E.act(g, [o.key]); return true; } return false; }, 80);
  const back = names(g, 1, 'hand').includes('Vorse Raider'), stays = names(g, 1, 'm').includes('Mystic Tomato');
  return { ok: picker === 0 && back && stays, msg: `rev ${g.yv}: picked by player ${picker} (want 0), Vorse Raider back in hand ${back}, Mystic Tomato stays ${stays}` };
});

/* ---------- a player's report, 2026-12-03: Monster Reincarnation left out the Lightsworns in the Graveyard ---------- */
// not a bug: Aurkus, Lightsworn Druid stops both players targeting Lightsworn monsters anywhere, the GY included (Edison ruling), and
// Monster Reincarnation targets. The guard keeps both halves: offered without Aurkus, left out with it face-up
report('Monster Reincarnation: Lightsworns in the GY can be picked, except while Aurkus, Lightsworn Druid is face-up', () => {
  const picks = m => { const g = duel({ m, hand: ['Monster Reincarnation', 'Mystic Tomato'], gy: ['Celestia, Lightsworn Angel', 'Honest'] }, {});
    H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Monster Reincarnation').key]); let out = [];
    for (let i = 0; i < 6 && g.prompt && g.prompt.type === 'pick'; i++) { const n = g.prompt.opts.map(o => H.name(g, o.u)); if (/discard/i.test(g.prompt.text)) E.act(g, [g.prompt.opts[0].key]); else { out = n; break; } }
    return out; };
  const free = picks([]), aurkus = picks(['Aurkus, Lightsworn Druid']);
  const ok = free.includes('Celestia, Lightsworn Angel') && !aurkus.includes('Celestia, Lightsworn Angel') && aurkus.includes('Honest');
  return { ok, msg: `without Aurkus: ${free.join(', ')}; with Aurkus: ${aurkus.join(', ')} (want Celestia only without Aurkus)` };
});

/* ---------- a player's report, 2026-12-03: Jain, Lightsworn Paladin's End Phase effect looped forever under Skill Drain ---------- */
// a phase trigger negated on resolution (Skill Drain) is used up; only a negated activation (Light and Darkness Dragon) activates again
report('Lightsworn End Phase mill under Skill Drain: activates once, is negated, and the turn ends', () => {
  const g = duel({ m: ['Jain, Lightsworn Paladin', 'Lyla, Lightsworn Sorceress'], st: [{ n: 'Skill Drain', pos: 'up' }] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => o.key === 'end').key]);
  for (let i = 0; i < 60 && g.prompt && g.tp === 0; i++) { const p = g.prompt; E.act(g, [p.type === 'respond' ? 'pass' : p.type === 'yesno' ? 'y' : p.opts[0].key]); }
  const acts = g.log.filter(l => /activated (Jain|Lyla)/.test(l)).length;
  return { ok: g.tp === 1 && acts <= 2, msg: `rev ${g.yv}: turn passed to B ${g.tp === 1}; End Phase activations ${acts} (want at most 2, one each)` };
});

/* ---------- a player's report, 2026-12-03 (R-1101, no duel attached): "Michizure doesn't work"; Neo-Daedalus with a full board ---------- */
// Edison: Michizure can't be activated in the Damage Step (2010 Damage Step rules; today's "even during the Damage Step" is newer wording),
// so a monster destroyed by battle doesn't open it; a monster destroyed by a card effect does
report('Michizure: not offered when your monster is destroyed by battle; offered when an effect destroys it', () => {
  const g = duel({ m: ['Mystic Tomato'], st: [{ n: 'Michizure', pos: 'set' }] }, { m: ['Vorse Raider'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, ['bp']); H.passUntil(g, p => p.type === 'idle' && p.p === 0);
  E.act(g, [g.prompt.opts.find(o => /^atk:/.test(o.key)).key]); let battle = false;
  settle(g, g => { if (g.prompt.p === 0 && actOf(g, 'Michizure')) battle = true; return false; });
  const h = duel({ m: ['Mystic Tomato'], st: [{ n: 'Michizure', pos: 'set' }] }, { m: ['Vorse Raider'], hand: ['Smashing Ground'] }, 1);
  H.passUntil(h, p => p.type === 'idle' && p.p === 1); E.act(h, [actOf(h, 'Smashing Ground').key]); let effect = false;
  settle(h, h => { const p = h.prompt; const o = p.p === 0 && actOf(h, 'Michizure'); if (o && !effect) { effect = true; E.act(h, [o.key]); return true; }
    if (p.type === 'pick') { E.act(h, [(p.opts.find(o => H.name(h, o.u) === 'Vorse Raider') || p.opts[0]).key]); return true; } return false; });
  return { ok: !battle && effect, msg: `rev ${g.yv}: offered after battle ${battle} (want false); offered after Smashing Ground ${effect} (want true)` };
});
report('Ocean Dragon Lord - Neo-Daedalus: can be Special Summoned with 5 monsters, Tributing Levia-Dragon - Daedalus frees the zone', () => {
  const g = duel({ m: ['Levia-Dragon - Daedalus', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'], hand: ['Ocean Dragon Lord - Neo-Daedalus'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const sp = g.prompt.opts.find(o => /^sp:/.test(o.key) && H.name(g, o.u) === 'Ocean Dragon Lord - Neo-Daedalus');
  if (sp) { E.act(g, [sp.key]); settle(g); }
  const on = names(g, 0, 'm').includes('Ocean Dragon Lord - Neo-Daedalus');
  return { ok: !!sp && on, msg: `offered ${!!sp}, on the field ${on}` };
});

/* ---------- a player's report, 2026-12-02: Gyzarus not offered with Darius and Bestiari face-up ---------- */
// not a bug: Gyzarus is DARK and the opponent's Koa'ki Meiru Drago stops LIGHT and DARK Special Summons. The guard keeps both halves:
// the contact fusion is offered on an open board and blocked under the Drago
report('Gyzarus contact fusion: offered with Darius and Bestiari, blocked by the opponent\'s Koa\'ki Meiru Drago (Gyzarus is DARK)', () => {
  const offered = opp => { const g = duel({ m: ['Gladiator Beast Darius', 'Gladiator Beast Bestiari'], extra: ['Gladiator Beast Gyzarus'] }, { m: opp });
    H.passUntil(g, p => p.type === 'idle'); return g.prompt.opts.some(o => /^sp:/.test(o.key) && H.name(g, o.u) === 'Gladiator Beast Gyzarus'); };
  const open = offered([]), drago = offered(["Koa'ki Meiru Drago"]);
  return { ok: open && !drago, msg: `offered on an open board: ${open} (want true), under Koa'ki Meiru Drago: ${drago} (want false)` };
});

/* ---------- a player's report, 2026-12-02: two Jinzo - Returner sent by Future Fusion got no offer ---------- */
// ruling: Future Fusion sending Jinzos and Returners together lets every Returner activate (a new chain). Two optional triggers at once
// come as a chain choice, which the Edison ignition-priority rule was passing in Main Phase 1
report('Future Fusion sends 2 Jinzo and 2 Jinzo - Returner: both Returners are offered and both Jinzos come back', () => {
  const g = duel({ hand: ['Future Fusion'], extra: ['Chimeratech Overdragon'], deckTop: ['Cyber Dragon', 'Jinzo', 'Jinzo - Returner', 'Jinzo', 'Jinzo - Returner', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Future Fusion').key]); let offers = 0; const aimed = new Set();
  settle(g, g => { const p = g.prompt; if (p.p !== 0) return false;
    if (p.type === 'pick' && /Material/.test(p.text)) { E.act(g, p.opts.length ? [p.opts[0].key] : []); return true; }
    if (p.type === 'pick' && /Special Summon/.test(p.text)) { const o = p.opts.find(o => !aimed.has(o.u)) || p.opts[0]; aimed.add(o.u); E.act(g, [o.key]); return true; }   // each Returner its own Jinzo
    if (p.type === 'respond' || p.type === 'yesno') { const r = p.type === 'yesno' ? /Jinzo - Returner/.test(p.text) && 'y' : (actOf(g, 'Jinzo - Returner') || {}).key; if (r) { offers++; E.act(g, [r]); return true; } }
    return false; });
  const jz = names(g, 0, 'm').filter(n => n === 'Jinzo').length;
  return { ok: offers === 2 && jz === 2, msg: `rev ${g.yv}: Returner offered ${offers} times, Jinzo on the field ${jz} (want 2 and 2)` };
});

/* ---------- a player's report, 2026-12-01: Giant Rat destroyed by Blackwing - Shura didn't trigger ---------- */
// both triggers come up together; the opponent's Shura goes first (turn player), and Giant Rat must still be offered as Chain Link 2,
// as a real chance (not a "minor" one the game's Skip minor chances setting may pass)
report('Giant Rat: destroyed by Shura, which also triggers, it is still offered (Chain Link 2, not minor)', () => {
  const g = duel({ m: [{ n: 'Giant Rat', pos: 'set' }], deckTop: ['XX-Saber Emmersblade', ...filler] }, { m: ['Blackwing - Shura the Blue Flame'], deckTop: ['Blackwing - Kalut the Moon Shadow', ...filler] }, 1);
  H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 1); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [g.prompt.opts.find(o => o.key.startsWith('atk')).key]);
  let offered = null;
  settle(g, g => { const p = g.prompt;
    if (p.p === 1 && p.type === 'yesno') { E.act(g, ['y']); return true; }
    const sh = p.p === 1 && actOf(g, 'Blackwing - Shura the Blue Flame'); if (sh) { E.act(g, [sh.key]); return true; }
    const rat = p.p === 0 && p.type === 'respond' && actOf(g, 'Giant Rat'); if (rat) { offered = { minor: !!p.minor }; E.act(g, [rat.key]); return true; }
    if (p.p === 0 && p.type === 'yesno' && /Giant Rat/.test(p.text)) { offered = { minor: !!p.minor }; E.act(g, ['y']); return true; }
    return false; });
  return { ok: !!offered && !offered.minor && names(g, 0, 'm').includes('XX-Saber Emmersblade') && names(g, 1, 'm').includes('Blackwing - Kalut the Moon Shadow'),
    msg: `rev ${g.yv}: Giant Rat offered ${!!offered}, minor ${offered && offered.minor} (want true, false); A ${names(g, 0, 'm')}; B ${names(g, 1, 'm')}` };
});

/* ---------- a player's report, 2026-12-01: Elemental HERO Prisma didn't take a sent monster's name (with Test Tiger) ---------- */
// Prisma sends Gladiator Beast Bestiari (listed on Gladiator Beast Gyzarus) and is named Bestiari until the End Phase, so it is a face-up
// "Gladiator Beast": Test Tiger can be Special Summoned and can target it
report('Elemental HERO Prisma named Gladiator Beast Bestiari: Test Tiger can be Special Summoned and target it', () => {
  const g = duel({ m: ['Elemental HERO Prisma'], hand: ['Test Tiger'], extra: ['Gladiator Beast Gyzarus'], deckTop: ['Gladiator Beast Bestiari', 'Gladiator Beast Darius', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const before = !!g.prompt.opts.find(o => o.key.startsWith('sp:') && H.name(g, o.u) === 'Test Tiger');
  E.act(g, [actOf(g, 'Elemental HERO Prisma').key]); settle(g);
  // the board and log can show the name it plays as (c.nameAs); its printed name stays for the computer
  const pr = g.p[0].m.find(c => c && E.name(c) === 'Elemental HERO Prisma'); if (!pr || pr.nameAs !== 'Gladiator Beast Bestiari') return { ok: false, msg: `Prisma nameAs ${pr && pr.nameAs} (want Gladiator Beast Bestiari)` };
  const tigerSp = g.prompt.opts.find(o => o.key.startsWith('sp:') && H.name(g, o.u) === 'Test Tiger'); if (!tigerSp) return { ok: false, msg: `Test Tiger not offered after Prisma (before: ${before}): ` + H.show(g) };
  E.act(g, [tigerSp.key]); settle(g);
  const t = actOf(g, 'Test Tiger'); if (!t) return { ok: false, msg: 'Test Tiger effect not offered: ' + H.show(g) };
  let targeted = false; E.act(g, [t.key]);
  settle(g, g => { const p = g.prompt; if (p.type === 'pick' && p.p === 0 && p.opts.some(o => H.name(g, o.u) === 'Elemental HERO Prisma')) { targeted = true; E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Elemental HERO Prisma').key]); return true; } return false; });
  return { ok: !before && targeted && names(g, 0, 'm').includes('Gladiator Beast Darius'), msg: `rev ${g.yv}: Tiger before Prisma ${before} (want false), Prisma targeted ${targeted}, A monsters ${names(g, 0, 'm')}` };
});

/* ---------- a player's report, 2026-12-01: the response question left out the target (Debris Dragon, Pot of Avarice) ---------- */
// the opponent's activation while a chain builds names what it targets and asks "Respond?" (D.D. Crow is a quick effect, not a trigger)
for (const [what, a, start, want] of [
  ['Debris Dragon', { hand: ['Debris Dragon'], gy: ['The White Stone of Legend'] }, g => E.act(g, [g.prompt.opts.find(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Debris Dragon').key]), /^Debris Dragon was activated targeting The White Stone of Legend\. Respond\?$/],
  ['Pot of Avarice', { hand: ['Pot of Avarice'], gy: ['Mystic Tomato', 'Sangan', 'Witch of the Black Forest', 'The White Stone of Legend', 'Giant Rat'] }, g => E.act(g, [actOf(g, 'Pot of Avarice').key]), /^Pot of Avarice was activated targeting .*Giant Rat\. Respond\?$/]])
  report(`${what}: the response question names the target`, () => {
    const g = duel(a, { hand: ['D.D. Crow'] }); H.passUntil(g, p => p.type === 'idle'); start(g); let text = null;
    for (let i = 0; i < 30 && g.prompt && g.prompt.type !== 'idle' && text == null; i++) { const p = g.prompt;
      if (p.p === 1 && p.type === 'respond' && actOf(g, 'D.D. Crow')) { text = p.text; break; }
      E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['y'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
    return { ok: text != null && want.test(text), msg: `question: ${JSON.stringify(text)}` };
  });

/* ---------- a player's report, 2026-12-02 (R-1085, R-1081): "Use your triggered effect too?" with only a normal chain card offered ---------- */
// the trigger wording is only for a monster's effect: Book of Moon chained to your own Pot of Greed is a response, not a trigger
report('Chaining Book of Moon to your own Pot of Greed is not called a triggered effect', () => {
  const g = duel({ hand: ['Pot of Greed', 'Book of Moon'] }, { m: ['Sangan'] }); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [actOf(g, 'Pot of Greed').key]); let text = null;
  settle(g, g => { const p = g.prompt; if (text == null && p.p === 0 && p.type === 'respond' && actOf(g, 'Book of Moon')) { text = p.text; E.act(g, ['pass']); return true; } return false; });
  return { ok: text != null && !/trigger/i.test(text) && /Pot of Greed was activated\. Respond\?$/.test(text), msg: `question: ${JSON.stringify(text)}` };
});

// and the other way round: the core's trigger step (two Jinzo - Returner sent by Future Fusion) is still asked as a triggered effect
report('Two Jinzo - Returner sent at once are asked as a triggered effect', () => {
  const g = duel({ hand: ['Future Fusion'], extra: ['Chimeratech Overdragon'], deckTop: ['Cyber Dragon', 'Jinzo', 'Jinzo - Returner', 'Jinzo', 'Jinzo - Returner', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Future Fusion').key]); let text = null;
  settle(g, g => { const p = g.prompt; if (p.p !== 0) return false;
    if (p.type === 'pick') { E.act(g, p.opts.length ? [p.opts[0].key] : []); return true; }
    if (p.type === 'respond' && actOf(g, 'Jinzo - Returner') && text == null) { text = p.text; E.act(g, ['pass']); return true; }
    return false; });
  return { ok: text != null && /triggered effect/.test(text), msg: `question: ${JSON.stringify(text)}` };
});

/* ---------- a player's report, 2026-12-02: Tragoedia showed 4294967294 ATK/DEF ---------- */
// a "?" stat is -2 in the card data, and the core sends it unsigned while the monster is still being summoned (its effect not applied yet)
report('Tragoedia never shows a stat below 0 or above 8000, during its summon window or after', () => {
  const g = duel({ hand: ['Tragoedia', 'Mystic Tomato'], m: ['Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'] }, { st: ['Solemn Judgment'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => o.u != null && H.name(g, o.u) === 'Tragoedia' && /Summon/.test(o.label) && !/Set/.test(o.label)); E.act(g, [o.key]);
  const seen = [];
  for (let i = 0; i < 20 && g.prompt && g.prompt.type !== 'idle'; i++) { const t = g.p[0].m.find(c => c && E.name(c) === 'Tragoedia');
    if (t) seen.push(`${E.atk(g, t)}/${E.def(g, t)}`); const p = g.prompt;
    E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
  const t = g.p[0].m.find(c => c && E.name(c) === 'Tragoedia'), end = t && `${E.atk(g, t)}/${E.def(g, t)}`;
  const ok = seen.length > 0 && seen.every(v => v.split('/').every(n => +n >= 0 && +n <= 8000)) && end === `${600 * g.p[0].hand.length}/${600 * g.p[0].hand.length}`;
  return { ok, msg: `during the summon ${seen.join(', ')}; after ${end} with ${g.p[0].hand.length} in hand` };
});

/* ---------- a player's report, 2026-12-01: face-down cards named when targeted (Brionac) or attacked after a replay (Ultimate Offering) ---------- */
// rule (Zack): never name a face-down card to a player who can't see it, in pick lists, attack targets or the log
const leaks = (g, p, hid) => { const out = []; const pr = g.prompt; if (pr && pr.p === p) { if (hid.test(pr.text || '')) out.push('text: ' + pr.text); for (const o of pr.opts || []) if (hid.test(o.label || '')) out.push('option: ' + o.label); } return out; };
report('Brionac targeting a Set monster and a Set Trap: neither is named in the pick or the log', () => {
  const g = duel({ m: ['Brionac, Dragon of the Ice Barrier'], hand: ['Mystic Tomato', 'Mystic Tomato'] }, { m: [{ n: 'Sangan', pos: 'set' }], st: [{ n: 'Mirror Force', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); const log0 = g.log.length, bad = []; E.act(g, [actOf(g, 'Brionac, Dragon of the Ice Barrier').key]);
  let picks = 0; settle(g, g => { bad.push(...leaks(g, 0, /Sangan|Mirror Force/)); const p = g.prompt; if (p.type === 'pick' && p.p === 0 && /hand/.test(p.text)) picks++; return false; });
  bad.push(...g.log.slice(log0).filter(l => /Sangan|Mirror Force/.test(l)).map(l => 'log: ' + l));
  return { ok: picks > 0 && !bad.length && g.p[1].hand.length >= 1, msg: `rev ${g.yv}: target picks ${picks}, B hand ${g.p[1].hand.length} (want 1+), named: ${bad.join(' | ') || 'none'}` };
});
report('A monster Set by Ultimate Offering during a direct attack is not named in the replay target list', () => {
  const g = duel({ m: ['Gene-Warped Warwolf'] }, { hand: ['Witch of the Black Forest'], st: [{ n: 'Ultimate Offering', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => /^bp/.test(o.key)).key]); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [g.prompt.opts.find(o => o.kind === 'atk' && o.t == null).key]);
  const bad = []; let offered = false, retarget = false;
  settle(g, g => { const p = g.prompt; bad.push(...leaks(g, 0, /Witch/));
    if (p.p === 1 && p.type === 'respond' && !offered) { const u = actOf(g, 'Ultimate Offering'); if (u) { offered = true; E.act(g, [u.key]); return true; } }
    if (p.p === 1 && p.type === 'choose' && p.opts.some(o => /Set|Face-down/.test(o.label))) { E.act(g, [p.opts.find(o => /Set|Face-down/.test(o.label)).key]); return true; }
    if (p.p === 0 && p.type === 'yesno') { E.act(g, ['y']); return true; }
    if (p.p === 0 && p.type === 'pick' && /attack target/i.test(p.text)) { retarget = true; E.act(g, [p.opts[0].key]); return true; }
    return false; });
  return { ok: offered && retarget && !bad.length, msg: `rev ${g.yv}: Offering used ${offered}, replay target pick ${retarget}, named: ${bad.join(' | ') || 'none'}` };
});

/* ---------- card badges, 2026-12-01 (feature request): counters carry their names, timed cards their turns left ---------- */
report('Royal Magical Library: its counter is named "Spell Counter"', () => {
  const g = duel({ m: ['Royal Magical Library'], hand: ['Pot of Avarice'], gy: ['Sangan', 'Mystic Tomato', 'Giant Rat', 'Witch of the Black Forest', 'The White Stone of Legend'] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Pot of Avarice').key]); settle(g);
  const c = g.p[0].m.find(c => c && E.name(c) === 'Royal Magical Library');
  return { ok: !!c && c.ctr && c.ctrNames && Object.values(c.ctrNames)[0] === 'Spell Counter', msg: `ctr ${JSON.stringify(c && c.ctr)} names ${JSON.stringify(c && c.ctrNames)}` };
});
report('Swords of Revealing Light: turns left counts 3, 2, 1 over the opponent\'s turns', () => {
  const g = duel({ hand: ['Swords of Revealing Light'] }, {}); H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Swords of Revealing Light').key]); settle(g);
  const left = () => { const c = g.p[0].st.find(c => c && E.name(c) === 'Swords of Revealing Light'); return c ? c.turnsLeft : 'gone'; };
  const seq = [left()]; for (let t = 0; t < 6; t++) { settle(g); const o = g.prompt.opts.find(o => /^end/.test(o.key)); E.act(g, [o.key]); settle(g); seq.push(left()); }
  return { ok: seq.join() === '3,3,2,2,1,1,gone', msg: `at each turn start: ${seq.join(' ')}` };
});

/* ---------- a player's ask, 2026-12-02: respond before the opponent moves on. The window at the start of each of their phases names
 whose phase it is (2010 rules: responding there does the job of the end of the Main Phase; checked with edison-engine and goat-engine) */
report("the opponent's phase windows say whose phase is starting", () => {
  const g = E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 1, noShuffle: true, names: ['You', 'Computer'], yv: E.defaultYv, standbyWin: true, drawWin: true, askPos: true,
    board: [{ deckTop: filler, st: [{ n: 'Waboku', pos: 'set' }] }, { deckTop: filler, m: ['Gene-Warped Warwolf'] }] });
  const seen = []; for (let i = 0; i < 60 && g.prompt && g.turnNo <= 1; i++) { const p = g.prompt;
    if (p.p === 0) { if (p.type === 'respond') seen.push(p.text); E.act(g, p.type === 'respond' ? ['pass'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); continue; }
    if (p.type === 'idle') { const o = p.opts.find(o => g.phase === 'main1' ? o.key === 'bp' : g.phase === 'battle' ? /^endbp/.test(o.key) : o.key === 'end') || p.opts.find(o => o.key === 'end'); E.act(g, [o.key]); continue; }
    E.act(g, p.type === 'respond' ? ['pass'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
  const want = ['Main Phase 1', 'Battle Phase', 'Main Phase 2', 'End Phase'].map(ph => `The computer is starting its ${ph}. Activate a card or effect before it plays?`);
  return { ok: want.every(w => seen.includes(w)), msg: seen.join(' | ').slice(0, 300) };
});

/* ---------- PH3, a player's video, 2026-12-03: no chance to respond when the computer moved to its Battle Phase (a Set Reckless Greed).
 On the current engine the chance is there and real (not minor, so "Fewer response prompts" doesn't pass it; checked with a Set Reckless
 Greed too); this keeps it that way. The video was likely an older version. ---------- */
report('PH3: when the computer starts its Battle Phase, your chance with a Set Trap is a real one (not minor)', () => {
  const g = E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 1, noShuffle: true, names: ['You', 'Computer'], yv: E.defaultYv, standbyWin: true, drawWin: true, askPos: true,
    board: [{ deckTop: filler, st: [{ n: 'Waboku', pos: 'set' }] }, { deckTop: filler, m: ['Gene-Warped Warwolf'] }] });
  let bp = null; for (let i = 0; i < 60 && g.prompt && g.turnNo <= 1 && !bp; i++) { const p = g.prompt;
    if (p.p === 0) { if (p.type === 'respond' && g.phase === 'battle') { bp = { minor: !!p.minor, text: p.text }; break; } E.act(g, p.type === 'respond' ? ['pass'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); continue; }
    if (p.type === 'idle') { const o = p.opts.find(o => g.phase === 'main1' ? o.key === 'bp' : g.phase === 'battle' ? /^endbp/.test(o.key) : o.key === 'end') || p.opts.find(o => o.key === 'end'); E.act(g, [o.key]); continue; }
    E.act(g, p.type === 'respond' ? ['pass'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
  return { ok: !!bp && !bp.minor, msg: bp ? `Battle Phase chance: minor ${bp.minor} (want false); "${bp.text}"` : 'no chance offered in the Battle Phase' };
});

/* ---------- a player's report, 2026-12-03 (R-1111): Blowback Dragon "is not flipping coins"; the result was only in the duel log ---------- */
report('Blowback Dragon: its 3 coin tosses reach the screen as a coin event', () => {
  const g = duel({ m: ['Blowback Dragon'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }); const evs = [];
  g.hooks = { ev: (gg, e) => { if (e.type === 'coin') evs.push(e); }, note() {} };
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Blowback Dragon').key]); settle(g);
  return { ok: evs.length === 1 && evs[0].res.length === 3 && evs[0].p === 0, msg: JSON.stringify(evs.map(e => ({ res: e.res, p: e.p }))) };
});

/* ---------- a player's report, 2026-12-03: Normal Traps (Waboku) seemed to activate in the Damage Step ---------- */
// the core never offers them there (Waboku: Netrep "may not be activated in the Damage Step"); the window after the battle was named "Damage Step"
report('After a battle: Waboku is offered only in windows not named "Damage Step"', () => {
  const g = duel({ m: ['Mystic Tomato'], st: [{ n: 'Waboku', pos: 'set' }] }, { m: ['Gene-Warped Warwolf'] }, 1); const seen = [];
  for (let i = 0; i < 60 && g.prompt && g.turnNo < 2; i++) { const p = g.prompt;
    if (p.p === 0 && p.type === 'respond') { if (p.opts.some(o => H.name(g, o.u) === 'Waboku')) seen.push(p.text); E.act(g, ['pass']); continue; }
    if (p.type === 'idle') { const a = p.opts.find(o => /^atk:/.test(o.key)); E.act(g, [(a || p.opts.find(o => g.phase === 'main1' ? o.key === 'bp' : /^endbp|^end$/.test(o.key))).key]); continue; }
    E.act(g, p.type === 'yesno' ? ['n'] : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
  const bad = seen.filter(t => /Damage Step/.test(t));
  return { ok: !bad.length && seen.some(t => /battle is over/.test(t)), msg: seen.join(' | ').slice(0, 300) };
});

/* ---------- players' reports R-1117 and R-1129, 2026-12-03: Future Fusion with two Jinzo - Returners brought back only one Jinzo ---------- */
// the second Returner's pick offered both Jinzos with nothing to tell them apart; the one the first Returner targets now says so and goes last
report('Two Jinzo - Returners: the second pick marks the Jinzo the first one already targets', () => {
  const g = duel({ hand: ['Future Fusion'], extra: ['Chimeratech Overdragon'], deckTop: ['Jinzo', 'Jinzo', 'Jinzo - Returner', 'Jinzo - Returner', 'Cyber Dragon', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [actOf(g, 'Future Fusion').key]); const picks = [];
  settle(g, g => { const p = g.prompt; if (p.p !== 0) return false;
    if (p.type === 'pick' && /Material/.test(p.text)) { const o = p.opts.find(o => !names(g, 0, 'gy').includes(H.name(g, o.u)) || true); E.act(g, [o.key]); return true; }
    if (p.type === 'respond' && p.opts.some(o => H.name(g, o.u) === 'Jinzo - Returner')) { E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Jinzo - Returner').key]); return true; }
    if (p.type === 'pick' && p.opts.every(o => H.name(g, o.u) === 'Jinzo')) { picks.push(p.opts.map(o => o.label)); E.act(g, [(p.opts.find(o => !/already targeted/.test(o.label)) || p.opts[0]).key]); return true; }
    return false; });
  const jz = g.p[0].m.filter(c => c && E.name(c) === 'Jinzo').length;
  return { ok: picks.length === 2 && picks[1].includes('Jinzo (already targeted)') && jz === 2, msg: `picks ${JSON.stringify(picks)}, Jinzos on the field ${jz} (want 2)` };
});

console.log(bad ? `${bad} FAIL` : 'all ok'); process.exit(bad ? 1 : 0);
