// Edison card rulings, batch 12 (play/.audit/edison-rules/batch-12.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-12.md.
//   node play/engine-ygo/tests/card-rulings/edison-12.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, good = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else good++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => { const o = g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n); if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); return o.key; };
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
const run = (g, policy, stop, n = 80) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { seen.push(H.show(g).slice(0, 160)); E.act(g, policy(g) || dflt(g)); } return seen; };
const idleOf = p => g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === p && !g.chain.length;
const toIdle = (g, p = 0) => H.passUntil(g, P => P.type === 'idle' && P.p === p);
const toBattle = g => { toIdle(g); H.pick(g, /Battle/, 0); toIdle(g); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
// pick the option(s) naming card n at a pick prompt
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));

const endTurn = (g, p) => { toIdle(g, p); E.act(g, ['end']); };

// watch: run to stop, recording which of player p's cards in names were offered (and whether a chain was open); passes / declines them unless take says otherwise
const watch = (g, p, names, stop, take = {}) => { const seen = {}; run(g, g => { for (const n of names) if (offered(g, p, n)) { seen[n] = true; if (take[n]) { const t = take[n]; delete take[n]; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, n)]; } } if (g.prompt.p === p && names.some(n => offered(g, p, n))) return g.prompt.type === 'yesno' ? ['n'] : ['pass']; return null; }, stop); return seen; };
const pickOpts = g => g.prompt && g.prompt.type === 'pick' ? g.prompt.opts.map(o => H.name(g, o.u)) : [];

// ---- Lava Golem ----
const golem = (b = {}) => duel({ hand: ['Lava Golem', 'Vorse Raider'] }, { m: ['Mystic Tomato', 'Sangan'], ...b });
report('Lava Golem: Solemn Judgment can negate its Special Summon', () => {
  const g = golem({ st: ['Solemn Judgment'] }); toIdle(g); E.act(g, [optKey(g, 'sp:', 'Lava Golem')]);
  const s = watch(g, 1, ['Solemn Judgment'], idleOf(0));
  return { ok: !!s['Solemn Judgment'], msg: `Solemn offered: ${!!s['Solemn Judgment']} (want true)` };
});
report('Lava Golem: Black Horn of Heaven can\'t be used on its Summon to your field', () => {
  const g = golem({ st: ['Black Horn of Heaven', 'Solemn Judgment'] }); toIdle(g); E.act(g, [optKey(g, 'sp:', 'Lava Golem')]);
  const s = watch(g, 1, ['Black Horn of Heaven', 'Solemn Judgment'], idleOf(0));
  return { ok: !!s['Solemn Judgment'] && !s['Black Horn of Heaven'], msg: `Black Horn offered: ${!!s['Black Horn of Heaven']} (want false); Solemn offered in the same window: ${!!s['Solemn Judgment']} (control)` };
});
report('Lava Golem: Bottomless Trap Hole can\'t be used once it lands on your field', () => {
  const g = golem({ st: ['Bottomless Trap Hole'] }); toIdle(g); E.act(g, [optKey(g, 'sp:', 'Lava Golem')]);
  const s = watch(g, 1, ['Bottomless Trap Hole'], idleOf(0));
  const g2 = duel({ hand: ['Vorse Raider'] }, { st: ['Bottomless Trap Hole'] }); toIdle(g2); E.act(g2, [optKey(g2, 'ns:', 'Vorse Raider')]); if (g2.prompt.type === 'choose') E.act(g2, [g2.prompt.opts[0].key]);
  const c = watch(g2, 1, ['Bottomless Trap Hole'], idleOf(0));
  return { ok: !s['Bottomless Trap Hole'] && !!c['Bottomless Trap Hole'], msg: `Bottomless offered on Lava Golem: ${!!s['Bottomless Trap Hole']} (want false); on a Normal Summoned Vorse Raider: ${!!c['Bottomless Trap Hole']} (control)` };
});
report('Lava Golem: no Normal Summon after it, and no Lava Golem after a Normal Summon', () => {
  const g = golem(); toIdle(g); E.act(g, [optKey(g, 'sp:', 'Lava Golem')]); run(g, () => null, idleOf(0));
  const ns = g.prompt.opts.some(o => /^(ns|set):/.test(o.key));
  const g2 = golem(); toIdle(g2); E.act(g2, [optKey(g2, 'ns:', 'Vorse Raider')]); run(g2, () => null, idleOf(0));
  const sp = g2.prompt.opts.some(o => /^sp:/.test(o.key) && H.name(g2, o.u) === 'Lava Golem');
  return { ok: !ns && !sp, msg: `Normal Summon offered after Lava Golem: ${ns} (want false); Lava Golem offered after a Normal Summon: ${sp} (want false)` };
});
report('Lava Golem: the opponent\'s Vanity\'s Fiend can\'t be Tributed for it', () => {
  const g = golem({ m: ['Mystic Tomato', 'Sangan', "Vanity's Fiend"] }); toIdle(g);
  const o = g.prompt.opts.find(o => /^sp:/.test(o.key) && H.name(g, o.u) === 'Lava Golem');
  if (!o) return { ok: true, msg: 'Lava Golem not offered at all (Vanity\'s Fiend stops all Special Summons), consistent' };
  E.act(g, [o.key]); const p1 = pickOpts(g);
  return { ok: !p1.includes("Vanity's Fiend"), msg: `Tribute choices: [${p1}] (want no Vanity's Fiend)` };
});
report('Lava Golem: 1000 damage in its controller\'s Standby Phase', () => {
  const g = golem(); toIdle(g); E.act(g, [optKey(g, 'sp:', 'Lava Golem')]); run(g, () => null, idleOf(0)); E.act(g, ['end']); run(g, () => null, idleOf(1));
  return { ok: g.p[1].lp === 7000 && g.p[0].lp === 8000, msg: `LP A ${g.p[0].lp}, B ${g.p[1].lp} (want 8000 / 7000)` };
});

