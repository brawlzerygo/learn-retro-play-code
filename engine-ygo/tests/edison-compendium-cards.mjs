// Edison rules compendium, card pages (edisonformat.net/rules/compendium, 2026-12-01): Prohibition, Unions, Gemini monsters,
// Ryko, changing control (Flip Summon), and targeting by the Edison card text. Each case has a positive control.
//   node play/engine-ygo/tests/edison-compendium-cards.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const nm = (g, u) => H.name(g, u);
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const idle0 = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
const start = g => { H.passUntil(g, p => p.type === 'idle'); return g; };
// options in the current idle prompt
const acts = (g, n) => g.prompt.opts.filter(o => o.kind === 'act' && nm(g, o.u) === n);
const opt = (g, pre, n) => g.prompt.opts.find(o => o.key.startsWith(pre) && (n == null || nm(g, o.u) === n));
const act = (g, n, i = 0) => { const o = acts(g, n)[i]; if (!o) throw new Error(`no activation of ${n}: ` + H.show(g)); E.act(g, [o.key]); };
// answer prompts until A is back at an idle prompt: picks prefer the listed names; B passes; A's yesno = yes
const resolve = (g, want = [], { yes = 'y', bAct = null, onPrompt = null } = {}) => {
  for (let i = 0; i < 40 && g.prompt && !idle0(g); i++) {
    const p = g.prompt; if (onPrompt) onPrompt(g);
    if (p.type === 'pick') { const ks = p.opts.filter(o => want.includes(nm(g, o.u))).map(o => o.key).slice(0, p.max); E.act(g, ks.length >= Math.max(p.min, 1) ? ks : p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); }
    else if (p.type === 'yesno') E.act(g, [p.p === 0 ? yes : 'n']);
    else if (p.type === 'respond') { const o = bAct && p.p === 1 && p.opts.find(o => o.kind === 'act' && nm(g, o.u) === bAct); E.act(g, [o ? o.key : 'pass']); }
    else E.act(g, [p.opts[0].key]);
  }
};
const declare = (g, n) => { const o = g.prompt.opts.find(o => o.label === n); if (!o) throw new Error('no declare option ' + n + ': ' + H.show(g).slice(0, 200)); E.act(g, [o.key]); };
const prohibit = (g, n) => { act(g, 'Prohibition'); if (!(g.prompt.type === 'pick' && g.prompt.declare)) throw new Error('no declare prompt: ' + H.show(g)); declare(g, n); resolve(g); if (!names(g, 0, 'st').includes('Prohibition')) throw new Error('Prohibition not on the field'); };
// skip to A's next turn (ends turns with the 'end' key)
const toTurn = (g, n) => { for (let i = 0; i < 80 && g.prompt && !(idle0(g) && g.turnNo === n); i++) { const p = g.prompt; if (p.type === 'idle') E.act(g, [p.opts.find(o => o.key === 'end') ? 'end' : p.opts[0].key]); else if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); } if (!(idle0(g) && g.turnNo === n)) throw new Error('never reached turn ' + n + ': ' + H.show(g)); };

