// Edison card rulings, batch 09 (play/.audit/edison-rules/batch-09.json, edisonformat.com Individual Card Rulings).
// Only the rulings where today's YGOPro scripts could plausibly play differently get a scenario here; findings in play/.audit/edison-rules/findings-09.md.
//   node play/engine-ygo/tests/card-rulings/edison-09.mjs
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
const pickName = (g, ...ns) => { const ks = ns.map(n => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); return o.key; }); E.act(g, ks); };
const zone = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const pickPolicy = (p, ...ns) => g => { const P = g.prompt; if (P.p === p && P.type === 'pick') { const o = P.opts.find(o => ns.includes(H.name(g, o.u))); if (o) return [o.key]; } return null; };

// Charm of Shabti: "You can activate the effect of Charm of Shabti during the Damage Step."
report('Charm of Shabti: can be activated in the Damage Step', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: "Gravekeeper's Spy", pos: 'atk' }], hand: ['Charm of Shabti'] });
  toBattle(g); declare(g, 'Vorse Raider', "Gravekeeper's Spy");
  let inBattleStep = false, inDmg = false;
  run(g, g => { if (offered(g, 1, 'Charm of Shabti')) { if (g.inDmg) inDmg = true; else inBattleStep = true; } return null; }, idleOf(0));
  return { ok: inDmg, msg: `Charm offered in the Battle Step: ${inBattleStep} (control); in the Damage Step: ${inDmg} (want true)` };
});

// Curse of Royal: can be chained to Magic Jammer / Seven Tools / Solemn Judgment (they destroy exactly 1 Spell/Trap), not to Heavy Storm
report('Curse of Royal: offered against MST (control) and against Magic Jammer', () => {
  const g = duel({ st: ['Curse of Royal'], hand: ['Mystic Tomato'] }, { hand: ['Mystical Space Typhoon'] }, 1);
  toIdle(g, 1); E.act(g, [actKey(g, 'Mystical Space Typhoon')]);
  let ctl = false; run(g, g => { const P = g.prompt; if (P.p === 1 && P.type === 'pick') { const o = P.opts.find(o => H.name(g, o.u) === 'Curse of Royal'); if (o) return [o.key]; } if (offered(g, 0, 'Curse of Royal')) ctl = true; return null; }, idleOf(1));
  const g2 = duel({ hand: ['Reinforcement of the Army'], deckTop: ['Marauding Captain', ...filler] }, { st: ['Magic Jammer', 'Curse of Royal'], hand: ['Mystic Tomato', 'Mystic Tomato'] });
  toIdle(g2); E.act(g2, [actKey(g2, 'Reinforcement of the Army')]);
  let jam = false, cur = false;
  run(g2, g => { if (!jam && offered(g, 1, 'Magic Jammer')) { jam = true; return [actKey(g, 'Magic Jammer')]; } if (jam && g.prompt.p === 1 && g.chain.length >= 2 && offered(g, 1, 'Curse of Royal')) cur = true; return null; }, idleOf(0));
  // A is the one who would chain Curse of Royal to the Jammer: give A the Curse instead
  const g3 = duel({ hand: ['Reinforcement of the Army'], st: ['Curse of Royal'], deckTop: ['Marauding Captain', ...filler] }, { st: ['Magic Jammer'], hand: ['Mystic Tomato'] });
  toIdle(g3); E.act(g3, [actKey(g3, 'Reinforcement of the Army')]);
  let jam3 = false, cur3 = false;
  run(g3, g => { if (!jam3 && offered(g, 1, 'Magic Jammer')) { jam3 = true; return [actKey(g, 'Magic Jammer')]; } if (jam3 && offered(g, 0, 'Curse of Royal')) cur3 = true; return null; }, idleOf(0));
  return { ok: ctl && jam3 && cur3, msg: `Curse offered vs MST: ${ctl} (control, want true); Magic Jammer chained: ${jam3}; Curse offered vs Magic Jammer: ${cur3} (want true)` };
});