// ---- Kaiser Colosseum ----  A controls 1 monster and Kaiser Colosseum; B's turn
const kaiser = b => duel({ m: ['Vorse Raider'], st: [{ n: 'Kaiser Colosseum', pos: 'up' }] }, b, 1);
report('Kaiser Colosseum: the opponent can\'t Normal Summon past your monster count', () => {
  const g = kaiser({ m: ['Sangan'], hand: ['Mystic Tomato'] }); toIdle(g, 1);
  const ns = g.prompt.opts.some(o => /^(ns|set):/.test(o.key));
  const g2 = duel({ m: ['Vorse Raider'] }, { m: ['Sangan'], hand: ['Mystic Tomato'] }, 1); toIdle(g2, 1);
  const c = g2.prompt.opts.some(o => /^ns:/.test(o.key));
  return { ok: !ns && c, msg: `Normal Summon/Set offered: ${ns} (want false); without Kaiser: ${c} (control)` };
});
report('Kaiser Colosseum: the opponent can still Flip Summon', () => {
  const g = kaiser({ m: ['Sangan', { n: 'Mystic Tomato', pos: 'set' }] }); g.p[1].m.forEach(c => c && (c.turnId = -1)); toIdle(g, 1);
  const f = g.prompt.opts.find(o => /^flip:/.test(o.key) && H.name(g, o.u) === 'Mystic Tomato');
  return { ok: !!f, msg: `Flip Summon of the Set Mystic Tomato offered: ${!!f} (want true) :: ${H.show(g).slice(0, 200)}` };
});
report('Kaiser Colosseum: the opponent can Tribute Summon when they end with no more monsters than you', () => {
  const g = kaiser({ m: ['Sangan'], hand: ['Mobius the Frost Monarch'] }); toIdle(g, 1);
  const ns = g.prompt.opts.some(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Mobius the Frost Monarch');
  return { ok: ns, msg: `Tribute Summon of Mobius (1 Tribute, 1 vs 1) offered: ${ns} (want true)` };
});
report('Kaiser Colosseum: the opponent can\'t activate Scapegoat or Call of the Haunted', () => {
  const g = kaiser({ m: ['Sangan'], hand: ['Scapegoat'], st: ['Call of the Haunted'], gy: ['Mystic Tomato'] }); toIdle(g, 1);
  const a = acts(g, 1);
  const g2 = duel({ m: ['Vorse Raider'] }, { m: ['Sangan'], hand: ['Scapegoat'], st: ['Call of the Haunted'], gy: ['Mystic Tomato'] }, 1); toIdle(g2, 1); const c = acts(g2, 1);
  return { ok: !a.includes('Scapegoat') && !a.includes('Call of the Haunted') && c.includes('Scapegoat') && c.includes('Call of the Haunted'), msg: `offered with Kaiser: [${a}] (want neither); without: [${c}] (control, want both)` };
});
report('Kaiser Colosseum: the opponent can still activate Brain Control', () => {
  const g = kaiser({ m: ['Sangan'], hand: ['Brain Control'] }); toIdle(g, 1);
  const a = acts(g, 1);
  return { ok: a.includes('Brain Control'), msg: `Brain Control offered: ${a.includes('Brain Control')} (want true)` };
});

// ---- Obelisk the Tormentor ----
report('Obelisk the Tormentor: Solemn Judgment can\'t negate its Tribute Summon, and nothing responds to it', () => {
  const g = duel({ hand: ['Obelisk the Tormentor'], m: ['Vorse Raider', 'Sangan', 'Mystic Tomato'] }, { st: ['Solemn Judgment', 'Torrential Tribute', 'Bottomless Trap Hole'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Obelisk the Tormentor')]);
  for (let i = 0; i < 4 && g.prompt.type === 'pick'; i++) E.act(g, [g.prompt.opts[0].key]);
  const s = watch(g, 1, ['Solemn Judgment', 'Torrential Tribute', 'Bottomless Trap Hole'], idleOf(0));
  const on = zone(g, 0, 'm').includes('Obelisk the Tormentor');
  const g2 = duel({ hand: ['Mobius the Frost Monarch'], m: ['Vorse Raider'] }, { st: ['Solemn Judgment', 'Torrential Tribute'] });
  toIdle(g2); E.act(g2, [optKey(g2, 'ns:', 'Mobius the Frost Monarch')]); for (let i = 0; i < 4 && g2.prompt.type !== 'respond'; i++) E.act(g2, dflt(g2));
  const c = watch(g2, 1, ['Solemn Judgment', 'Torrential Tribute'], idleOf(0));
  return { ok: on && !Object.keys(s).length && c['Solemn Judgment'] && c['Torrential Tribute'], msg: `Obelisk on the field: ${on}; B offered: [${Object.keys(s)}] (want none); on a Mobius Tribute Summon: [${Object.keys(c)}] (control, want both)` };
});

// ---- Maryokutai: can be Tributed in the Damage Step ----
report('Maryokutai: negates a Quick-Play Spell activated in the Damage Step', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Rush Recklessly'] }, { m: ['Maryokutai', 'Sangan'] });
  toBattle(g); declare(g, 'Vorse Raider', 'Sangan'); let used = false, inDmg = false, mar = false, marMain = false;
  run(g, g => {
    if (!used && g.prompt.p === 0 && g.prompt.type === 'respond' && g.inDmg && offered(g, 0, 'Rush Recklessly')) { used = true; inDmg = true; return [actKey(g, 'Rush Recklessly')]; }
    if (used && g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); if (o) return [o.key]; }
    if (offered(g, 1, 'Maryokutai')) { mar = true; return ['pass']; } return null;
  }, g => g.phase !== 'battle' || idleOf(0)(g) && used);
  const g2 = duel({ m: ['Vorse Raider'], hand: ['Rush Recklessly'] }, { m: ['Maryokutai'] }); toIdle(g2); E.act(g2, [actKey(g2, 'Rush Recklessly')]);
  run(g2, g => { if (offered(g, 1, 'Maryokutai')) { marMain = true; return ['pass']; } return null; }, idleOf(0));
  return { ok: inDmg && mar && marMain, msg: `Rush Recklessly activated in the Damage Step: ${inDmg}; Maryokutai offered: ${mar} (want true); in Main Phase 1: ${marMain} (control)` };
});

// ---- Manticore of Darkness: a face-down Beast can be sent as the cost ----
report('Manticore of Darkness: a face-down Beast on the field can be sent as its cost', () => {
  const mk = m => { const g = duel({ hand: ['Card Destruction'], m, deckTop: ['Manticore of Darkness', ...filler] }, { hand: ['Mystic Tomato'] }); return g; };
  // put Manticore in the GY this turn: discard it with Card Destruction from hand
  const play = m => { const g = duel({ hand: ['Card Destruction', 'Manticore of Darkness'], m }, { hand: ['Mystic Tomato'] }); toIdle(g); E.act(g, [actKey(g, 'Card Destruction')]); run(g, () => null, idleOf(0)); if (!zone(g, 0, 'gy').includes('Manticore of Darkness')) throw new Error('Manticore not in GY: ' + zone(g, 0, 'gy')); E.act(g, ['end']); let saw = false; run(g, g => { if (offered(g, 0, 'Manticore of Darkness')) { saw = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, idleOf(1)); return saw; };
  const down = play([{ n: 'Vorse Raider', pos: 'set' }]), up = play([{ n: 'Vorse Raider', pos: 'atk' }]);
  return { ok: down && up, msg: `End Phase effect offered with only a face-down Vorse Raider (Beast-Warrior): ${down} (want true); with it face-up: ${up} (control)` };
});

// ---- Lifeforce Harmonizer: answers Caius targeting a DARK monster ----
report('Lifeforce Harmonizer: can negate Caius targeting a DARK monster, not a non-DARK one', () => {
  const t = target => { const g = duel({ hand: ['Caius the Shadow Monarch'], m: ['Mystic Tomato'] }, { hand: ['Lifeforce Harmonizer'], m: ['Sangan', 'Card Trooper'] });
    toIdle(g); E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]); let saw = false;
    run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { const o = g.prompt.opts.find(o => H.name(g, o.u) === target); if (o) return [o.key]; } if (offered(g, 1, 'Lifeforce Harmonizer')) { saw = true; return ['pass']; } return null; }, idleOf(0)); return saw; };
  const dark = t('Sangan'), earth = t('Card Trooper');
  return { ok: dark && !earth, msg: `offered when Caius targets Sangan (DARK): ${dark} (want true); Card Trooper (EARTH): ${earth} (want false)` };
});