// ---------------------------------------------------------------- 1. Prohibition
report('Prohibition: a declared card in hand can’t be summoned or Set; the copy already on the field keeps its Gemini Summon', () => {
  const g = start(duel({ hand: ['Prohibition', 'Gigaplant'], m: ['Gigaplant', 'Mystic Tomato'] }, {}));
  const handU = g.p[0].hand.find(c => E.name(c) === 'Gigaplant').u, fieldU = g.p[0].m.find(c => c && E.name(c) === 'Gigaplant').u;
  const before = g.prompt.opts.filter(o => o.u === handU && /^(ns|set):/.test(o.key)).length, gemBefore = g.prompt.opts.some(o => o.u === fieldU && /^ns:/.test(o.key));
  if (!before || !gemBefore) return { ok: false, msg: `control failed: hand summon/Set ${before}, field Gemini ${gemBefore}: ` + H.show(g) };
  prohibit(g, 'Gigaplant');
  const after = g.prompt.opts.filter(o => o.u === handU && /^(ns|set):/.test(o.key)).length, gemAfter = g.prompt.opts.some(o => o.u === fieldU && /^ns:/.test(o.key));
  return { ok: after === 0 && gemAfter, msg: `hand Gigaplant summon/Set options ${before} -> ${after} (want 0); field Gigaplant Gemini Summon still offered ${gemAfter} (want true)` };
});
report('Prohibition: a monster already on the field can still attack; a declared Spell in hand can’t be activated or Set', () => {
  const g = start(duel({ hand: ['Prohibition', 'Book of Moon', 'Vorse Raider'], m: ['Vorse Raider'] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }] }));
  const ctl = acts(g, 'Book of Moon').length + (opt(g, 'setst:', 'Book of Moon') ? 1 : 0); if (ctl < 2) return { ok: false, msg: 'control: Book of Moon not offered ' + H.show(g) };
  prohibit(g, 'Book of Moon'); const bom = acts(g, 'Book of Moon').length + (opt(g, 'setst:', 'Book of Moon') ? 1 : 0);
  const g2 = start(duel({ hand: ['Prohibition', 'Vorse Raider'], m: ['Vorse Raider'] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }] }));
  prohibit(g2, 'Vorse Raider'); const hv = g2.prompt.opts.filter(o => /^(ns|set):/.test(o.key) && nm(g2, o.u) === 'Vorse Raider').length;
  E.act(g2, ['bp']); H.passUntil(g2, p => p.type === 'idle'); const atk = g2.prompt.opts.some(o => o.key.startsWith('atk') && nm(g2, o.u) === 'Vorse Raider');
  return { ok: bom === 0 && hv === 0 && atk, msg: `Book of Moon options after ${bom} (want 0); hand Vorse Raider summon/Set ${hv} (want 0); field Vorse Raider can attack ${atk} (want true)` };
});
report('Prohibition: Plaguespreader Zombie can’t summon itself from the GY', () => {
  const g = start(duel({ hand: ['Prohibition', 'Mystic Tomato'], gy: ['Plaguespreader Zombie'] }, {}));
  const ctl = acts(g, 'Plaguespreader Zombie').length; if (!ctl) return { ok: false, msg: 'control: Plaguespreader not offered ' + H.show(g) };
  prohibit(g, 'Plaguespreader Zombie'); const n = acts(g, 'Plaguespreader Zombie').length;
  return { ok: n === 0, msg: `Plaguespreader GY summon offered ${ctl} -> ${n} (want 0)` };
});
report('Prohibition: Machina Fortress can’t come from the hand but can from the GY', () => {
  const g = start(duel({ hand: ['Prohibition', 'Machina Fortress', 'Machina Soldier', 'Machina Sniper'], gy: ['Machina Fortress'] }, {}));
  const hu = g.p[0].hand.find(c => E.name(c) === 'Machina Fortress').u, gu = g.p[0].gy[0].u;
  const has = u => g.prompt.opts.some(o => (o.kind === 'act' || o.key.startsWith('sp:')) && o.u === u);
  const c1 = has(hu), c2 = has(gu); if (!c1 || !c2) return { ok: false, msg: `control: hand ${c1}, GY ${c2}: ` + H.show(g) };
  prohibit(g, 'Machina Fortress'); const a1 = has(hu), a2 = has(gu);
  return { ok: !a1 && a2, msg: `after Prohibition: from hand ${a1} (want false), from GY ${a2} (want true)` };
});
report('Prohibition: a declared Synchro can’t be Synchro Summoned from the Extra Deck', () => {
  const g = start(duel({ hand: ['Prohibition'], m: ['Junk Synchron', 'Vorse Raider'], extra: ['Black Rose Dragon'] }, {}));
  const ctl = !!opt(g, 'syn:'); if (!ctl) return { ok: false, msg: 'control: no Synchro Summon ' + H.show(g) };
  prohibit(g, 'Black Rose Dragon'); const s = !!opt(g, 'syn:');
  return { ok: !s, msg: `Black Rose Dragon Synchro Summon offered ${ctl} -> ${s} (want false)` };
});
report('Prohibition: Vayu can’t summon a Prohibited Blackwing Armed Wing, but can still banish a Prohibited Sirocco', () => {
  const g = start(duel({ hand: ['Prohibition'], gy: ['Blackwing - Vayu the Emblem of Honor', 'Blackwing - Sirocco the Dawn'], extra: ['Blackwing Armed Wing'] }, {}));
  const ctl = acts(g, 'Blackwing - Vayu the Emblem of Honor').length; if (!ctl) return { ok: false, msg: 'control: Vayu not offered ' + H.show(g) };
  prohibit(g, 'Blackwing Armed Wing'); const aw = acts(g, 'Blackwing - Vayu the Emblem of Honor').length;
  let aw2 = false; if (aw) { act(g, 'Blackwing - Vayu the Emblem of Honor'); resolve(g, ['Blackwing - Sirocco the Dawn', 'Blackwing Armed Wing']); aw2 = names(g, 0, 'm').includes('Blackwing Armed Wing'); }
  const g2 = start(duel({ hand: ['Prohibition'], gy: ['Blackwing - Vayu the Emblem of Honor', 'Blackwing - Sirocco the Dawn'], extra: ['Blackwing Armed Wing'] }, {}));
  prohibit(g2, 'Blackwing - Sirocco the Dawn'); const si = acts(g2, 'Blackwing - Vayu the Emblem of Honor').length; let out = false;
  if (si) { act(g2, 'Blackwing - Vayu the Emblem of Honor'); resolve(g2, ['Blackwing - Sirocco the Dawn', 'Blackwing Armed Wing']); out = names(g2, 0, 'm').includes('Blackwing Armed Wing') && names(g2, 0, 'ban').includes('Blackwing - Sirocco the Dawn'); }
  return { ok: !aw2 && !!si && out, msg: `Armed Wing Prohibited: Vayu offered ${!!aw} (want false), Armed Wing summoned ${aw2} (want false); Sirocco Prohibited: Vayu offered ${!!si}, Sirocco banished and Armed Wing summoned ${out} (want true, true)` };
});
report('Prohibition: Foolish Burial can still send a Prohibited monster from the Deck', () => {
  const g = start(duel({ hand: ['Prohibition', 'Foolish Burial'], deckTop: ['Plaguespreader Zombie', ...filler] }, {}));
  prohibit(g, 'Plaguespreader Zombie'); act(g, 'Foolish Burial'); let offered = false;
  resolve(g, ['Plaguespreader Zombie'], { onPrompt: g => { if (g.prompt.type === 'pick' && g.prompt.opts.some(o => nm(g, o.u) === 'Plaguespreader Zombie')) offered = true; } });
  const inGy = names(g, 0, 'gy').includes('Plaguespreader Zombie');
  return { ok: offered && inGy, msg: `Plaguespreader offered by Foolish Burial ${offered}, sent to the GY ${inGy} (want true, true)` };
});

