// Edison rules compendium, battle rulings (edisonformat.net/rules/compendium, 2026-12-01): attack declaration windows, replays,
// what can be activated in the Damage Step, and the order of battle triggers (Damage Substep 7, SEGOC).
//   node play/engine-ygo/tests/edison-compendium-battle.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
// names of the cards player p may activate at this prompt (respond / idle), or the yes/no question's text
const acts = (g, p) => { const P = g.prompt; if (!P || P.p !== p) return []; if (P.type === 'yesno') return [P.text || '']; if (P.type !== 'respond' && P.type !== 'idle') return []; return P.opts.filter(o => o.kind === 'act' || /^a:/.test(o.key)).map(o => H.name(g, o.u)); };
const offered = (g, p, n) => acts(g, p).some(x => x === n || (g.prompt.type === 'yesno' && x.includes(n)));
const actKey = (g, n) => g.prompt.opts.find(o => (o.kind === 'act' || /^a:/.test(o.key)) && H.name(g, o.u) === n).key;
const dflt = g => { const p = g.prompt; if (p.type === 'respond') return ['pass']; if (p.type === 'yesno') return ['n']; if (p.type === 'pick') return p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key); return [p.opts[0].key]; };
// go to the Battle Phase and declare an attack (attacker name, target name or null for the only target)
const toBattle = g => { H.passUntil(g, p => p.type === 'idle' && p.p === 0); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle' && p.p === 0); };
const declare = (g, a, t) => {
  const o = g.prompt.opts.find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (!t || (o.label || '').includes(t)));
  if (!o) throw new Error(`no attack ${a} -> ${t}: ` + H.show(g)); E.act(g, [o.key]);
  if (g.prompt && g.prompt.type === 'pick' && t) { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); }
};
// answer prompts with policy(g) (an answer or null for the default) until stop(g); returns the windows seen: {p, type, text, inDmg, acts}
const run = (g, policy, stop, n = 60) => { const seen = []; for (let i = 0; i < n && g.prompt && !stop(g); i++) { const P = g.prompt; seen.push({ p: P.p, type: P.type, text: P.text || '', inDmg: !!g.inDmg, inBattle: !!g.inBattle, acts: acts(g, P.p) }); E.act(g, policy(g) || dflt(g)); } return seen; };
const backToIdle = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const fmt = seen => seen.map(s => `p${s.p}${s.inDmg ? '/DS' : ''}${s.inBattle ? '/calc+' : ''}:${s.type}[${s.acts.join(',')}]`).join(' ');
const gy = (g, p) => g.p[p].gy.map(c => E.name(c));

// 1. One chain answers an attack declaration; Skill Drain can still come later in the Battle Step, Dimensional Prison can't
report('1a. Attack declaration: Dimensional Prison offered (control)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], st: ['Dimensional Prison', 'Skill Drain'] });
  toBattle(g); declare(g, 'Vorse Raider');
  const seen = run(g, () => null, g => offered(g, 1, 'Dimensional Prison') || backToIdle(g));
  return { ok: offered(g, 1, 'Dimensional Prison'), msg: `B offered Prison at the attack: ${offered(g, 1, 'Dimensional Prison')} (want true); ${fmt(seen)}` };
});
report('1b. Nobody responds to the attack: Skill Drain still offered later in the Battle Step, Prison not', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], st: ['Dimensional Prison', 'Skill Drain'] });
  toBattle(g); declare(g, 'Vorse Raider');
  // pass the attack declaration window (B's first window that offers Prison), then watch every window before the Damage Step
  let passedDecl = false; const later = [];
  const seen = run(g, g => { if (!passedDecl && offered(g, 1, 'Dimensional Prison')) { passedDecl = true; return ['pass']; } if (passedDecl && g.prompt.p === 1 && !g.inDmg) later.push(acts(g, 1)); return null; }, g => g.inDmg || backToIdle(g));
  const sd = later.some(a => a.includes('Skill Drain')), dp = later.some(a => a.includes('Dimensional Prison'));
  return { ok: passedDecl && sd && !dp, msg: `declaration window seen ${passedDecl}; later Battle Step windows for B: ${JSON.stringify(later)}; Skill Drain ${sd} (want true), Prison ${dp} (want false)` };
});
report('1c. B answers the attack with Skill Drain: after that chain, Dimensional Prison is not offered', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], st: ['Dimensional Prison', 'Skill Drain'] });
  toBattle(g); declare(g, 'Vorse Raider');
  let used = false, after = false, saw = [];
  run(g, g => { if (!used && offered(g, 1, 'Skill Drain') && offered(g, 1, 'Dimensional Prison')) { used = true; return [actKey(g, 'Skill Drain')]; } if (used && g.prompt.p === 1 && !g.chain.length) { after = true; saw.push(acts(g, 1)); } return null; }, g => g.inDmg || backToIdle(g));
  const sdUp = g.p[1].st.some(c => c && E.name(c) === 'Skill Drain');
  const dp = saw.some(a => a.includes('Dimensional Prison'));
  return { ok: used && sdUp && !dp, msg: `Skill Drain activated ${used}, on the field ${sdUp}; B's windows after the chain ${JSON.stringify(saw)}; Prison offered ${dp} (want false)` };
});