// ---- Kuriboh vs Injection Fairy Lily ----
// (Lily attacking a weaker monster, so battle damage is already coming before her effect; against a stronger monster YGOPro's Kuriboh isn't offered until damage exists: noted as a doubt in the findings)
report('Kuriboh: can be chained to Injection Fairy Lily\'s damage calculation effect', () => {
  const g = duel({ m: ['Injection Fairy Lily'] }, { hand: ['Kuriboh'], m: ['Dandylion'] });
  toBattle(g); declare(g, 'Injection Fairy Lily', 'Dandylion'); let lily = false, kuri = false;
  run(g, g => {
    if (offered(g, 0, 'Injection Fairy Lily')) { lily = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Injection Fairy Lily')]; }
    if (offered(g, 1, 'Kuriboh')) { if (lily) { kuri = true; return [actKey(g, 'Kuriboh')]; } return ['pass']; } return null;
  }, g => idleOf(0)(g) && g.phase !== 'battle' || (idleOf(0)(g) && lily));
  return { ok: lily && kuri && g.p[1].lp === 8000, msg: `Lily used: ${lily}; Kuriboh offered after it: ${kuri} (want true); B LP ${g.p[1].lp} (want 8000)` };
});

// ---- Lord of D.: Premature Burial on a Dragon is fine ----
report('Lord of D.: Premature Burial can still revive a Dragon', () => {
  const g = duel({ m: ['Lord of D.'], hand: ['Premature Burial'], gy: ['Luster Dragon'] }, {}); toIdle(g);
  const ok = offered(g, 0, 'Premature Burial'); if (!ok) return { ok: false, msg: 'Premature Burial not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Premature Burial')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'm').includes('Luster Dragon'), msg: `monsters: [${zone(g, 0, 'm')}] (want Luster Dragon)` };
});