// ---------------------------------------------------------------- 2. Unions
const equip = (g, union, to) => { act(g, union); if (g.prompt.type === 'choose') { const o = g.prompt.opts.find(o => /equip/i.test(o.label)) || g.prompt.opts[0]; E.act(g, [o.key]); } resolve(g, [to]); if (!names(g, 0, 'st').includes(union)) throw new Error(`${union} not equipped: ` + H.show(g)); };
report('Unions: one Union per monster (Machina Gearframe can’t equip to a Machine that already has Heavy Mech Support Platform)', () => {
  const g = start(duel({ m: ['Machina Soldier', 'Heavy Mech Support Platform', 'Machina Gearframe'] }, {}));
  const ctl = acts(g, 'Machina Gearframe').length; if (!ctl) return { ok: false, msg: 'control: Gearframe equip not offered ' + H.show(g) };
  equip(g, 'Heavy Mech Support Platform', 'Machina Soldier'); const n = acts(g, 'Machina Gearframe').length;
  return { ok: n === 0, msg: `Gearframe equip offered ${ctl} -> ${n} (want 0)` };
});
const icarus = (targets, setup) => {
  const g = start(duel({ m: ['Machina Soldier', setup.union, 'Blackwing - Bora the Spear'], st: [{ n: 'Icarus Attack', pos: 'set' }], ...(setup.a || {}) }, { m: ['Vorse Raider'] }));
  equip(g, setup.union, setup.to || 'Machina Soldier'); act(g, 'Icarus Attack'); resolve(g, ['Blackwing - Bora the Spear', ...targets]); return g;
};
report('Unions control: Heavy Mech Support Platform is destroyed instead when only the equipped monster is hit by Icarus Attack', () => {
  const g = icarus(['Machina Soldier', 'Vorse Raider'], { union: 'Heavy Mech Support Platform' });
  const s = names(g, 0, 'm').includes('Machina Soldier'), u = names(g, 0, 'gy').includes('Heavy Mech Support Platform');
  return { ok: s && u, msg: `Soldier survives ${s}, Platform in GY ${u} (want true, true)` };
});
report('Unions: Icarus Attack on both the equipped monster and its Union destroys both (no substitute)', () => {
  const g = icarus(['Machina Soldier', 'Heavy Mech Support Platform'], { union: 'Heavy Mech Support Platform' });
  const s = names(g, 0, 'gy').includes('Machina Soldier'), u = names(g, 0, 'gy').includes('Heavy Mech Support Platform');
  return { ok: s && u, msg: `Soldier in GY ${s}, Platform in GY ${u} (want true, true); A field ${names(g, 0, 'm')}` };
});
report('Unions: Black Rose Dragon destroying everything also destroys the equipped monster (no substitute)', () => {
  const g = start(duel({ m: ['Machina Soldier', 'Heavy Mech Support Platform', 'Junk Synchron', 'Vorse Raider'], extra: ['Black Rose Dragon'] }, { m: ['Mystic Tomato'] }));
  equip(g, 'Heavy Mech Support Platform', 'Machina Soldier'); E.act(g, [opt(g, 'syn:').key]); resolve(g, ['Junk Synchron', 'Vorse Raider']);
  const killed = names(g, 1, 'gy').includes('Mystic Tomato'), s = names(g, 0, 'gy').includes('Machina Soldier');
  return { ok: killed && s, msg: `Black Rose resolved (B's Tomato destroyed) ${killed}; Soldier in GY ${s} (want true, true); A field ${names(g, 0, 'm')}` };
});
report('Unions: a Union without card-effect protection (Y-Dragon Head) doesn’t save X-Head Cannon from Icarus Attack', () => {
  const g = start(duel({ m: ['X-Head Cannon', 'Y-Dragon Head', 'Blackwing - Bora the Spear'], st: [{ n: 'Icarus Attack', pos: 'set' }] }, { m: ['Vorse Raider'] }));
  equip(g, 'Y-Dragon Head', 'X-Head Cannon'); act(g, 'Icarus Attack'); resolve(g, ['Blackwing - Bora the Spear', 'X-Head Cannon', 'Vorse Raider']);
  const x = names(g, 0, 'gy').includes('X-Head Cannon'), y = names(g, 0, 'gy').includes('Y-Dragon Head');
  // the Union only guards against battle, so X-Head Cannon is destroyed, and the Union goes with it (destroyed at the same time)
  return { ok: x && y, msg: `X-Head Cannon destroyed ${x}, Y-Dragon Head in the GY with it ${y} (want true, true); log: ${g.log.slice(-7).join(' / ')}` };
});
report('Unions: when the equipped monster is Tributed, the Union goes to the GY with it', () => {
  const g = start(duel({ m: ['Machina Soldier', 'Heavy Mech Support Platform'], hand: ['Caius the Shadow Monarch'] }, {}));
  equip(g, 'Heavy Mech Support Platform', 'Machina Soldier'); E.act(g, [opt(g, 'ns:', 'Caius the Shadow Monarch').key]); resolve(g, ['Machina Soldier']);
  const s = names(g, 0, 'gy').includes('Machina Soldier'), u = names(g, 0, 'gy').includes('Heavy Mech Support Platform');
  return { ok: s && u, msg: `Soldier Tributed ${s}, Platform sent to GY ${u} (want true, true); A S/T ${names(g, 0, 'st')}` };
});
report('Unions: a Union unequipped and Special Summoned comes out in Attack Position', () => {
  const g = start(duel({ m: ['Machina Soldier', 'Heavy Mech Support Platform'] }, {}));
  equip(g, 'Heavy Mech Support Platform', 'Machina Soldier'); toTurn(g, 3);
  act(g, 'Heavy Mech Support Platform'); let asked = false;
  if (g.prompt.type === 'choose' && !/position/i.test(g.prompt.text || '')) { const o = g.prompt.opts.find(o => /summon|unequip/i.test(o.label)) || g.prompt.opts[1]; E.act(g, [o.key]); }
  resolve(g, [], { onPrompt: g => { if (g.prompt.type === 'choose' && /position/i.test(g.prompt.text || '')) asked = true; } });
  const c = g.p[0].m.find(c => c && E.name(c) === 'Heavy Mech Support Platform');
  return { ok: !!c && c.pos === 'atk' && !asked, msg: `Platform on the field ${!!c}, position ${c && c.pos} (want atk), position asked ${asked} (want false)` };
});