// Cyber Blader: with exactly 3 opposing monsters it only negates effects that activate or are active on the field; Sangan's Graveyard effect is not negated
report('Cyber Blader: Sangan destroyed (opponent left with 3 monsters) still searches', () => {
  const g = duel({ m: ['Cyber Blader'] }, { m: [{ n: 'Sangan', pos: 'atk' }, { n: 'Mystic Tomato', pos: 'def' }, { n: 'Mystic Tomato', pos: 'def' }, { n: 'Mystic Tomato', pos: 'def' }], deckTop: ['Marauding Captain', ...filler] });
  toBattle(g); declare(g, 'Cyber Blader', 'Sangan');
  const hand0 = g.p[1].hand.length; let saw = false;
  run(g, g => { if (offered(g, 1, 'Sangan')) { saw = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Sangan')]; } return pickPolicy(1, 'Marauding Captain')(g); }, idleOf(0));
  saw = saw || g.log.some(l => /activated Sangan/.test(l)); // Sangan is a mandatory trigger: it activates without being offered
  return { ok: saw && g.p[1].hand.length > hand0, msg: `Sangan activated: ${saw}; B hand ${hand0} -> ${g.p[1].hand.length} [${zone(g, 1, 'hand')}] (want +1); log tail: ${g.log.slice(-4).join(' | ')}` };
});

// By Order of the Emperor: with 2 face-up copies only 1 can be chained to the same summon effect
report('By Order of the Emperor: 2 face-up copies, only 1 can chain to the same effect', () => {
  const g = duel({ st: [{ n: 'By Order of the Emperor', pos: 'up' }, { n: 'By Order of the Emperor', pos: 'up' }] }, { hand: ['Marauding Captain', 'Marauding Captain'] }, 1);
  toIdle(g, 1); E.act(g, [optKey(g, 'ns:', 'Marauding Captain')]); if (g.prompt && g.prompt.type === 'choose' && g.prompt.p === 1) E.act(g, [g.prompt.opts[0].key]);
  let first = false, second = false;
  run(g, g => { if (g.prompt.p === 1 && g.prompt.type === 'yesno') return ['y']; if (offered(g, 0, 'By Order of the Emperor')) { if (!first) { first = true; return [actKey(g, 'By Order of the Emperor')]; } second = true; } return null; }, idleOf(1));
  return { ok: first && !second, msg: `first copy chained: ${first} (want true); second copy offered after it: ${second} (want false)` };
});

// Banisher of the Light: destroyed together with other monsters, all of them (Banisher too) go to the Graveyard
report('Banisher of the Light: destroyed together with others by Dark Hole, all go to the Graveyard', () => {
  const g = duel({ hand: ['Dark Hole'] }, { m: ['Banisher of the Light', 'Vorse Raider'] });
  toIdle(g); E.act(g, [actKey(g, 'Dark Hole')]); run(g, () => null, idleOf(0));
  return { ok: zone(g, 1, 'gy').includes('Banisher of the Light') && zone(g, 1, 'gy').includes('Vorse Raider'), msg: `B GY [${zone(g, 1, 'gy')}], B banished [${zone(g, 1, 'ban')}] (want both in GY)` };
});

// Barrel Behind the Door vs Ring of Destruction: the opponent takes both halves of the damage
report('Barrel Behind the Door vs Ring of Destruction: opponent takes all the damage', () => {
  const g = duel({ m: ['Vorse Raider'], st: ['Barrel Behind the Door'] }, { st: ['Ring of Destruction'] });
  toIdle(g); E.act(g, ['end']);
  let rod = false;
  run(g, g => { if (!rod && offered(g, 1, 'Ring of Destruction')) { rod = true; return [actKey(g, 'Ring of Destruction')]; } if (rod && offered(g, 0, 'Barrel Behind the Door')) return [actKey(g, 'Barrel Behind the Door')]; return null; }, idleOf(1));
  return { ok: rod && g.p[0].lp === 8000 && g.p[1].lp === 8000 - 3800, msg: `Ring used ${rod}; A LP ${g.p[0].lp} (want 8000), B LP ${g.p[1].lp} (want 4200)` };
});

// Bone Temple Block: can still be activated when the opponent can't Special Summon (Scapegoat); then only you Summon
report('Bone Temple Block: activatable after the opponent used Scapegoat this turn', () => {
  const g = duel({ hand: ['Mystic Tomato', 'Mystic Tomato'], st: ['Bone Temple Block'], gy: ['Vorse Raider'] }, { st: ['Scapegoat'], gy: ['Sangan'] }); // 2 in hand: one is Normal Summoned, the other pays the discard
  toIdle(g); const ctl = offered(g, 0, 'Bone Temple Block');
  E.act(g, [optKey(g, 'ns:', 'Mystic Tomato')]); if (g.prompt && g.prompt.type === 'choose' && g.prompt.p === 0) E.act(g, [g.prompt.opts[0].key]);
  let sg = false; run(g, g => { if (!sg && offered(g, 1, 'Scapegoat')) { sg = true; return [actKey(g, 'Scapegoat')]; } return null; }, idleOf(0));
  const after = sg && offered(g, 0, 'Bone Temple Block');
  // zone control: the opponent already has 4 monsters (as after Scapegoat) but no Summon ban
  const g2 = duel({ hand: ['Mystic Tomato'], st: ['Bone Temple Block'], gy: ['Vorse Raider'] }, { m: filler.slice(0, 4).map(n => ({ n, pos: 'def' })), gy: ['Sangan'] });
  toIdle(g2); const ctl2 = offered(g2, 0, 'Bone Temple Block');
  return { ok: ctl && ctl2 && sg && after, msg: `offered normally: ${ctl}, with 4 opposing monsters: ${ctl2} (controls); Scapegoat used: ${sg}; offered after Scapegoat: ${after} (want true)` };
});

// Behemoth: Tribute Set with 1 Tribute, then flipped face-up: it only has 2000 ATK
report('Behemoth: Tribute Set with 1 Tribute, Flip Summoned next turn has 2000 ATK', () => {
  const g = duel({ hand: ['Behemoth the King of All Animals'], m: ['Mystic Tomato'] }, {});
  toIdle(g); const set = g.prompt.opts.filter(o => o.key.startsWith('set:') && H.name(g, o.u) === 'Behemoth the King of All Animals');
  if (!set.length) return { ok: false, msg: 'no Set option: ' + H.show(g) };
  E.act(g, [set[0].key]); run(g, g => { const P = g.prompt; if (P.type === 'choose' && P.p === 0) { const o = P.opts.find(o => /1|one/i.test(o.label || '')); if (o) return [o.key]; } return pickPolicy(0, 'Mystic Tomato')(g); }, idleOf(0));
  const tomatoGone = !zone(g, 0, 'm').includes('Mystic Tomato');
  E.act(g, ['end']); toIdle(g, 1); E.act(g, ['end']); toIdle(g, 0);
  const fs = g.prompt.opts.find(o => o.key.startsWith('flip:') && H.name(g, o.u) === 'Behemoth the King of All Animals');
  if (!fs) return { ok: false, msg: 'no Flip Summon: ' + H.show(g) };
  E.act(g, [fs.key]); run(g, () => null, idleOf(0));
  const b = H.find(g, 0, 'm', 'Behemoth the King of All Animals'); const atk = b && E.atk(g, b);
  return { ok: tomatoGone && atk === 2000, msg: `1 Tribute used: ${tomatoGone}; ATK after flip ${atk} (want 2000)` };
});

// Brain Jacker: attacked face-down and destroyed by battle, its effect doesn't activate
report('Brain Jacker: destroyed by battle face-down, Flip effect does not activate', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Brain Jacker', pos: 'set' }] });
  toBattle(g); declare(g, 'Vorse Raider');
  const seen = run(g, () => null, idleOf(0));
  const act = g.log.some(l => /Brain Jacker/.test(l) && /activat/i.test(l));
  return { ok: !act && zone(g, 1, 'gy').includes('Brain Jacker'), msg: `Brain Jacker GY: ${zone(g, 1, 'gy')}; activation in log: ${act} (want false); ${g.log.filter(l => /Brain Jacker/.test(l)).join(' | ')}` };
});

// Chimera: destroyed by Cyber Jar's Flip effect it misses the timing
report('Chimera the Flying Mythical Beast: destroyed by Cyber Jar misses the timing', () => {
  const g = duel({ m: ['Chimera the Flying Mythical Beast'], gy: ['Berfomet'] }, { m: [{ n: 'Cyber Jar', pos: 'set' }] });
  toBattle(g); declare(g, 'Chimera the Flying Mythical Beast');
  let saw = false; run(g, g => { if (offered(g, 0, 'Chimera the Flying Mythical Beast')) { saw = true; return g.prompt.type === 'yesno' ? ['y'] : [actKey(g, 'Chimera the Flying Mythical Beast')]; } return null; }, g => idleOf(0)(g) || (g.prompt && g.prompt.type === 'idle' && g.prompt.p === 1), 200);
  return { ok: !saw && zone(g, 0, 'gy').includes('Chimera the Flying Mythical Beast'), msg: `Chimera's effect offered: ${saw} (want false); A GY [${zone(g, 0, 'gy')}]` };
});

console.log(`${good} passed, ${bad} failed`);
if (bad) process.exit(1);
