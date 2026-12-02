// Edison card rulings batch 01 (play/.audit/edison-rules/batch-01.json, edisonformat.com rulings): scenario checks for the rulings
// where the engine (today's YGOPro scripts plus our period fixes) could plausibly differ.
//   node play/engine-ygo/tests/card-rulings/edison-01.mjs
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0, pass = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; else pass++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.type === 'pick' ? p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key) : [p.opts[0].key]); };
// answer every prompt with a default until stop(g); watch(g) is called on each prompt first
const drive = (g, stop, watch = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { watch(g); dflt(g); } };
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const gyNames = (g, p) => g.p[p].gy.map(c => E.name(c));
const banNames = (g, p) => g.p[p].ban.map(c => E.name(c));
const mNames = (g, p) => g.p[p].m.filter(Boolean).map(c => E.name(c));
const pickName = (g, n) => { const o = g.prompt.opts.find(o => H.name(g, o.u) === n); if (!o) throw new Error(`no pick ${n}: ` + H.show(g)); E.act(g, [o.key]); };
const activate = (g, n) => { const o = offer(g, g.prompt.p, n); if (!o) throw new Error(`${n} not offered: ` + H.show(g)); E.act(g, [o.key]); };
// go to Battle Phase and declare an attack (target name, or null for a direct attack)
const attack = (g, n, tgt) => {
  if (!g.prompt.opts.find(o => o.key.startsWith('atk'))) H.pick(g, /Battle/, 0);
  E.act(g, [optKey(g, 'atk', n)]);
  if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 0) { if (tgt) pickName(g, tgt); else { const d = g.prompt.opts.find(o => /direct/i.test(o.label)); E.act(g, [(d || g.prompt.opts[0]).key]); } }
};
const endTurn = g => { if (g.prompt.opts.find(o => o.key === 'end')) E.act(g, ['end']); else E.act(g, [g.prompt.opts.find(o => /end/i.test(o.key)).key]); };