// 2. Replays
// B answers the first attack (on Mystic Tomato) with Compulsory Evacuation Device on its own Tomato; A then replays
// declare the replay into target t (handles an attack option, a yes/no "attack again?" or a target pick)
const doReplay = (g, a, t) => {
  for (let i = 0; i < 6 && g.prompt && g.prompt.p === 0; i++) {
    const P = g.prompt;
    const o = (P.opts || []).find(o => o.key.startsWith('atk:') && H.name(g, o.u) === a && (o.label || '').includes(t));
    if (o) { E.act(g, [o.key]); if (g.prompt && g.prompt.type === 'pick') { const x = g.prompt.opts.find(o => H.name(g, o.u) === t); if (x) E.act(g, [x.key]); } return true; }
    if (P.type === 'yesno') { E.act(g, ['y']); continue; }
    if (P.type === 'pick' || P.type === 'choose') { const x = P.opts.find(o => H.name(g, o.u) === t) || P.opts.find(o => /attack/i.test(o.label || '')); if (x) { E.act(g, [x.key]); if (H.name(g, x.u) === t) return true; continue; } }
    if (P.type === 'respond') { E.act(g, ['pass']); continue; }
    return false;
  }
  return false;
};
report('2a. Replay: the attacker may attack again after the target leaves (Mirror Force offered at the first attack = control)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato', 'Sangan'], st: ['Compulsory Evacuation Device', 'Mirror Force', 'Dimensional Prison'] });
  toBattle(g); declare(g, 'Vorse Raider', 'Mystic Tomato');
  let ced = false, mfFirst = false, dpFirst = false;
  run(g, g => {
    if (!ced && offered(g, 1, 'Compulsory Evacuation Device')) { mfFirst = offered(g, 1, 'Mirror Force'); dpFirst = offered(g, 1, 'Dimensional Prison'); ced = true; return [actKey(g, 'Compulsory Evacuation Device')]; }
    const P = g.prompt; if (P.type === 'pick' && P.p === 1) { const t = P.opts.find(o => H.name(g, o.u) === 'Mystic Tomato'); if (t) return [t.key]; }
    return null;
  }, g => ced && !g.chain.length && g.p[1].hand.some(c => E.name(c) === 'Mystic Tomato') && g.prompt.p === 0);
  const P = g.prompt, tomatoBack = g.p[1].hand.some(c => E.name(c) === 'Mystic Tomato'), asked = H.show(g).slice(0, 160);
  // the replay question: answering yes must lead to a new attack declaration (on Sangan)
  const again = doReplay(g, 'Vorse Raider', 'Sangan');
  if (again) run(g, () => null, backToIdle);
  const attacked = g.log.filter(l => /Vorse Raider attacks/.test(l)).length;
  return { ok: mfFirst && dpFirst && tomatoBack && again && attacked === 2, msg: `first attack: Mirror Force ${mfFirst}, Prison ${dpFirst} (want true); Tomato bounced ${tomatoBack}; A asked: ${asked}; replayed into Sangan ${again}, attack declarations ${attacked} (want 2)` };
});
const replayInto = (aMon, bMons, bSt, aExtra = {}) => {
  const g = duel({ m: [aMon], ...aExtra }, { m: bMons, st: ['Compulsory Evacuation Device', ...bSt] });
  toBattle(g); declare(g, aMon, 'Mystic Tomato');
  let ced = false;
  run(g, g => {
    if (!ced && offered(g, 1, 'Compulsory Evacuation Device')) { ced = true; return [actKey(g, 'Compulsory Evacuation Device')]; }
    const P = g.prompt; if (P.type === 'pick' && P.p === 1) { const t = P.opts.find(o => H.name(g, o.u) === 'Mystic Tomato'); if (t) return [t.key]; }
    return null;
  }, g => ced && !g.chain.length && g.p[1].hand.some(c => E.name(c) === 'Mystic Tomato') && g.prompt.p === 0);
  return { g, ced };
};
report('2b. After a replay, Mirror Force and Dimensional Prison are not offered', () => {
  const { g, ced } = replayInto('Vorse Raider', ['Mystic Tomato', 'Sangan'], ['Mirror Force', 'Dimensional Prison']);
  if (!ced) return { ok: false, msg: 'B never activated Compulsory Evacuation Device' };
  if (!doReplay(g, 'Vorse Raider', 'Sangan')) return { ok: false, msg: 'no replay into Sangan offered: ' + H.show(g) };
  let mf = false, dp = false; const seen = run(g, g => { if (offered(g, 1, 'Mirror Force')) mf = true; if (offered(g, 1, 'Dimensional Prison')) dp = true; return null; }, g => g.inDmg || backToIdle(g));
  const attacked = g.log.filter(l => /Vorse Raider attacks/.test(l)).length;
  return { ok: attacked >= 2 && !mf && !dp, msg: `attack declarations logged ${attacked} (want 2); after the replay Mirror Force ${mf}, Prison ${dp} (want false, false); ${fmt(seen)}` };
});
report('2c. Vengeful Shinobi ("targeted for an attack", mandatory draw) resolves on a first attack (control) and after a replay', () => {
  const g0 = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Vengeful Shinobi', pos: 'atk' }] }); toBattle(g0); const h0 = g0.p[1].hand.length; declare(g0, 'Vorse Raider', 'Vengeful Shinobi');
  run(g0, () => null, g => g.inDmg || backToIdle(g)); const ctl = g0.p[1].hand.length - h0;
  const { g, ced } = replayInto('Vorse Raider', ['Mystic Tomato', { n: 'Vengeful Shinobi', pos: 'atk' }], []);
  if (!ced) return { ok: false, msg: 'B never activated Compulsory Evacuation Device' };
  const h1 = g.p[1].hand.length;   // Tomato is already back in hand
  if (!doReplay(g, 'Vorse Raider', 'Vengeful Shinobi')) return { ok: false, msg: 'no replay into Shinobi: ' + H.show(g) };
  run(g, () => null, g => g.inDmg || backToIdle(g)); const rep = g.p[1].hand.length - h1;
  return { ok: ctl === 1 && rep === 1, msg: `B drew on a first attack ${ctl} (want 1), after a replay ${rep} (want 1)` };
});
report('2d. Dark Elf: the 1000 LP attack cost is not paid again on the replay', () => {
  const { g, ced } = replayInto('Dark Elf', ['Mystic Tomato', 'Sangan'], []);
  if (!ced) return { ok: false, msg: 'B never activated Compulsory Evacuation Device' };
  const lp1 = g.p[0].lp;
  if (!doReplay(g, 'Dark Elf', 'Sangan')) return { ok: false, msg: `no replay into Sangan (A LP ${lp1}): ` + H.show(g) };
  run(g, () => null, g => backToIdle(g));
  const paid = g.log.filter(l => /A paid 1000/.test(l)).length;
  return { ok: lp1 === 7000 && g.p[0].lp === 7000 && paid === 1, msg: `A LP after the first attack ${lp1}, after the replay ${g.p[0].lp} (want 7000, 7000); payments logged ${paid} (want 1); Sangan in GY ${gy(g, 1).includes('Sangan')}` };
});