// ---------------------------------------------------------------- 3. Gemini
report('Gemini: a face-up Gigaplant counts as a Normal Monster (Order to Charge)', () => {
  const ctl = start(duel({ hand: ['Order to Charge'], m: ['Mystic Tomato'] }, { m: ['Vorse Raider'] }));
  const neg = acts(ctl, 'Order to Charge').length;
  const g = start(duel({ hand: ['Order to Charge'], m: ['Gigaplant'] }, { m: ['Vorse Raider'] }));
  const yes = acts(g, 'Order to Charge').length;
  return { ok: neg === 0 && yes > 0, msg: `Order to Charge with only an Effect Monster ${neg} (want 0), with face-up Gigaplant ${yes} (want 1)` };
});
report('Gemini: Dark Valkyria in the GY counts as a Normal Monster (Silent Doom)', () => {
  const ctl = start(duel({ hand: ['Silent Doom'], gy: ['Mystic Tomato'] }, {})); const neg = acts(ctl, 'Silent Doom').length;
  const g = start(duel({ hand: ['Silent Doom'], gy: ['Dark Valkyria'] }, {})); const yes = acts(g, 'Silent Doom').length;
  let up = false; if (yes) { act(g, 'Silent Doom'); resolve(g, ['Dark Valkyria']); up = names(g, 0, 'm').includes('Dark Valkyria'); }
  return { ok: neg === 0 && yes > 0 && up, msg: `Silent Doom with an Effect Monster in GY ${neg} (want 0), with Dark Valkyria ${yes} (want 1), summoned ${up}` };
});
report('Gemini: a Gemini Summon can be answered by Solemn Judgment and Trap Hole, and asks no position', () => {
  const g = start(duel({ m: ['Gigaplant'] }, { st: [{ n: 'Trap Hole', pos: 'set' }, { n: 'Solemn Judgment', pos: 'set' }] }));
  E.act(g, [opt(g, 'ns:', 'Gigaplant').key]); let pos = false, sol = false, th = false;
  for (let i = 0; i < 20 && g.prompt && !idle0(g); i++) { const p = g.prompt; if (p.type === 'choose' && /position/i.test(p.text || '')) pos = true;
    if (p.type === 'respond' && p.p === 1) { if (p.opts.some(o => o.kind === 'act' && nm(g, o.u) === 'Solemn Judgment')) sol = true; const t = p.opts.find(o => o.kind === 'act' && nm(g, o.u) === 'Trap Hole'); if (t) { th = true; E.act(g, [t.key]); continue; } E.act(g, ['pass']); continue; }
    if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else if (p.type === 'respond') E.act(g, ['pass']); else E.act(g, [p.opts[0].key]); }
  const dead = names(g, 0, 'gy').includes('Gigaplant');
  return { ok: sol && th && dead && !pos, msg: `Solemn offered ${sol}, Trap Hole offered ${th}, Gigaplant destroyed by Trap Hole ${dead}, position asked ${pos} (want true, true, true, false)` };
});
report('Gemini: no Gemini Summon under Skill Drain', () => {
  const ctl = start(duel({ m: ['Gigaplant'] }, {})); const c = !!opt(ctl, 'ns:', 'Gigaplant');
  const g = start(duel({ m: ['Gigaplant'], st: [{ n: 'Skill Drain', pos: 'up' }] }, {})); const s = !!opt(g, 'ns:', 'Gigaplant');
  return { ok: c && !s, msg: `Gemini Summon without Skill Drain ${c} (want true), with Skill Drain ${s} (want false)` };
});

