// Edison open items from EDISON_RULES.md, fixed by edison-engine (2026-12-01): one guard per fix.
//   node play/engine-ygo/tests/edison-open-items.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
// OFFICIAL=1 runs the guards against YGOPro's stock scripts (they should fail there)
if (process.env.OFFICIAL) { const fs = await import('node:fs'); for (const f of ['c12817939', 'c64751286', 'c80921533'].map(x => x + '.lua')) ctx.YGO_SCRIPTS.edison[f] = fs.readFileSync(new URL('../vendor/CardScripts/official/' + f, import.meta.url).pathname.replace(/%20/g, ' '), 'utf8'); }
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0, yv = 3) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
// answer every prompt with a default until stop(g); calls each(g) first on every prompt
const drive = (g, stop, each = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { if (each(g) === 'acted') continue; const p = g.prompt; if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); } };
const idle0 = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const attack = (g, a, d) => { H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'atk', a)]); if (g.prompt && g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === d).key]); };

/* ---------- Penumbral Soldier Lady: the boost starts a chain, lasts the Damage Step ---------- */
report('Penumbral Soldier Lady: her +1000 against a LIGHT monster goes on a chain the opponent can answer', () => {
  const g = duel({ m: ['Penumbral Soldier Lady'] }, { m: ['Cyber Dragon'], st: [{ n: 'Rush Recklessly', pos: 'set' }] });   // B holds a Damage Step card, so B gets a window
  attack(g, 'Penumbral Soldier Lady', 'Cyber Dragon');
  let onChain = false, oppAsked = false, atkSeen = 0; const seen = [];
  drive(g, idle0, g => { if (g.chain.some(l => E.name(l.c) === 'Penumbral Soldier Lady')) { onChain = true; if (g.prompt.p === 1 && g.prompt.type === 'respond') oppAsked = true; }
    seen.push(H.show(g).slice(0, 120) + ' chain=' + g.chain.map(l => E.name(l.c)));
    const c = H.find(g, 0, 'm', 'Penumbral Soldier Lady'); if (c) atkSeen = Math.max(atkSeen, E.atk(g, c)); });
  const lady = H.find(g, 0, 'm', 'Penumbral Soldier Lady');
  const ok = onChain && oppAsked && g.p[1].lp === 7000 && lady && E.atk(g, lady) === 2100 && names(g, 1, 'gy').includes('Cyber Dragon');
  return { ok, msg: `on a chain ${onChain}, B could respond ${oppAsked}, B LP ${g.p[1].lp} (want 7000: 3100 against 2100), ATK after ${lady ? E.atk(g, lady) : 'gone'} (want 2100), B GY ${names(g, 1, 'gy')}` + (process.env.DEBUG ? '\n' + seen.join('\n') + '\nLOG ' + g.log.slice(-12).join(' / ') : '') };
});
report('Penumbral Soldier Lady: no boost against a non-LIGHT monster (control)', () => {
  const g = duel({ m: ['Penumbral Soldier Lady'] }, { m: ['Vorse Raider'] });
  attack(g, 'Penumbral Soldier Lady', 'Vorse Raider');
  let onChain = false; drive(g, idle0, g => { if (g.chain.some(l => E.name(l.c) === 'Penumbral Soldier Lady')) onChain = true; });
  return { ok: !onChain && names(g, 1, 'gy').includes('Vorse Raider'), msg: `on a chain ${onChain} (want false), B GY ${names(g, 1, 'gy')}` };
});
report('Penumbral Soldier Lady: boost also when she is attacked on the opponent\'s turn', () => {
  const g = duel({ m: ['Cyber Dragon'] }, { m: ['Penumbral Soldier Lady'] });
  attack(g, 'Cyber Dragon', 'Penumbral Soldier Lady');
  drive(g, idle0);
  return { ok: names(g, 0, 'gy').includes('Cyber Dragon') && !names(g, 1, 'gy').includes('Penumbral Soldier Lady'), msg: `A GY ${names(g, 0, 'gy')}, B GY ${names(g, 1, 'gy')} (want Cyber Dragon destroyed, Lady safe)` };
});