// 3. Damage Step: Rush Recklessly at the start, Honest / Kalut in damage calculation, no Sakuretsu / Mirror Force, Counter Traps yes
const dsWindows = (aHand, aMon, bMon, bSt = ['Sakuretsu Armor', 'Mirror Force'], bHand = []) => {
  const g = duel({ m: [aMon], hand: aHand }, { m: [bMon], st: bSt, hand: bHand }); toBattle(g); declare(g, aMon);
  let decl = { mf: false, sk: false }; const ds = [];
  run(g, g => { if (offered(g, 1, 'Mirror Force')) decl.mf = true; if (offered(g, 1, 'Sakuretsu Armor')) decl.sk = true; if (g.inDmg) ds.push({ p: g.prompt.p, acts: acts(g, g.prompt.p), calc: !!g.inBattle }); return null; }, g => g.inDmg || backToIdle(g));
  run(g, g => { if (g.inDmg) ds.push({ p: g.prompt.p, acts: acts(g, g.prompt.p), calc: !!g.inBattle }); return null; }, backToIdle);
  return { g, decl, ds };
};
report('3a. Rush Recklessly offered at the start of the Damage Step', () => {
  const { ds } = dsWindows(['Rush Recklessly'], 'Vorse Raider', 'Mystic Tomato');
  const first = ds.find(w => w.p === 0);
  return { ok: !!first && first.acts.includes('Rush Recklessly'), msg: `A's first Damage Step window: ${first ? JSON.stringify(first.acts) : 'none'} (want Rush Recklessly)` };
});
// Kuriboh (B) can only be used during damage calculation, so A's chance to respond to it is inside damage calculation
const calcWindow = (aMon, quick) => {
  const g = duel({ m: [aMon], hand: ['Rush Recklessly', quick] }, { m: ['Sangan'], hand: ['Kuriboh'] }); toBattle(g); declare(g, aMon);
  let kuri = false, resp = null; const early = [];
  run(g, g => { const P = g.prompt;
    if (!kuri && P.p === 1 && offered(g, 1, 'Kuriboh')) { kuri = true; return [actKey(g, 'Kuriboh')]; }
    if (kuri && !resp && P.p === 0 && g.chain.length) { resp = acts(g, 0); return null; }
    if (g.inDmg && P.p === 0 && !kuri) early.push(acts(g, 0));
    return null; }, g => !!resp || backToIdle(g));
  return { kuri, resp, early, g };
};
const calcReport = (aMon, quick) => {
  const { kuri, resp, early } = calcWindow(aMon, quick);
  const h = !!resp && resp.includes(quick), r = !!resp && resp.includes('Rush Recklessly');
  const ctl = early.some(a => a.includes(quick)) && early.some(a => a.includes('Rush Recklessly'));
  return { ok: ctl && kuri && h && !r, msg: `earlier in the Damage Step A had ${JSON.stringify(early)} (control: both offered ${ctl}); Kuriboh used ${kuri}; A's chance in damage calculation: ${resp ? JSON.stringify(resp) : 'none'}; ${quick} ${h} (want true), Rush ${r} (want false)` };
};
report('3b. Honest: offered during damage calculation (answering Kuriboh); Rush Recklessly is not', () => calcReport('Shining Angel', 'Honest'));
report('3c. Blackwing - Kalut the Moon Shadow: offered during damage calculation (answering Kuriboh); Rush Recklessly is not', () => calcReport('Blackwing - Bora the Spear', 'Blackwing - Kalut the Moon Shadow'));
report('3d. Honest used in the Damage Step changes the battle (control that its effect works)', () => {
  const { g, ds } = (() => {
    const g = duel({ m: ['Shining Angel'], hand: ['Rush Recklessly', 'Honest'] }, { m: ['Vorse Raider'] }); toBattle(g); declare(g, 'Shining Angel');
    const ds = []; let used = false;
    run(g, g => { if (g.inDmg) ds.push(acts(g, g.prompt.p)); if (!used && g.inDmg && g.prompt.p === 0 && offered(g, 0, 'Honest')) { used = true; return [actKey(g, 'Honest')]; } return null; }, backToIdle);
    return { g, ds, used };
  })();
  const vorseGone = gy(g, 1).includes('Vorse Raider'), angelAlive = g.p[0].m.some(c => c && E.name(c) === 'Shining Angel');
  return { ok: vorseGone && angelAlive, msg: `Vorse Raider destroyed ${vorseGone}, Shining Angel survived ${angelAlive} (want true, true); B LP ${g.p[1].lp}` };
});
report('3e. Sakuretsu Armor and Mirror Force: offered at the attack (control), not in the Damage Step', () => {
  const { decl, ds } = dsWindows(['Rush Recklessly'], 'Vorse Raider', 'Mystic Tomato');
  const inDs = ds.filter(w => w.p === 1 && (w.acts.includes('Sakuretsu Armor') || w.acts.includes('Mirror Force')));
  return { ok: decl.mf && decl.sk && !inDs.length, msg: `at the attack: Mirror Force ${decl.mf}, Sakuretsu ${decl.sk} (want true); in the Damage Step: ${inDs.length ? JSON.stringify(inDs) : 'not offered'} (want not offered)` };
});
report('3f. Counter Trap in the Damage Step: Solemn Judgment offered against Rush Recklessly', () => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Rush Recklessly'] }, { m: ['Mystic Tomato'], st: ['Solemn Judgment', 'Sakuretsu Armor'] }); toBattle(g); declare(g, 'Vorse Raider');
  let used = false, sj = false, sk = false;
  run(g, g => { if (used && g.prompt.p === 1) { if (offered(g, 1, 'Solemn Judgment')) sj = true; if (offered(g, 1, 'Sakuretsu Armor')) sk = true; }
    if (!used && g.inDmg && offered(g, 0, 'Rush Recklessly')) { used = true; return [actKey(g, 'Rush Recklessly')]; }
    if (g.prompt.type === 'pick' && g.prompt.p === 0) { const t = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); if (t) return [t.key]; }
    return null; }, backToIdle);
  return { ok: used && sj && !sk, msg: `Rush Recklessly activated in the Damage Step ${used}; B offered Solemn Judgment ${sj} (want true), Sakuretsu ${sk} (want false)` };
});