// ---- Mind Trust: a face-down monster can be Tributed; Level rounds down ----
report('Mind Trust: Tributing a Set Level 5 monster reaches a Level 2 Tuner but not a Level 3', () => {
  const g = duel({ hand: ['Mind Trust'], m: [{ n: 'Cyber Dragon', pos: 'set' }], gy: ['Krebons', 'Junk Synchron'] }, {}); toIdle(g);
  if (!offered(g, 0, 'Mind Trust')) return { ok: false, msg: 'Mind Trust not offered: ' + H.show(g) };
  E.act(g, [actKey(g, 'Mind Trust')]); const seen = [];
  run(g, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0) { seen.push(...pickOpts(g)); } return null; }, idleOf(0));
  return { ok: zone(g, 0, 'hand').includes('Krebons') && !seen.includes('Junk Synchron'), msg: `pick choices: [${seen}]; hand [${zone(g, 0, 'hand')}] (want Krebons, never Junk Synchron)` };
});

// ---- Level Modulation: needs 2+ cards in the opponent's Deck ----
report('Level Modulation: not activatable when the opponent has 1 card in the Deck', () => {
  const mk = n => { const g = duel({ hand: ['Level Modulation'], gy: ['Armed Dragon LV5'] }, { deckTop: Array(n).fill('Mystic Tomato') }); toIdle(g); return offered(g, 0, 'Level Modulation'); };
  const one = mk(1), ten = mk(10);
  return { ok: !one && ten, msg: `offered with 1 card in B's Deck: ${one} (want false); with 10: ${ten} (control)` };
});