/* ---------- Dark Lucius LV6: LV8 only after an effect was really negated ---------- */
// play turns: B always ends its turn; A's free actions go to onIdle(g) (return false to stop); A's other prompts to onAsk(g) (true = handled)
const playA = (g, onIdle, onAsk = () => false, n = 300) => {
  for (let i = 0; i < n && g.prompt && !g.winner; i++) {
    const p = g.prompt;
    if (p.p === 0 && onAsk(g)) continue;
    if (p.type === 'idle') { if (p.p === 1) { E.act(g, [(p.opts.find(o => o.key === 'end') || p.opts.find(o => o.key === 'endbp') || p.opts[p.opts.length - 1]).key]); continue; } if (onIdle(g) === false) return; continue; }
    if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]);
  }
};
const endTurn = g => E.act(g, [(g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => o.key === 'endbp')).key]);
// LV4 (A) destroys Card Trooper on turn 1, becomes LV6 in turn 3's Standby Phase, LV6 attacks `target` on turn 3; on turn 5, is LV8 offered?
function lucius(target, bExtra = {}, aExtra = {}) {
  const g = duel({ m: ['Dark Lucius LV4'], deckTop: ['Mystic Tomato', 'Dark Lucius LV6', 'Dark Lucius LV8', ...filler], ...aExtra }, { m: ['Card Trooper', target], ...bExtra });
  let stage = 0, lv8 = false; const trail = [];
  playA(g, g => {
    if (g.turnNo >= 5) return false;
    const atk = n => { const o = g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === n); return o; };
    if (stage === 0) { if (g.phase === 'main1') { H.pick(g, /Battle/, 0); return; } const o = atk('Dark Lucius LV4'); if (o) { E.act(g, [o.key]); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(x => H.name(g, x.u) === 'Card Trooper').key]); stage = 1; return; } }
    if (stage === 2) { if (g.phase === 'main1') { if (aExtra.beforeAttack && aExtra.beforeAttack(g)) return; H.pick(g, /Battle/, 0); return; } const o = atk('Dark Lucius LV6'); if (o) { E.act(g, [o.key]); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(x => H.name(g, x.u) === target).key]); stage = 3; return; } }
    if (stage === 3 && aExtra.afterBattle && g.phase === 'main2' && aExtra.afterBattle(g)) return;
    endTurn(g);
  }, g => {
    const o = g.prompt.opts.find(o => o.kind === 'act' && /^Dark Lucius LV[46]$/.test(H.name(g, o.u)));
    const yn = g.prompt.type === 'yesno' && /Dark Lucius/.test(g.prompt.text || '');
    if (!o && !yn) { if (g.prompt.type === 'pick' && g.prompt.opts.some(x => /Dark Lucius LV6/.test(H.name(g, x.u)))) { E.act(g, [g.prompt.opts.find(x => H.name(g, x.u) === 'Dark Lucius LV6').key]); return true; } return false; }
    const who = o ? H.name(g, o.u) : (H.find(g, 0, 'm', 'Dark Lucius LV6') ? 'Dark Lucius LV6' : 'Dark Lucius LV4');
    trail.push(`t${g.turnNo} ${who}`);
    if (who === 'Dark Lucius LV4' && stage === 1) { E.act(g, [o ? o.key : 'y']); stage = 2; return true; }
    if (who === 'Dark Lucius LV6' && g.turnNo === 5) { lv8 = true; E.act(g, [o ? 'pass' : 'n']); return true; }
    E.act(g, [o ? 'pass' : 'n']); return true;
  });
  return { lv8, stage, g, trail, gy: names(g, 1, 'gy') };
}
const lmsg = r => `LV8 offered ${r.lv8}, reached step ${r.stage}/3, B GY ${r.gy}, asked ${r.trail}`;
report('Dark Lucius LV6: destroys Sangan, whose trigger would activate: LV8 is offered', () => {
  const r = lucius('Sangan'); return { ok: r.stage === 3 && r.lv8 && r.gy.includes('Sangan'), msg: lmsg(r) };
});
report('Dark Lucius LV6: destroys Exiled Force (an Ignition Effect): no LV8', () => {
  const r = lucius('Exiled Force'); return { ok: r.stage === 3 && !r.lv8 && r.gy.includes('Exiled Force'), msg: lmsg(r) };
});
report('Dark Lucius LV6: destroys Mysterious Puppeteer (its trigger wouldn\'t activate): no LV8', () => {
  const r = lucius('Mysterious Puppeteer'); return { ok: r.stage === 3 && !r.lv8 && r.gy.includes('Mysterious Puppeteer'), msg: lmsg(r) };
});
report('Dark Lucius LV6: destroys Sangan under Macro Cosmos (banished, can\'t activate): no LV8', () => {
  let used = false;   // A activates its Set Macro Cosmos in turn 3's Main Phase, after LV4 has become LV6
  const r = lucius('Sangan', {}, { st: [{ n: 'Macro Cosmos', pos: 'set' }], beforeAttack: g => { if (used) return false; const o = g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Macro Cosmos'); if (!o) return false; used = true; E.act(g, [o.key]); return true; } });
  return { ok: r.stage === 3 && !r.lv8 && names(r.g, 1, 'ban').includes('Sangan'), msg: lmsg(r) + `, B banished ${names(r.g, 1, 'ban')}` };
});

report('Dark Lucius LV6: banished by Interdimensional Matter Transporter after negating, it comes back and LV8 is still offered', () => {
  let used = false, gone = false;
  const r = lucius('Sangan', {}, { st: [{ n: 'Interdimensional Matter Transporter', pos: 'set' }], afterBattle: g => { if (used) return false; const o = g.prompt.opts.find(o => /^a:/.test(o.key) && H.name(g, o.u) === 'Interdimensional Matter Transporter'); if (!o) return false; used = true; E.act(g, [o.key]); drive(g, g => g.prompt.type === 'idle', g => { const p = g.prompt; if (p.type === 'pick' && p.p === 0) { const x = p.opts.find(x => H.name(g, x.u) === 'Dark Lucius LV6'); if (x) { E.act(g, [x.key]); return 'acted'; } } }); gone = names(g, 0, 'ban').includes('Dark Lucius LV6'); return true; } });
  return { ok: used && gone && r.lv8, msg: lmsg(r) + `, Transporter used ${used}, LV6 was banished ${gone}` };
});

/* ---------- More monsters than zones (shared helper aux.EdisonZoneOverflow): Forgotten Temple of the Deep ---------- */
report('Forgotten Temple of the Deep: two banished on different turns, one open zone: one returns, the other goes to the GY', () => {
  // B goes first: A banishes 7 Colored Fish on B's turn, then Behegon on its own turn, Normal Summons a 4th monster (1 zone left)
  const g = duel({ fz: { n: 'Forgotten Temple of the Deep', pos: 'up' }, m: ['7 Colored Fish', 'Behegon', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'], hand: ['Sangan'] }, {}, 1);
  const used = new Set(); let summoned = false;
  for (let i = 0; i < 300 && g.prompt && g.turnNo <= 2; i++) {
    const p = g.prompt;
    const want = g.turnNo === 1 ? '7 Colored Fish' : 'Behegon';
    const t = p.p === 0 && (p.type === 'respond' || p.type === 'idle') && g.turnNo <= 2 && !used.has(g.turnNo) && g.p[0].fz && p.opts.find(o => /^a:/.test(o.key) && o.u === g.p[0].fz.u);
    if (t && (g.turnNo === 1 || g.phase === 'main1')) { used.add(g.turnNo); E.act(g, [t.key]); continue; }
    if (p.type === 'pick' && p.p === 0 && p.opts.some(o => H.name(g, o.u) === want) && !p.opts.some(o => /Cyber|Sangan/.test(H.name(g, o.u)))) { const o = p.opts.find(o => H.name(g, o.u) === want); E.act(g, [o.key]); continue; }
    if (p.type === 'idle') {
      if (p.p === 1) { E.act(g, [(p.opts.find(o => o.key === 'end') || p.opts[p.opts.length - 1]).key]); continue; }
      if (!summoned && used.has(g.turnNo)) { const o = p.opts.find(o => o.key.startsWith('ns:') && H.name(g, o.u) === 'Sangan'); if (o) { summoned = true; E.act(g, [o.key]); continue; } }
      if (g.turnNo === 2 && used.has(2) && summoned) { E.act(g, [(p.opts.find(o => o.key === 'end')).key]); continue; }
    }
    if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else if (p.type === 'idle') E.act(g, [(p.opts.find(o => o.key === 'end')).key]); else E.act(g, [p.opts[0].key]);
  }
  const back = names(g, 0, 'm').filter(n => n === '7 Colored Fish' || n === 'Behegon').length;
  const gy = names(g, 0, 'gy').filter(n => n === '7 Colored Fish' || n === 'Behegon').length, ban = names(g, 0, 'ban').length;
  return { ok: used.size === 2 && back === 1 && gy === 1 && ban === 0, msg: `Temple used on turns ${[...used]}, returned ${back} (want 1), to GY ${gy} (want 1), still banished ${ban} (want 0); A monsters ${names(g, 0, 'm')}` };
});

/* ---------- Face-down Attack Position is visible to the game (c.fdAtk, set by engine-ygo.js's sync) ---------- */
const approach = (pos) => {
  const g = duel({ hand: ['Darkness Approaches', 'Mystic Tomato', 'Sangan'] }, { m: [{ n: 'Vorse Raider', pos }] });
  H.passUntil(g, p => p.type === 'idle');
  const o = g.prompt.opts.find(o => /^a:/.test(o.key) && H.name(g, o.u) === 'Darkness Approaches'); if (!o) throw new Error('Darkness Approaches not offered: ' + H.show(g));
  E.act(g, [o.key]); const vr = g.p[1].m.find(Boolean).u;
  drive(g, idle0, g => { const p = g.prompt; if (p.type === 'pick' && p.p === 0 && p.opts.some(x => x.u === vr)) { E.act(g, [p.opts.find(x => x.u === vr).key]); return 'acted'; } });
  return { g, c: g.p[1].m.find(c => c && c.u === vr) };
};
report('Face-down Attack Position: Darkness Approaches on an Attack Position monster leaves it Set with fdAtk', () => {
  const { g, c } = approach('atk');
  return { ok: !!c && c.pos === 'set' && c.fdAtk === true, msg: `pos ${c && c.pos}, fdAtk ${c && c.fdAtk} (want set, true) :: ${g.log.slice(-3).join(' / ')}` };
});
report('Face-down Attack Position: on a Defense Position monster it is face-down Defense, no fdAtk', () => {
  const { c } = approach('def');
  return { ok: !!c && c.pos === 'set' && !c.fdAtk, msg: `pos ${c && c.pos}, fdAtk ${c && c.fdAtk} (want set, none)` };
});
report('Face-down Attack Position: a normally Set monster (face-down Defense) has no fdAtk', () => {
  const g = duel({ m: [{ n: 'Sangan', pos: 'set' }] }, {});
  const c = g.p[0].m.find(Boolean); return { ok: c.pos === 'set' && !c.fdAtk, msg: `pos ${c.pos}, fdAtk ${c.fdAtk}` };
});

console.log(bad ? `${bad} FAIL` : 'all ok'); process.exit(bad ? 1 : 0);