// 4. Substep 7 battle triggers: one chain, SEGOC (mandatory before optional, turn player before opponent)
// the chain is read from the engine's chain notes (with nobody able to respond it resolves before the next prompt)
const battleChain = (aMon, bMon, b = {}, yes = []) => {
  const g = duel({ m: [aMon], deckTop: ['Blackwing - Gale the Whirlwind', ...filler] }, { m: [bMon], ...b }); toBattle(g);
  const links = []; g.hooks = { note: (g, n) => { if (n.type === 'chain') links.push(`${E.name(n.L.c)}(p${n.L.p})`); } };
  declare(g, aMon);   // with no one able to respond, the battle can run up to the first trigger's prompt inside this call
  const asked = [];
  run(g, g => {
    const P = g.prompt; asked.push(`p${P.p} ${P.type} ${P.text || ''}`.slice(0, 60));
    if (P.type === 'yesno' && yes.some(n => (P.text || '').includes(n))) return ['y'];
    if (P.type === 'respond') { const n = yes.find(n => offered(g, P.p, n) && !links.some(l => l.startsWith(n))); if (n) return [actKey(g, n)]; }
    return null;
  }, backToIdle);
  return { g, order: links.length >= 2 ? links : null, links, asked };
};
report('4a. Goyo Guardian destroys Machina Fortress: Fortress (mandatory) CL1, Goyo (optional) CL2', () => {
  const { order, links, asked } = battleChain('Goyo Guardian', 'Machina Fortress', {}, ['Goyo Guardian']);
  return { ok: !!order && order[0].startsWith('Machina Fortress') && order[1].startsWith('Goyo Guardian'), msg: `chain ${links.join(' > ') || 'empty'} (want Machina Fortress > Goyo Guardian); prompts: ${asked.join(' / ').slice(0, 300)}` };
});
report('4b. Shura destroys Sangan: Sangan (mandatory) CL1, Shura (optional) CL2', () => {
  const { order, links, asked } = battleChain('Blackwing - Shura the Blue Flame', 'Sangan', {}, ['Blackwing - Shura the Blue Flame']);
  return { ok: !!order && order[0].startsWith('Sangan') && order[1].startsWith('Blackwing - Shura'), msg: `chain ${links.join(' > ') || 'empty'} (want Sangan > Shura); prompts: ${asked.join(' / ').slice(0, 300)}` };
});
report('4c. Shura destroys Dupe Frog: both optional, turn player first: Shura CL1, Dupe Frog CL2', () => {
  const { order, links, asked } = battleChain('Blackwing - Shura the Blue Flame', 'Dupe Frog', { deckTop: ['Swap Frog', ...filler] }, ['Blackwing - Shura the Blue Flame', 'Dupe Frog']);
  return { ok: !!order && order[0].startsWith('Blackwing - Shura') && order[1].startsWith('Dupe Frog'), msg: `chain ${links.join(' > ') || 'empty'} (want Shura > Dupe Frog); prompts: ${asked.join(' / ').slice(0, 300)}` };
});
report('4d. Goyo Guardian: triggers after destroying D.D. Warrior Lady (control) but not when she banished both after damage calculation', () => {
  const try1 = useDD => {
    const g = duel({ m: ['Goyo Guardian'] }, { m: ['D.D. Warrior Lady'] }); toBattle(g); declare(g, 'Goyo Guardian');
    let goyo = false, dd = false;
    run(g, g => { const P = g.prompt; if (offered(g, 0, 'Goyo Guardian') && g.inDmg !== undefined && (P.type === 'yesno' || P.type === 'respond') && g.p[1].gy.length) goyo = true;
      if (offered(g, 1, 'D.D. Warrior Lady')) { dd = true; return useDD ? (P.type === 'yesno' ? ['y'] : [actKey(g, 'D.D. Warrior Lady')]) : (P.type === 'yesno' ? ['n'] : ['pass']); } return null; }, backToIdle);
    return { goyo, dd, banGoyo: g.p[0].ban.some(c => E.name(c) === 'Goyo Guardian') };
  };
  const c = try1(false), t = try1(true);
  return { ok: c.dd && c.goyo && t.dd && t.banGoyo && !t.goyo, msg: `declined: DDWL offered ${c.dd}, Goyo offered ${c.goyo} (want true, true); used: Goyo banished ${t.banGoyo}, Goyo offered ${t.goyo} (want true, false)` };
});
if (bad) process.exit(1);