// ---- Morphtronic Magnen: two in Defense Position stop attacks ----
report('Morphtronic Magnen: 2 in Defense Position, the opponent can\'t attack', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Morphtronic Magnen', pos: 'def' }, { n: 'Morphtronic Magnen', pos: 'def' }] });
  toBattle(g); const a = g.prompt.opts.filter(o => /^atk:/.test(o.key)).map(o => o.label);
  return { ok: !a.length, msg: `attacks offered: [${a}] (want none)` };
});

// ---- Mystic Swordsman LV6: only Tribute Set; destroys a Set monster without flipping it ----
report('Mystic Swordsman LV6: can\'t be Normal Summoned face-up, only Set', () => {
  const g = duel({ hand: ['Mystic Swordsman LV6'], m: ['Mystic Tomato'] }, {}); toIdle(g);
  const ns = g.prompt.opts.some(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Mystic Swordsman LV6'), set = g.prompt.opts.some(o => /^set:/.test(o.key) && H.name(g, o.u) === 'Mystic Swordsman LV6');
  return { ok: !ns && set, msg: `Normal Summon offered: ${ns} (want false); Set offered: ${set} (want true)` };
});
report('Mystic Swordsman LV6: a Set Ryko it attacks is destroyed without its FLIP effect', () => {
  const g = duel({ m: ['Mystic Swordsman LV6'] }, { m: [{ n: 'Ryko, Lightsworn Hunter', pos: 'set' }] });
  toBattle(g); declare(g, 'Mystic Swordsman LV6', null); let ryko = false;
  run(g, g => { if (offered(g, 1, 'Ryko, Lightsworn Hunter')) { ryko = true; } return null; }, g => g.phase !== 'battle' || idleOf(0)(g) && !g.p[1].m.some(Boolean));
  const gone = !zone(g, 1, 'm').includes('Ryko, Lightsworn Hunter'), mill = zone(g, 1, 'gy').length;
  return { ok: gone && !ryko && mill <= 1, msg: `Ryko gone: ${gone}; FLIP offered: ${ryko} (want false); B GY [${zone(g, 1, 'gy')}] (want Ryko only)` };
});

console.log(`${good} pass, ${bad} fail`);
if (bad) process.exit(1);