// ---------------------------------------------------------------- 4. Ryko
for (const destroy of [true, false]) report(`Ryko, Lightsworn Hunter: ${destroy ? 'destroys a card and' : 'no target chosen, still'} sends the top 3 to the GY`, () => {
  const g = start(duel({ m: [{ n: 'Ryko, Lightsworn Hunter', pos: 'set' }] }, { m: ['Vorse Raider'] }));
  E.act(g, [opt(g, 'flip:', 'Ryko, Lightsworn Hunter').key]); resolve(g, ['Vorse Raider'], { yes: destroy ? 'y' : 'n' });
  const v = names(g, 1, 'gy').includes('Vorse Raider'), milled = g.p[0].gy.length;
  return { ok: v === destroy && milled === 3, msg: `Vorse Raider destroyed ${v} (want ${destroy}), cards sent from Deck to GY ${milled} (want 3)` };
});

// ---------------------------------------------------------------- 5. Changing control: Flip Summon
report('Changing control: a face-down monster taken with Mind Control can be Flip Summoned (you didn’t summon it this turn)', () => {
  // B Sets the monster on its own turn 1 (a real Set, not a preset), then A takes it on turn 2
  const g = duel({ hand: ['Mind Control', 'Sangan'] }, { hand: ['Mystic Tomato', 'Mystic Tomato'] }, 1);
  H.passUntil(g, p => p.type === 'idle'); if (g.prompt.p !== 1) return { ok: false, msg: 'B did not go first: ' + H.show(g) };
  E.act(g, [opt(g, 'set:', 'Mystic Tomato').key]); toTurn(g, 2);
  E.act(g, [opt(g, 'set:', 'Sangan').key]); resolve(g);
  const own = !!opt(g, 'flip:', 'Sangan');     // control: a monster you Set this turn can't be Flip Summoned
  act(g, 'Mind Control'); resolve(g, ['Mystic Tomato']);
  const stolen = g.p[0].m.find(c => c && E.name(c) === 'Mystic Tomato'); const f = stolen && g.prompt.opts.some(o => o.key.startsWith('flip:') && o.u === stolen.u);
  return { ok: !!stolen && f && !own, msg: `took Tomato ${!!stolen}; Flip Summon offered for it ${!!f} (want true); for Sangan Set this turn ${own} (want false)` };
});

