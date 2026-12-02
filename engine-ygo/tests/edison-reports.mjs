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

console.log(bad ? `${bad} FAIL` : 'all ok'); process.exit(bad ? 1 : 0);