// ---- Ally of Justice Catastor
report('Catastor: no effect when it attacks a face-down non-DARK monster', () => {
  const g = duel({ m: ['Ally of Justice Catastor'] }, { m: [{ n: 'Big Shield Gardna', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Ally of Justice Catastor', 'Big Shield Gardna');
  drive(g, g => idleA(g) && g.phase !== undefined && !g.chain.length && g.p[1].m.filter(Boolean).every(c => c.pos !== 'set' && !c.facedown) || false);
  return { ok: mNames(g, 1).includes('Big Shield Gardna'), msg: `B monsters ${mNames(g, 1)}; A LP ${g.p[0].lp} (want Gardna alive)` };
});
report('Catastor: control, destroys a face-up non-DARK monster it attacks', () => {
  const g = duel({ m: ['Ally of Justice Catastor'] }, { m: [{ n: 'Big Shield Gardna', pos: 'def' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Ally of Justice Catastor', 'Big Shield Gardna');
  drive(g, idleA);
  return { ok: gyNames(g, 1).includes('Big Shield Gardna') && g.p[0].lp === 8000, msg: `B GY ${gyNames(g, 1)}; A LP ${g.p[0].lp} (want Gardna destroyed, no damage)` };
});

// ---- Cyber Dragon, Solemn Judgment, Royal Oppression
report('Cyber Dragon: its Special Summon can be negated by Solemn Judgment and Royal Oppression', () => {
  const g = duel({ hand: ['Cyber Dragon'] }, { m: ['Vorse Raider'], st: [{ n: 'Solemn Judgment', pos: 'set' }, { n: 'Royal Oppression', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'sp:', 'Cyber Dragon')]);
  let sj = false, ro = false; drive(g, idleA, g => { if (offer(g, 1, 'Solemn Judgment')) sj = true; if (offer(g, 1, 'Royal Oppression')) ro = true; });
  return { ok: sj && ro, msg: `Solemn offered ${sj}, Royal Oppression offered ${ro} (want both)` };
});

// ---- Torrential Tribute / Royal Oppression: not in the Damage Step
report('Torrential Tribute and Royal Oppression: not usable on a Mystic Tomato summon in the Damage Step', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], deckTop: ['Sangan', ...filler], st: [{ n: 'Torrential Tribute', pos: 'set' }, { n: 'Royal Oppression', pos: 'up' }] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Mystic Tomato');
  let tt = false, ro = false, sum = false;
  drive(g, idleA, g => {
    if (g.prompt.p === 1 && g.prompt.type === 'yesno' && /Tomato/.test(g.prompt.text || '')) { /* take the trigger */ }
    if (offer(g, 1, 'Torrential Tribute')) tt = true; if (offer(g, 0, 'Royal Oppression') || offer(g, 1, 'Royal Oppression')) ro = true;
  });
  // Tomato may need the trigger accepted: redo with yes
  const g2 = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], deckTop: ['Sangan', ...filler], st: [{ n: 'Torrential Tribute', pos: 'set' }, { n: 'Royal Oppression', pos: 'up' }] });
  H.passUntil(g2, p => p.type === 'idle'); attack(g2, 'Vorse Raider', 'Mystic Tomato');
  for (let i = 0; i < 60 && g2.prompt && !idleA(g2); i++) {
    const p = g2.prompt; if (offer(g2, 1, 'Torrential Tribute')) tt = true; if (offer(g2, 0, 'Royal Oppression') || offer(g2, 1, 'Royal Oppression')) ro = true;
    if (p.p === 1 && p.type === 'respond') { const t = p.opts.find(o => H.name(g2, o.u) === 'Mystic Tomato'); if (t) { E.act(g2, [t.key]); continue; } }
    if (p.p === 1 && p.type === 'yesno') { E.act(g2, ['y']); continue; }
    if (p.p === 1 && p.type === 'pick' && p.opts.find(o => H.name(g2, o.u) === 'Sangan')) { pickName(g2, 'Sangan'); continue; }
    dflt(g2);
  }
  sum = mNames(g2, 1).includes('Sangan');
  return { ok: sum && !tt && !ro, msg: `Sangan summoned ${sum} (want true); Torrential offered ${tt}, Royal Oppression offered ${ro} (want false)` };
});
report('Torrential Tribute: control, offered after a Normal Summon', () => {
  const g = duel({ hand: ['Vorse Raider'] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]);
  let tt = false; drive(g, idleA, g => { if (offer(g, 1, 'Torrential Tribute')) tt = true; });
  return { ok: tt, msg: `Torrential offered ${tt} (want true)` };
});

// ---- Brain Control and Spirit Reaper, Book of Moon
report('Spirit Reaper: destroyed when targeted by Brain Control', () => {
  const g = duel({ hand: ['Brain Control'] }, { m: ['Spirit Reaper'] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Brain Control');
  if (g.prompt.type === 'pick') pickName(g, 'Spirit Reaper');
  drive(g, idleA);
  return { ok: gyNames(g, 1).includes('Spirit Reaper'), msg: `B GY ${gyNames(g, 1)}; A monsters ${mNames(g, 0)} (want Reaper destroyed)` };
});
report('Spirit Reaper: Brain Control can’t target it with no free Monster Zone', () => {
  const g = duel({ hand: ['Brain Control'], m: ['Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato', 'Mystic Tomato'] }, { m: ['Spirit Reaper'] });
  H.passUntil(g, p => p.type === 'idle');
  const o = offer(g, 0, 'Brain Control');
  return { ok: !o, msg: `Brain Control offered with 5 monsters: ${!!o} (want false)` };
});
report('Brain Control: resolves without effect when Book of Moon flips the target face-down', () => {
  const g = duel({ hand: ['Brain Control'] }, { m: ['Vorse Raider'], st: [{ n: 'Book of Moon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Brain Control');
  if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider');
  let used = false;
  for (let i = 0; i < 30 && g.prompt && !idleA(g); i++) {
    const b = offer(g, 1, 'Book of Moon'); if (b && !used) { used = true; E.act(g, [b.key]); if (g.prompt.type === 'pick') pickName(g, 'Vorse Raider'); continue; }
    dflt(g);
  }
  return { ok: used && mNames(g, 1).includes('Vorse Raider') && !mNames(g, 0).includes('Vorse Raider'), msg: `Book used ${used}; A ${mNames(g, 0)}; B ${mNames(g, 1)} (want Vorse Raider stays with B)` };
});

// ---- Caius: no damage when the banish comes from Plaguespreader's own lingering effect
report('Caius: 1000 damage when it banishes a DARK monster (control)', () => {
  const g = duel({ hand: ['Caius the Shadow Monarch'], m: ['Sangan'] }, { m: ['Mystic Tomato'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]);
  for (let i = 0; i < 30 && g.prompt && !idleA(g); i++) { const p = g.prompt; if (p.type === 'pick' && p.p === 0 && p.opts.find(o => H.name(g, o.u) === 'Mystic Tomato') && !/Tribute/i.test(p.text || '')) { pickName(g, 'Mystic Tomato'); continue; } if (p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Sangan')) { pickName(g, 'Sangan'); continue; } dflt(g); }
  return { ok: banNames(g, 1).includes('Mystic Tomato') && g.p[1].lp === 7000, msg: `B banished ${banNames(g, 1)}, B LP ${g.p[1].lp} (want Tomato banished, 7000)` };
});
report('Caius: no damage when it banishes a Plaguespreader Zombie Summoned by its own effect', () => {
  const g = duel({ hand: ['Caius the Shadow Monarch', 'Mystic Tomato'], m: ['Sangan'], gy: ['Plaguespreader Zombie'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const pz = g.prompt.opts.find(o => H.name(g, o.u) === 'Plaguespreader Zombie'); if (!pz) return { ok: false, msg: 'Plaguespreader not offered: ' + H.show(g) };
  E.act(g, [pz.key]);
  for (let i = 0; i < 20 && g.prompt && !idleA(g); i++) { const p = g.prompt; if (p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Mystic Tomato')) { pickName(g, 'Mystic Tomato'); continue; } dflt(g); }
  if (!mNames(g, 0).includes('Plaguespreader Zombie')) return { ok: false, msg: 'Plaguespreader not summoned: ' + mNames(g, 0) };
  E.act(g, [optKey(g, 'ns:', 'Caius the Shadow Monarch')]);
  for (let i = 0; i < 30 && g.prompt && !idleA(g); i++) { const p = g.prompt; if (p.type === 'pick' && /tribute/i.test((p.text || '') + p.opts.map(o => o.label).join(''))) { pickName(g, 'Sangan'); continue; } if (p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Plaguespreader Zombie')) { pickName(g, 'Plaguespreader Zombie'); continue; } dflt(g); }
  return { ok: banNames(g, 0).includes('Plaguespreader Zombie') && g.p[1].lp === 8000, msg: `A banished ${banNames(g, 0)}, B LP ${g.p[1].lp} (want Plaguespreader banished, B 8000)` };
});

// ---- Dark Armed Dragon
report('Dark Armed Dragon: Special Summon offered with exactly 3 DARKs, not with 4', () => {
  const g3 = duel({ hand: ['Dark Armed Dragon'], gy: ['Mystic Tomato', 'Sangan', 'Spirit Reaper', 'Big Shield Gardna'] }, {});
  H.passUntil(g3, p => p.type === 'idle'); const y = g3.prompt.opts.find(o => o.key.startsWith('sp:') && H.name(g3, o.u) === 'Dark Armed Dragon');
  const g4 = duel({ hand: ['Dark Armed Dragon'], gy: ['Mystic Tomato', 'Sangan', 'Spirit Reaper', 'Plaguespreader Zombie'] }, {});
  H.passUntil(g4, p => p.type === 'idle'); const n = g4.prompt.opts.find(o => o.key.startsWith('sp:') && H.name(g4, o.u) === 'Dark Armed Dragon');
  return { ok: !!y && !n, msg: `3 DARKs (+1 non-DARK): ${!!y} (want true); 4 DARKs: ${!!n} (want false)` };
});
report('Dark Armed Dragon: can’t be revived by Call of the Haunted', () => {
  const g = duel({ st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Dark Armed Dragon', 'Vorse Raider'] }, {});
  H.passUntil(g, p => p.type === 'idle');
  // set this turn? Call is preset, so it can be activated now
  activate(g, 'Call of the Haunted');
  const p = g.prompt; const canDad = p && p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Dark Armed Dragon');
  const canVorse = p && p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Vorse Raider');
  return { ok: !canDad && !!canVorse, msg: `Call targets: DAD ${!!canDad} (want false), Vorse ${!!canVorse} (want true): ${H.show(g).slice(0, 200)}` };
});

// ---- Nobleman of Crossout on a Flip monster
report('Nobleman of Crossout: banishing a Flip monster banishes its copies from both Decks', () => {
  const g = duel({ hand: ['Nobleman of Crossout'], deckTop: ['Morphing Jar', ...filler] }, { m: [{ n: 'Morphing Jar', pos: 'set' }], deckTop: ['Morphing Jar', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Nobleman of Crossout'); if (g.prompt.type === 'pick') pickName(g, 'Morphing Jar');
  drive(g, idleA);
  const a = banNames(g, 0).filter(n => n === 'Morphing Jar').length, b = banNames(g, 1).filter(n => n === 'Morphing Jar').length;
  return { ok: a === 1 && b === 2, msg: `Morphing Jar banished: A ${a} (want 1), B ${b} (want 2)` };
});

// ---- Mind Crush
report('Mind Crush: can’t be activated while the opponent has no cards in hand', () => {
  const g1 = duel({ hand: ['Sangan'], st: [{ n: 'Mind Crush', pos: 'set' }] }, { hand: ['Vorse Raider'] }); H.passUntil(g1, p => p.type === 'idle');
  const g2 = duel({ hand: ['Sangan'], st: [{ n: 'Mind Crush', pos: 'set' }] }, {}); H.passUntil(g2, p => p.type === 'idle');
  const y = offer(g1, 0, 'Mind Crush'), n = offer(g2, 0, 'Mind Crush');
  return { ok: !!y && !n, msg: `opponent has 1 card: ${!!y} (want true); opponent has 0: ${!!n} (want false)` };
});

// ---- Gorz
report('Gorz: offered after a direct attack while you control no cards', () => {
  const g = duel({ m: ['Vorse Raider'] }, { hand: ['Gorz the Emissary of Darkness'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', null);
  let gz = false; drive(g, idleA, g => { if (offer(g, 1, 'Gorz the Emissary of Darkness')) gz = true; });
  return { ok: gz, msg: `Gorz offered ${gz} (want true)` };
});
report('Gorz: not offered when the damage came from a battle involving your monster', () => {
  const g = duel({ m: ['Vorse Raider'] }, { hand: ['Gorz the Emissary of Darkness'], m: ['Sangan'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', 'Sangan');
  let gz = false; drive(g, idleA, g => { if (offer(g, 1, 'Gorz the Emissary of Darkness')) gz = true; });
  return { ok: !gz && g.p[1].lp === 7100, msg: `Gorz offered ${gz} (want false); B LP ${g.p[1].lp}` };
});

// ---- Deck Devastation Virus
report('Deck Devastation Virus: destroys 1500-or-less monsters on the field, in hand and drawn; not 1900', () => {
  const g = duel({ st: [{ n: 'Deck Devastation Virus', pos: 'set' }], m: ['Dark Armed Dragon'] }, { m: ['Mystic Tomato'], hand: ['Vorse Raider', 'Sangan'], deckTop: ['Spirit Reaper', ...filler] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Deck Devastation Virus');
  drive(g, idleA);
  const now = { field: mNames(g, 1), hand: g.p[1].hand.map(c => E.name(c)) };
  endTurn(g); drive(g, g => g.prompt.p === 1 && g.prompt.type === 'idle');
  const drawn = g.p[1].hand.map(c => E.name(c)), gy = gyNames(g, 1);
  return { ok: !now.field.includes('Mystic Tomato') && !now.hand.includes('Sangan') && now.hand.includes('Vorse Raider') && !drawn.includes('Spirit Reaper') && gy.includes('Spirit Reaper'),
    msg: `after: B field ${now.field}, hand ${now.hand}; after B's draw: hand ${drawn}, GY ${gy} (want Tomato, Sangan, drawn Spirit Reaper destroyed; Vorse kept)` };
});

// ---- Blackwing - Sirocco the Dawn
report('Sirocco: effect offered in Main Phase 1, not in Main Phase 2', () => {
  const g = duel({ m: ['Blackwing - Sirocco the Dawn', 'Blackwing - Bora the Spear'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const m1 = offer(g, 0, 'Blackwing - Sirocco the Dawn');
  H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); E.act(g, ['endbp']); H.passUntil(g, p => p.type === 'idle');
  const m2 = offer(g, 0, 'Blackwing - Sirocco the Dawn');
  return { ok: !!m1 && !m2, msg: `MP1 ${!!m1} (want true); MP2 ${!!m2} (want false), phase ${g.phase}` };
});
report('Sirocco: other monsters can’t attack after its effect', () => {
  const g = duel({ m: ['Blackwing - Sirocco the Dawn', 'Blackwing - Bora the Spear'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Blackwing - Sirocco the Dawn'); if (g.prompt.type === 'pick') pickName(g, 'Blackwing - Sirocco the Dawn');
  drive(g, idleA); H.pick(g, /Battle/, 0);
  const atk = g.prompt.opts.filter(o => o.key.startsWith('atk')).map(o => H.name(g, o.u));
  return { ok: atk.includes('Blackwing - Sirocco the Dawn') && !atk.includes('Blackwing - Bora the Spear'), msg: `can attack: ${atk} (want Sirocco only)` };
});

// ---- Elemental HERO Stratos
report('Stratos: the destroy choice isn’t available when Stratos is your only HERO', () => {
  const g = duel({ hand: ['Elemental HERO Stratos'], deckTop: ['Elemental HERO Prisma', ...filler] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Elemental HERO Stratos')]);
  const seen = []; drive(g, idleA, g => seen.push(H.show(g)));
  const destroyed = !g.p[1].st.filter(Boolean).length;
  return { ok: !destroyed, msg: `B S/T destroyed ${destroyed} (want false); prompts: ${seen.join(' / ').slice(0, 300)}` };
});
report('Stratos: with another HERO it can destroy a Spell/Trap (control)', () => {
  const g = duel({ hand: ['Elemental HERO Stratos'], m: ['Elemental HERO Wildheart'] }, { st: [{ n: 'Mystical Space Typhoon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Elemental HERO Stratos')]);
  const seen = [];
  for (let i = 0; i < 30 && g.prompt && !idleA(g); i++) {
    const p = g.prompt; seen.push(H.show(g).slice(0, 120));
    if (p.p === 0 && p.type === 'yesno') { E.act(g, ['y']); continue; }
    if (p.p === 0 && p.type === 'respond') { const s = p.opts.find(o => o.kind === 'act' && H.name(g, o.u) === 'Elemental HERO Stratos'); if (s) { E.act(g, [s.key]); continue; } }
    if (p.p === 0 && p.type === 'choose') { const d = p.opts.find(o => /destroy/i.test(o.label)); E.act(g, [(d || p.opts[0]).key]); continue; }
    dflt(g);
  }
  return { ok: !g.p[1].st.filter(Boolean).length, msg: `B S/T left ${g.p[1].st.filter(Boolean).length} (want 0); ${seen.join(' / ').slice(0, 300)}` };
});

// ---- Armageddon Knight misses the timing at Chain Link 2
report('Armageddon Knight: offered when Normal Summoned (control)', () => {
  const g = duel({ hand: ['Armageddon Knight'], deckTop: ['Sangan', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Armageddon Knight')]);
  let ak = false; drive(g, idleA, g => { if (offer(g, 0, 'Armageddon Knight') || (g.prompt.p === 0 && g.prompt.type === 'yesno')) ak = true; });
  return { ok: ak, msg: `effect offered ${ak} (want true)` };
});
report('Armageddon Knight: misses the timing when Summoned by Call of the Haunted at Chain Link 2', () => {
  const g = duel({ hand: ['Reinforcement of the Army'], deckTop: ['Marauding Captain', 'Sangan', ...filler], st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Armageddon Knight'] }, {});
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Reinforcement of the Army');
  for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'respond' && offer(g, 0, 'Call of the Haunted')); i++) dflt(g);
  const call = offer(g, 0, 'Call of the Haunted'); if (!call) return { ok: false, msg: 'A never offered Call in the chain: ' + H.show(g) };
  E.act(g, [call.key]); let ak = false;
  for (let i = 0; i < 30 && g.prompt && !idleA(g); i++) { const p = g.prompt; if (p.type === 'pick' && p.opts.find(o => H.name(g, o.u) === 'Armageddon Knight')) { pickName(g, 'Armageddon Knight'); continue; } if (offer(g, 0, 'Armageddon Knight') || (p.p === 0 && p.type === 'yesno' && /Armageddon/.test(p.text || ''))) ak = true; dflt(g); }
  return { ok: mNames(g, 0).includes('Armageddon Knight') && !ak, msg: `Knight on field ${mNames(g, 0).includes('Armageddon Knight')}; effect offered ${ak} (want false)` };
});

// ---- Cold Wave: only at the start of Main Phase 1
report('Cold Wave: offered at the start of Main Phase 1, not after an action', () => {
  const g = duel({ hand: ['Cold Wave', 'Vorse Raider'] }, {});
  H.passUntil(g, p => p.type === 'idle'); const s = offer(g, 0, 'Cold Wave');
  E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); drive(g, idleA);
  const l = offer(g, 0, 'Cold Wave');
  return { ok: !!s && !l, msg: `at start ${!!s} (want true); after a Normal Summon ${!!l} (want false)` };
});

// ---- Starlight Road
report('Starlight Road: answers Heavy Storm (2+ cards) but not Mystical Space Typhoon (1 card)', () => {
  const g = duel({ hand: ['Heavy Storm'] }, { st: [{ n: 'Starlight Road', pos: 'set' }, { n: 'Book of Moon', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); activate(g, 'Heavy Storm');
  let hs = false; drive(g, idleA, g => { if (offer(g, 1, 'Starlight Road')) hs = true; });
  const g2 = duel({ hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Starlight Road', pos: 'set' }, { n: 'Book of Moon', pos: 'set' }] });
  H.passUntil(g2, p => p.type === 'idle'); activate(g2, 'Mystical Space Typhoon'); if (g2.prompt.type === 'pick') pickName(g2, 'Book of Moon');
  let ms = false; drive(g2, idleA, g => { if (offer(g, 1, 'Starlight Road')) ms = true; });
  return { ok: hs && !ms, msg: `vs Heavy Storm ${hs} (want true); vs MST ${ms} (want false)` };
});

// ---- Battle Fader
report('Battle Fader: Summoned on a direct attack and ends the Battle Phase', () => {
  const g = duel({ m: ['Vorse Raider', 'Big Shield Gardna'] }, { hand: ['Battle Fader'] });
  H.passUntil(g, p => p.type === 'idle'); attack(g, 'Vorse Raider', null);
  let used = false;
  for (let i = 0; i < 30 && g.prompt && !idleA(g); i++) { const b = offer(g, 1, 'Battle Fader'); if (b && !used) { used = true; E.act(g, [b.key]); continue; } dflt(g); }
  const canAtk = g.prompt.opts.some(o => o.key.startsWith('atk'));
  return { ok: used && g.p[1].lp === 8000 && mNames(g, 1).includes('Battle Fader') && !canAtk, msg: `used ${used}; B LP ${g.p[1].lp}; B ${mNames(g, 1)}; more attacks offered ${canAtk} (want none)` };
});

console.log(`\n${pass} ok, ${bad} FAIL`);
if (bad) process.exit(1);