// ---------------------------------------------------------------- 6. Targeting follows the Edison text
const watch = g => { const t = {}; g.hooks = { ev: (g, e) => { if (e.type === 'target') { const L = g.chain[e.link - 1]; const k = L ? E.name(L.c) : '?'; (t[k] = t[k] || []).push(...e.cs.map(c => E.name(c))); } } }; return t; };
report('Targeting: Black Rose Dragon’s destroy-all and Heavy Storm don’t target; Brionac and Mystical Space Typhoon do', () => {
  const g1 = start(duel({ m: ['Junk Synchron', 'Vorse Raider'], extra: ['Black Rose Dragon'] }, { m: ['Mystic Tomato'] })); const t1 = watch(g1);
  E.act(g1, [opt(g1, 'syn:').key]); resolve(g1, ['Junk Synchron', 'Vorse Raider']); const brdRan = names(g1, 1, 'gy').includes('Mystic Tomato');
  const g2 = start(duel({ hand: ['Mystic Tomato'], m: ['Krebons', 'Elemental HERO Stratos'], extra: ['Brionac, Dragon of the Ice Barrier'] }, { m: ['Vorse Raider'] })); const t2 = watch(g2);
  E.act(g2, [opt(g2, 'syn:').key]); resolve(g2, ['Krebons', 'Elemental HERO Stratos']); act(g2, 'Brionac, Dragon of the Ice Barrier'); resolve(g2, ['Mystic Tomato', 'Vorse Raider']);
  const brRan = names(g2, 1, 'hand').includes('Vorse Raider');
  const g3 = start(duel({ hand: ['Heavy Storm', 'Mystical Space Typhoon'] }, { st: [{ n: 'Trap Hole', pos: 'set' }, { n: 'Solemn Judgment', pos: 'set' }] })); const t3 = watch(g3);
  act(g3, 'Mystical Space Typhoon'); resolve(g3, ['Trap Hole']); act(g3, 'Heavy Storm'); resolve(g3); const hsRan = names(g3, 1, 'gy').includes('Solemn Judgment');
  const r = { BRD: (t1['Black Rose Dragon'] || []).length, Brionac: (t2['Brionac, Dragon of the Ice Barrier'] || []).length, MST: (t3['Mystical Space Typhoon'] || []).length, HS: (t3['Heavy Storm'] || []).length };
  return { ok: brdRan && brRan && hsRan && r.BRD === 0 && r.Brionac > 0 && r.MST > 0 && r.HS === 0, msg: `effects resolved BRD ${brdRan}, Brionac ${brRan}, Heavy Storm ${hsRan}; targets BRD ${r.BRD} (want 0), Brionac ${r.Brionac} (want 1+), MST ${r.MST} (want 1+), Heavy Storm ${r.HS} (want 0)` };
});
if (bad) process.exit(1);
