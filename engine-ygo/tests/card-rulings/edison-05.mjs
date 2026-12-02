// Edison card rulings, batch 05 (play/.audit/edison-rules/batch-05.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-05.md.
//   node play/engine-ygo/tests/card-rulings/edison-05.mjs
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

// Dark Horus: "activates AFTER a Spell Card's activation resolved (starting a new chain)" - not as a chain link in response to the Spell
report('Dark Horus: triggers after the opponent\'s Spell resolves, not in response to it', () => {
  const g = duel({ m: ['Dark Horus'], gy: ['Dark Grepher'] }, { hand: ['Reinforcement of the Army'], deckTop: ['Marauding Captain', ...filler] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Reinforcement of the Army')]);
  let during = false, after = false;
  run(g, g => { if (offered(g, 0, 'Dark Horus')) { if (g.chain.length) during = true; else after = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null; }, idleOf(1));
  return { ok: after && !during, msg: `Horus offered while RotA was on the chain: ${during} (want false); after it resolved: ${after} (want true)` };
});
report('Dark Horus: misses the timing when Chain Link 1 was not the Spell', () => {
  const g = duel({ m: ['Dark Horus'], gy: ['Dark Grepher'] }, { st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Vorse Raider'], hand: ['Mystical Space Typhoon'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Call of the Haunted')]);
  let chained = false, saw = false;
  run(g, g => {
    if (!chained && g.prompt.p === 1 && g.prompt.type === 'respond' && offered(g, 1, 'Mystical Space Typhoon')) { chained = true; return [actKey(g, 'Mystical Space Typhoon')]; }
    if (offered(g, 0, 'Dark Horus')) { saw = true; return g.prompt.type === 'yesno' ? ['n'] : ['pass']; } return null;
  }, idleOf(1));
  return { ok: chained && !saw, msg: `MST chained at CL2: ${chained}; Horus offered: ${saw} (want false)` };
});

// Imperial Iron Wall: cards whose cost or effect would banish can't be activated; chained to Nobleman of Crossout, the monster is destroyed but not banished
report('Imperial Iron Wall: Allure of Darkness and Nobleman of Crossout cannot be activated', () => {
  const g = duel({ hand: ['Allure of Darkness', 'Nobleman of Crossout', 'Dark Grepher'], st: [{ n: 'Imperial Iron Wall', pos: 'up' }] }, { m: [{ n: 'Mystic Tomato', pos: 'set' }] });
  toIdle(g); const a = acts(g, 0);
  const g2 = duel({ hand: ['Allure of Darkness', 'Nobleman of Crossout', 'Dark Grepher'] }, { m: [{ n: 'Mystic Tomato', pos: 'set' }] });
  toIdle(g2); const ctl = acts(g2, 0);
  return { ok: ctl.includes('Allure of Darkness') && ctl.includes('Nobleman of Crossout') && !a.includes('Allure of Darkness') && !a.includes('Nobleman of Crossout'), msg: `with Iron Wall: [${a}]; control without: [${ctl}] (want Allure and Nobleman only in control)` };
});
report('Imperial Iron Wall: Bottomless Trap Hole cannot be activated', () => {
  const g = duel({ hand: ['Vorse Raider'], st: [{ n: 'Imperial Iron Wall', pos: 'up' }] }, { st: ['Bottomless Trap Hole', 'Trap Hole'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  let bth = false, th = false; run(g, g => { if (offered(g, 1, 'Bottomless Trap Hole')) bth = true; if (offered(g, 1, 'Trap Hole')) th = true; return null; }, idleOf(0));
  return { ok: th && !bth, msg: `Trap Hole offered: ${th} (control, want true); Bottomless offered: ${bth} (want false)` };
});
report('Imperial Iron Wall chained to Nobleman of Crossout: target destroyed, not banished', () => {
  const g = duel({ hand: ['Nobleman of Crossout'] }, { m: [{ n: 'Mystic Tomato', pos: 'set' }], st: ['Imperial Iron Wall'] });
  toIdle(g); E.act(g, [actKey(g, 'Nobleman of Crossout')]);
  let iw = false; run(g, g => { if (!iw && offered(g, 1, 'Imperial Iron Wall') && g.chain.length) { iw = true; return [actKey(g, 'Imperial Iron Wall')]; } return null; }, idleOf(0));
  return { ok: iw && zone(g, 1, 'gy').includes('Mystic Tomato') && !zone(g, 1, 'ban').includes('Mystic Tomato'), msg: `Iron Wall chained ${iw}; B GY [${zone(g, 1, 'gy')}], banished [${zone(g, 1, 'ban')}] (want Tomato in GY)` };
});

// Ancient Gear Beast: while it attacks the opponent can't activate Spells/Traps (from attack declaration); a monster it destroys has its effects negated (Mystic Tomato)
report('Ancient Gear Beast attacks: Mirror Force cannot be activated', () => {
  const g = duel({ m: ['Ancient Gear Beast'] }, { m: ['Vorse Raider'], st: ['Mirror Force'] });
  const c = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], st: ['Mirror Force'] });
  toBattle(c); declare(c, 'Vorse Raider'); let ctl = false; run(c, g => { if (offered(g, 1, 'Mirror Force')) ctl = true; return null; }, g => ctl || idleOf(0)(g));
  toBattle(g); declare(g, 'Ancient Gear Beast'); let mf = false; run(g, g => { if (offered(g, 1, 'Mirror Force')) mf = true; return null; }, idleOf(0));
  return { ok: ctl && !mf, msg: `control (Vorse attacks) Mirror offered ${ctl}; AGB attacks, Mirror offered ${mf} (want false)` };
});
report('Ancient Gear Beast destroys Mystic Tomato: its trigger is negated', () => {
  const g = duel({ m: ['Ancient Gear Beast'] }, { m: ['Mystic Tomato'] });
  toBattle(g); declare(g, 'Ancient Gear Beast'); let t = false;
  run(g, g => { if (offered(g, 1, 'Mystic Tomato')) { t = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Mystic Tomato')]; } return null; }, idleOf(0));
  const tomatoes = zone(g, 1, 'm').filter(n => n === 'Mystic Tomato').length;
  return { ok: tomatoes === 0, msg: `Tomato trigger offered ${t} (accepted if so), Tomatoes Special Summoned ${tomatoes} (want 0)` };
});

// Legendary Jujitsu Master: returns the attacker to the top of the Deck even if Jujitsu itself was destroyed
report('Legendary Jujitsu Master destroyed in Defense Position still returns the attacker to the Deck top', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Legendary Jujitsu Master', pos: 'def' }] });
  toBattle(g); declare(g, 'Vorse Raider'); run(g, () => null, idleOf(0));
  const top = g.p[0].deck.length ? E.name(g.p[0].deck[g.p[0].deck.length - 1]) + '/' + E.name(g.p[0].deck[0]) : '';
  return { ok: zone(g, 1, 'gy').includes('Legendary Jujitsu Master') && !zone(g, 0, 'm').includes('Vorse Raider') && g.p[0].deck.some(c => E.name(c) === 'Vorse Raider'), msg: `Jujitsu in GY ${zone(g, 1, 'gy').includes('Legendary Jujitsu Master')}; A field [${zone(g, 0, 'm')}]; Vorse in A Deck ${g.p[0].deck.some(c => E.name(c) === 'Vorse Raider')} (deck ends ${top})` };
});

// Drillroid: the face-down Defense monster is flipped first, so its Flip Effect still activates
report('Drillroid attacks a Set Man-Eater Bug: the Flip Effect still activates', () => {
  const g = duel({ m: ['Drillroid', 'Vorse Raider'] }, { m: [{ n: 'Man-Eater Bug', pos: 'set' }] });
  toBattle(g); declare(g, 'Drillroid'); let flip = false;
  const seen = run(g, g => { if (g.chain.some(l => E.name(l.c) === 'Man-Eater Bug')) flip = true; return null; }, idleOf(0));
  return { ok: flip && zone(g, 1, 'gy').includes('Man-Eater Bug'), msg: `Man-Eater Bug effect on a chain ${flip} (want true); B GY [${zone(g, 1, 'gy')}]; A GY [${zone(g, 0, 'gy')}]` };
});

// Gigaplant (Gemini): its effect doesn't target, so Necrovalley doesn't stop it
report('Gigaplant under Necrovalley: Special Summon from the Graveyard still works', () => {
  const g = duel({ m: ['Gigaplant'], gy: ['Gigaplant'], fz: 'Necrovalley', hand: [] }, {});
  toIdle(g); const gem = g.prompt.opts.find(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Gigaplant') || g.prompt.opts.find(o => H.name(g, o.u) === 'Gigaplant' && /Summon/i.test(o.label));
  if (!gem) return { ok: false, msg: 'no Gemini Summon: ' + H.show(g) };
  E.act(g, [gem.key]); run(g, () => null, idleOf(0));
  E.act(g, [actKey(g, 'Gigaplant')]); run(g, g => g.prompt.type === 'pick' ? [g.prompt.opts.find(o => g.p[0].gy.some(c => c.u === o.u))?.key || g.prompt.opts[0].key] : null, idleOf(0));
  const n = zone(g, 0, 'm').filter(x => x === 'Gigaplant').length;
  return { ok: n === 2, msg: `Gigaplants on A's field ${n} (want 2); A GY [${zone(g, 0, 'gy')}]` };
});

// Fiendish Chain: can't target a Gemini monster that is being treated as a Normal Monster
report('Fiendish Chain cannot target an un-Gemini-Summoned Gigaplant', () => {
  const g = duel({ st: ['Fiendish Chain'] }, { m: ['Gigaplant', 'Mystic Tomato'] }, 1);
  toIdle(g, 1); E.act(g, ['end']);
  const seen = run(g, g => offered(g, 0, 'Fiendish Chain') ? [actKey(g, 'Fiendish Chain')] : null, g => g.prompt.type === 'pick' && g.prompt.p === 0, 30);
  if (!g.prompt || g.prompt.type !== 'pick') return { ok: false, msg: 'never got to pick a Fiendish Chain target: ' + seen.slice(-3).join(' / ') };
  const names = g.prompt.opts.map(o => H.name(g, o.u));
  return { ok: names.includes('Mystic Tomato') && !names.includes('Gigaplant'), msg: `targets offered [${names}] (want Tomato, not Gigaplant)` };
});

// Imperial Custom: Heavy Storm destroys Custom, other face-up Continuous Traps stay
report('Imperial Custom vs Heavy Storm: Custom destroyed, Gravity Bind stays', () => {
  const g = duel({ hand: ['Heavy Storm'] }, { st: [{ n: 'Imperial Custom', pos: 'up' }, { n: 'Gravity Bind', pos: 'up' }] });
  toIdle(g); E.act(g, [actKey(g, 'Heavy Storm')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Imperial Custom') && zone(g, 1, 'st').includes('Gravity Bind'), msg: `B GY [${zone(g, 1, 'gy')}], B S/T [${zone(g, 1, 'st')}]` };
});

// Gravity Bind activated after a Level 4+ attack is declared: the attack stops
report('Gravity Bind chained to an attack declaration stops the attack', () => {
  const g = duel({ m: ['Vorse Raider'] }, { st: ['Gravity Bind'] });
  toBattle(g); declare(g, 'Vorse Raider'); let gb = false;
  run(g, g => { if (!gb && offered(g, 1, 'Gravity Bind')) { gb = true; return [actKey(g, 'Gravity Bind')]; } return null; }, idleOf(0));
  return { ok: gb && g.p[1].lp === 8000, msg: `Gravity Bind used ${gb}; B LP ${g.p[1].lp} (want 8000)` };
});

// Uria: Spells and Traps can't be activated in response to its destroy effect
report('Uria\'s destroy effect: the opponent cannot chain Call of the Haunted', () => {
  const g = duel({ m: ['Uria, Lord of Searing Flames'], hand: ['Mystic Tomato'] }, { st: ['Call of the Haunted', 'Mirror Force'], gy: ['Vorse Raider'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  let ctl = false; run(g, g => { if (offered(g, 1, 'Call of the Haunted')) ctl = true; return null; }, idleOf(0));
  E.act(g, [actKey(g, 'Uria, Lord of Searing Flames')]);
  if (g.prompt.type === 'pick') { const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Mirror Force') || g.prompt.opts[0]; E.act(g, [o.key]); }
  let call = false; run(g, g => { if (offered(g, 1, 'Call of the Haunted') && g.chain.some(l => E.name(l.c) === 'Uria, Lord of Searing Flames')) call = true; return null; }, idleOf(0));
  return { ok: ctl && !call, msg: `control (after a summon) Call offered ${ctl}; in response to Uria ${call} (want false); B GY [${zone(g, 1, 'gy')}]` };
});

// Kuraz: drawing for destroyed cards is optional; Kuraz can't attack the turn it's Summoned
report('Kuraz: the opponent may decline the draw; Kuraz cannot attack that turn', () => {
  const g = duel({ hand: ['Kuraz the Light Monarch'], m: ['Mystic Tomato'] }, { m: ['Vorse Raider', 'Dark Grepher'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Kuraz the Light Monarch')]);
  let asked = false, used = false;
  run(g, g => {
    const P = g.prompt;
    if (P.type === 'pick' && P.p === 0 && /Tomato/.test(P.text || '') ) return null;
    if (P.type === 'pick' && P.p === 0 && P.opts.some(o => H.name(g, o.u) === 'Vorse Raider')) return P.opts.filter(o => g.p[1].m.some(c => c && c.u === o.u)).slice(0, 2).map(o => o.key);
    if (P.type === 'yesno' && P.p === 0 && !used && /Kuraz|activate|effect/i.test(P.text || '')) { used = true; return ['y']; }
    if (P.type === 'respond' && P.p === 0 && !used && offered(g, 0, 'Kuraz the Light Monarch')) { used = true; return [actKey(g, 'Kuraz the Light Monarch')]; }
    if (P.type === 'yesno' && P.p === 1) { asked = true; return ['n']; }
    return null;
  }, idleOf(0));
  const hand1 = g.p[1].hand.length, destroyed = zone(g, 1, 'gy').length;
  H.pick(g, /Battle/, 0); toIdle(g);
  const canAtk = g.prompt.opts.some(o => o.key.startsWith('atk:') && H.name(g, o.u) === 'Kuraz the Light Monarch');
  return { ok: destroyed === 2 && asked && hand1 === 0 && !canAtk, msg: `B cards destroyed ${destroyed}; B asked to draw ${asked}; B hand after declining ${hand1}; Kuraz attack offered ${canAtk} (want 2, true, 0, false)` };
});

// Supervise: when it goes to the GY with its Gemini, it can Special Summon that Gemini
report('Supervise: Gigaplant and Supervise both leave together, Gigaplant comes back', () => {
  const g = duel({ m: ['Gigaplant'], hand: ['Supervise', 'Dark Hole'] }, {});
  toIdle(g); E.act(g, [actKey(g, 'Supervise')]); run(g, () => null, idleOf(0));
  if (!zone(g, 0, 'st').includes('Supervise')) return { ok: false, msg: 'Supervise not equipped: ' + H.show(g) };
  E.act(g, [actKey(g, 'Dark Hole')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 0, 'm').includes('Gigaplant'), msg: `A field [${zone(g, 0, 'm')}], A GY [${zone(g, 0, 'gy')}] (want Gigaplant back)` };
});

// Black Garden: Flip Summons don't trigger it; Normal Summons do
report('Black Garden: Normal Summon halves ATK and gives a Rose Token, Flip Summon does not', () => {
  const g = duel({ hand: ['Vorse Raider'], m: [{ n: 'Dark Grepher', pos: 'set' }] }, { fz: 'Black Garden' });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  run(g, () => null, idleOf(0));
  const vr = g.p[0].m.find(c => c && E.name(c) === 'Vorse Raider'); const atk = vr ? E.atk ? E.atk(g, vr) : vr.atk : null;
  const tokensAfterNS = g.p[1].m.filter(Boolean).length;
  const flip = g.prompt.opts.find(o => /^flip:/.test(o.key) && H.name(g, o.u) === 'Dark Grepher');
  if (!flip) return { ok: false, msg: 'no Flip Summon for Dark Grepher: ' + H.show(g) };
  E.act(g, [flip.key]); run(g, () => null, idleOf(0));
  const tokensAfterFlip = g.p[1].m.filter(Boolean).length;
  return { ok: tokensAfterNS === 1 && tokensAfterFlip === 1, msg: `Rose Tokens on B's side after NS ${tokensAfterNS} (want 1), after Flip Summon ${tokensAfterFlip} (want 1); Vorse ATK ${atk}` };
});

// Anti-Spell Fragrance: Spells must be Set first and can't be activated until the next turn; discarding a Spell for a cost is still fine
report('Anti-Spell Fragrance: a Spell in hand can\'t be activated, and a Spell Set this turn can\'t be either', () => {
  const g = duel({ hand: ['Dark Hole'] }, { st: [{ n: 'Anti-Spell Fragrance', pos: 'up' }], m: ['Vorse Raider'] });
  toIdle(g); const fromHand = offered(g, 0, 'Dark Hole');
  const set = g.prompt.opts.find(o => /^set/.test(o.key) && H.name(g, o.u) === 'Dark Hole');
  if (!set) return { ok: false, msg: 'cannot Set Dark Hole: ' + H.show(g) };
  E.act(g, [set.key]); run(g, () => null, idleOf(0));
  const setTurn = offered(g, 0, 'Dark Hole');
  return { ok: !fromHand && !setTurn, msg: `from hand ${fromHand}, Set this turn ${setTurn} (want both false)` };
});

// Eradicator Epidemic Virus: Set Traps destroyed now, and a Trap the opponent draws in their Draw Phase is destroyed
report('Eradicator Epidemic Virus: destroys the opponent\'s Set Trap and a Trap they draw', () => {
  const g = duel({ m: ['Dark Armed Dragon'], st: ['Eradicator Epidemic Virus'] }, { st: ['Mirror Force'], deckTop: ['Sakuretsu Armor', ...filler] });
  toIdle(g); E.act(g, [actKey(g, 'Eradicator Epidemic Virus')]);
  const seen = run(g, g => { const P = g.prompt; if (P.p === 0 && (P.type === 'choose' || P.type === 'pick')) { if (P.type === 'choose') return [P.opts[1].key]; } return null; }, idleOf(0));
  const mfGone = zone(g, 1, 'gy').includes('Mirror Force');
  E.act(g, ['end']); run(g, () => null, g => g.turnNo >= 2 && g.prompt && g.prompt.p === 1 && g.prompt.type === 'idle');
  const drawn = g.p[1].hand.map(c => E.name(c));
  return { ok: mfGone && zone(g, 1, 'gy').includes('Sakuretsu Armor') && !drawn.includes('Sakuretsu Armor'), msg: `Mirror Force destroyed ${mfGone}; B hand [${drawn}], B GY [${zone(g, 1, 'gy')}] (want Sakuretsu destroyed); A GY [${zone(g, 0, 'gy')}]` };
});

// Ultimate Offering: the extra Summon doesn't use your Normal Summon and Solemn Judgment can't negate it
report('Ultimate Offering: extra Normal Summon after the normal one; Solemn Judgment not offered on it', () => {
  const g = duel({ hand: ['Mystic Tomato', 'Vorse Raider'], st: ['Ultimate Offering'] }, { st: ['Solemn Judgment'] });
  toIdle(g); E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]); if (g.prompt && g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]);
  let ctl = false; run(g, g => { if (offered(g, 1, 'Solemn Judgment')) { ctl = true; } return null; }, idleOf(0));
  E.act(g, [actKey(g, 'Ultimate Offering')]); run(g, () => null, idleOf(0));
  E.act(g, [actKey(g, 'Ultimate Offering')]);
  let sj = false;
  run(g, g => { const P = g.prompt; if (P.p === 0 && (P.type === 'pick' || P.type === 'choose')) { const o = P.opts.find(o => H.name(g, o.u) === 'Vorse Raider') || P.opts.find(o => /summon/i.test(o.label || '') && !/set/i.test(o.label || '')); if (o) return [o.key]; } if (offered(g, 1, 'Solemn Judgment')) sj = true; return null; }, idleOf(0));
  return { ok: ctl && !sj && zone(g, 0, 'm').includes('Vorse Raider') && g.p[0].lp === 7500, msg: `control Solemn on the Normal Summon ${ctl}; Solemn on the Offering Summon ${sj} (want false); A field [${zone(g, 0, 'm')}], A LP ${g.p[0].lp} (want 7500)` };
});

// Mausoleum of the Emperor: pay 1000 to Normal Summon a Level 5-6 without Tributes, and it is the Normal Summon for the turn
report('Mausoleum of the Emperor: Level 5 for 1000 LP with no Tribute, and it is the Normal Summon for the turn', () => {
  const g = duel({ hand: ['Cyber Dragon', 'Mystic Tomato'], fz: 'Mausoleum of the Emperor' }, { m: ['Vorse Raider'] });
  toIdle(g); const mz = g.prompt.opts.find(o => /^a:/.test(o.key) && /these effects/.test(o.label || '')); if (!mz) return { ok: false, msg: 'Mausoleum effect not offered: ' + H.show(g) }; E.act(g, [mz.key]);   // the Field Spell isn't in H.name's zones
  run(g, g => { const P = g.prompt; if (P.p === 0 && P.type === 'pick') { const o = P.opts.find(o => H.name(g, o.u) === 'Cyber Dragon'); if (o) return [o.key]; } return null; }, idleOf(0));
  const second = g.prompt.opts.some(o => /^ns:/.test(o.key) && H.name(g, o.u) === 'Mystic Tomato');
  return { ok: zone(g, 0, 'm').includes('Cyber Dragon') && g.p[0].lp === 7000 && !second, msg: `A field [${zone(g, 0, 'm')}], LP ${g.p[0].lp} (want 7000); second Normal Summon offered ${second} (want false)` };
});

console.log(`${good} passed, ${bad} failed`);
if (bad) process.exit(1);
