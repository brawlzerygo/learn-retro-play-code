// Edison card rulings batch 02 (play/.audit/edison-rules/batch-02.json, edisonformat.com Individual Card Rulings):
// one scenario per testable ruling where today's YGOPro script could differ from the 2010 ruling.
//   node play/engine-ygo/tests/card-rulings/edison-02.mjs      (from the repo root)
import { load } from '../../test.mjs';
import { make } from '../_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, first = 0) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first, noShuffle: true, names: ['A', 'B'], yv: 3, board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 400) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'PASS' : 'FAIL'} ${what}: ${r.msg}`); };
const offer = (g, p, n) => g.prompt && g.prompt.p === p && (g.prompt.type === 'respond' || g.prompt.type === 'idle' || g.prompt.type === 'yesno') && (g.prompt.type === 'yesno' ? new RegExp(n).test(g.prompt.text) : g.prompt.opts.find(o => o.kind === 'act' && H.name(g, o.u) === n));
const optKey = (g, pre, n) => { const o = g.prompt.opts.find(o => o.key.startsWith(pre) && H.name(g, o.u) === n); if (!o) throw new Error(`no ${pre}${n}: ` + H.show(g)); return o.key; };
const dflt = g => { const p = g.prompt; if (p.type === 'respond') E.act(g, ['pass']); else if (p.type === 'yesno') E.act(g, ['n']); else if (p.type === 'pick') E.act(g, p.opts.slice(0, Math.max(p.min, 1)).map(o => o.key)); else E.act(g, [p.opts[0].key]); };
// answer with defaults until stop(g); watch(g) is called on every prompt first
const drive = (g, stop, watch = () => {}, n = 60) => { for (let i = 0; i < n && g.prompt && !stop(g); i++) { const before = g.prompt; watch(g); if (g.prompt === before && g.prompt) dflt(g); } };   // a watch that answers the prompt itself skips the default
const idleA = g => g.prompt.type === 'idle' && g.prompt.p === 0;
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const toBattle = g => { H.passUntil(g, p => p.type === 'idle'); H.pick(g, /Battle/, 0); H.passUntil(g, p => p.type === 'idle'); };
const attack = (g, who, target) => { E.act(g, [optKey(g, 'atk', who)]); if (g.prompt && g.prompt.type === 'pick') { const o = target ? g.prompt.opts.find(o => H.name(g, o.u) === target) : g.prompt.opts[0]; E.act(g, [o.key]); } };
const VERBOSE = process.env.VERBOSE;
// use card n's effect for player p if offered (yes/no or an act option); returns true if used
const use = (g, p, n) => { const o = offer(g, p, n); if (!o) return false; E.act(g, [g.prompt.type === 'yesno' ? 'y' : o.key]); return true; };

// Debris Dragon: "The Summoned monster can still activate its effect(s) to pay costs (ex: Lonefire Blossom), but it will resolve without effect."
report('Debris Dragon: a revived Lonefire Blossom can still activate its effect', () => {
  const g = duel({ hand: ['Debris Dragon'], gy: ['Lonefire Blossom'], deckTop: ['Dandylion', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Debris Dragon')]);
  for (let i = 0; i < 20 && g.prompt && !idleA(g); i++) if (!use(g, 0, 'Debris Dragon')) dflt(g);
  if (!H.find(g, 0, 'm', 'Lonefire Blossom')) return { ok: false, msg: 'Lonefire not revived (setup): ' + H.show(g) };
  const o = offer(g, 0, 'Lonefire Blossom'); if (!o) return { ok: false, msg: 'Lonefire Blossom effect not offered (want offered): ' + H.show(g) };
  E.act(g, [o.key]); const seen = []; drive(g, idleA, g => seen.push(H.show(g).slice(0, 120)));
  const dandy = names(g, 0, 'm').includes('Dandylion');
  if (VERBOSE) console.log(g.log.slice(-12).join("\n"));
  return { ok: !dandy, msg: `offered: true; after it resolves Dandylion Special Summoned: ${dandy} (want false: resolves without effect); field ${names(g, 0, 'm')}` };
});

// Swap Frog: "This effect cannot activate if this card is Summoned as Chain Link 2(+) (by Call of the Haunted)."
const swapCall = cl2 => {
  const g = duel({ hand: cl2 ? ['Reinforcement of the Army'] : [], st: [{ n: 'Call of the Haunted', pos: 'set' }], gy: ['Swap Frog'], deckTop: ['Marauding Captain', 'Treeborn Frog', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle');
  if (cl2) { E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Reinforcement of the Army').key]); for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'respond' && offer(g, 0, 'Call of the Haunted')); i++) dflt(g); }
  const call = offer(g, 0, 'Call of the Haunted'); if (!call) throw new Error('Call not offered: ' + H.show(g));
  E.act(g, [call.key]); let saw = false;
  drive(g, idleA, g => { if (offer(g, 0, 'Swap Frog') && g.prompt.type !== 'idle') saw = true; if (g.prompt.type === 'pick' && /Special Summon/.test(g.prompt.text) && g.prompt.opts.some(o => H.name(g, o.u) === 'Swap Frog')) E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Swap Frog').key]); });
  return { saw, on: !!H.find(g, 0, 'm', 'Swap Frog') };
};
report('Swap Frog: its "when Summoned" effect is offered when Call of the Haunted is Chain Link 1 (control)', () => { const r = swapCall(false); return { ok: r.on && r.saw, msg: `Swap Frog on field ${r.on}, effect offered ${r.saw} (want true)` }; });
report('Swap Frog: Summoned by Call of the Haunted at Chain Link 2, its effect misses the timing', () => { const r = swapCall(true); return { ok: r.on && !r.saw, msg: `Swap Frog on field ${r.on}, effect offered ${r.saw} (want false)` }; });

// Dupe Frog: "will NOT activate if used as Fusion or Synchro Material"; "WILL activate if destroyed by Battle".
report('Dupe Frog: used as Synchro Material, its search does not activate', () => {
  const g = duel({ m: ['Dupe Frog', 'Junk Synchron'], extra: ['Ally of Justice Catastor'], deckTop: ['Treeborn Frog', ...filler] }, {});
  H.passUntil(g, p => p.type === 'idle');
  const sy = g.prompt.opts.find(o => H.name(g, o.u) === 'Ally of Justice Catastor'); if (!sy) return { ok: false, msg: 'no Synchro Summon offered: ' + H.show(g) };
  E.act(g, [sy.key]); let saw = false;
  drive(g, g => idleA(g) && !!H.find(g, 0, 'm', 'Ally of Justice Catastor'), g => { if (g.prompt.type !== 'idle' && offer(g, 0, 'Dupe Frog')) saw = true; if (g.prompt.type === 'pick') { const ks = g.prompt.opts.filter(o => /Dupe Frog|Junk Synchron/.test(H.name(g, o.u))).map(o => o.key); if (ks.length >= g.prompt.min) { E.act(g, ks.slice(0, Math.max(g.prompt.max || ks.length, g.prompt.min))); } } });
  const syn = !!H.find(g, 0, 'm', 'Ally of Justice Catastor');
  return { ok: syn && !saw, msg: `Catastor Synchro Summoned ${syn}; Dupe Frog's effect offered ${saw} (want false)` };
});
report('Dupe Frog: destroyed by battle, its search activates (control)', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: [{ n: 'Dupe Frog', pos: 'atk' }], deckTop: ['Treeborn Frog', ...filler] });
  toBattle(g); attack(g, 'Vorse Raider', 'Dupe Frog'); let saw = false;
  drive(g, g => idleA(g) && g.p[1].gy.some(c => E.name(c) === 'Dupe Frog'), g => { if (g.prompt.p === 1 && g.prompt.type !== 'idle' && offer(g, 1, 'Dupe Frog')) saw = true; });
  return { ok: saw, msg: `Dupe Frog's effect offered: ${saw} (want true)` };
});

// Threatening Roar: "You cannot activate Threatening Roar during your own turn."
report('Threatening Roar: not offered during your own turn, offered during the opponent\'s', () => {
  const g = duel({ st: [{ n: 'Threatening Roar', pos: 'set' }], m: ['Vorse Raider'] }, { st: [{ n: 'Threatening Roar', pos: 'set' }] });
  let own = false, opp = false;
  H.passUntil(g, p => p.type === 'idle'); if (offer(g, 0, 'Threatening Roar')) own = true;
  E.act(g, [g.prompt.opts.find(o => /Battle/.test(o.label)).key]);
  for (let i = 0; i < 20 && g.prompt && !idleA(g); i++) { if (offer(g, 1, 'Threatening Roar')) opp = true; if (offer(g, 0, 'Threatening Roar')) own = true; dflt(g); }
  return { ok: !own && opp, msg: `A (turn player) offered Roar: ${own} (want false); B offered at A's Battle Phase: ${opp} (want true)` };
});

// Necro Gardna: "If multiple Necro Gardna are removed from play, they will not each negate one attack. Instead, they will all negate your opponent's next attack."
report('Necro Gardna: two used before any attack negate only the next attack', () => {
  const g = duel({ m: ['Vorse Raider', 'Vorse Raider'] }, { gy: ['Necro Gardna', 'Necro Gardna'] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [g.prompt.opts.find(o => /Battle/.test(o.label)).key]);
  let used = 0;
  for (let i = 0; i < 20 && g.prompt && !idleA(g); i++) { if (used < 2 && g.prompt.p === 1 && use(g, 1, 'Necro Gardna')) { used++; continue; } dflt(g); }
  if (used < 2) return { ok: false, msg: `B could use only ${used} Necro Gardna before attacks (setup): ` + H.show(g) };
  if (g.phase !== 'battle' && g.prompt.opts.find(o => o.key === 'bp')) { E.act(g, ['bp']); drive(g, idleA); }
  const atk = () => { const o = g.prompt.opts.find(o => o.key.startsWith('atk') && H.name(g, o.u) === 'Vorse Raider'); if (!o) return false; E.act(g, [o.key]); if (g.prompt && g.prompt.type === 'pick') dflt(g); drive(g, idleA); return true; };
  atk(); const lp1 = g.p[1].lp; const mid = H.show(g); const second = atk(); const lp2 = g.p[1].lp; if (VERBOSE) console.log(mid, '\n', g.log.slice(-15).join('\n'));
  return { ok: lp1 === 8000 && second && lp2 === 6100, msg: `B LP after attack 1: ${lp1} (want 8000), second attack declared ${second}, B LP after attack 2: ${lp2} (want 6100)` };
});

// Kycoo the Ghost Destroyer: (1) "remove from play up to 2 Monster Cards from their Graveyard" (Graveyard only).
report('Kycoo: its battle damage trigger can\'t remove a monster on the field', () => {
  const g = duel({ m: ['Kycoo the Ghost Destroyer'] }, { m: [{ n: 'Marshmallon', pos: 'atk' }] });
  toBattle(g); attack(g, 'Kycoo the Ghost Destroyer', 'Marshmallon'); let saw = false, ban = [];
  drive(g, idleA, g => { if (g.prompt.p === 0 && g.prompt.type !== 'idle' && offer(g, 0, 'Kycoo the Ghost Destroyer')) { saw = true; E.act(g, [g.prompt.type === 'yesno' ? 'y' : offer(g, 0, 'Kycoo the Ghost Destroyer').key]); } });
  ban = names(g, 1, 'ban');
  return { ok: !saw && g.p[1].lp < 8000, msg: `B LP ${g.p[1].lp} (battle damage dealt); Kycoo's effect offered with an empty opponent GY: ${saw} (want false); B banished: ${ban}` };
});
report('Kycoo: the opponent can\'t Special Summon Chaos Sorcerer (banishing from the GY)', () => {
  const ctl = duel({ hand: ['Chaos Sorcerer'], gy: ['Vorse Raider', 'Marshmallon'] }, {});
  H.passUntil(ctl, p => p.type === 'idle'); const base = !!ctl.prompt.opts.find(o => o.key.startsWith('sp') && H.name(ctl, o.u) === 'Chaos Sorcerer');
  const g = duel({ hand: ['Chaos Sorcerer'], gy: ['Vorse Raider', 'Marshmallon'] }, { m: ['Kycoo the Ghost Destroyer'] });
  H.passUntil(g, p => p.type === 'idle'); const k = !!g.prompt.opts.find(o => o.key.startsWith('sp') && H.name(g, o.u) === 'Chaos Sorcerer');
  return { ok: base && !k, msg: `Chaos Sorcerer offered without Kycoo ${base} (want true), with Kycoo ${k} (want false)` };
});

// Vanity's Fiend: "Cards / Effects that perform Special Summons (ex: Scapegoat) cannot be activated."  Future Fusion: "You CANNOT activate this card if Vanity's Fiend is face-up on the field."
for (const [card, a] of [['Scapegoat', { hand: ['Scapegoat'] }], ['Future Fusion', { hand: ['Future Fusion'], extra: ['Elemental HERO Gaia'], deckTop: ['Elemental HERO Wildheart', 'Giant Rat', ...filler] }]]) {
  report(`Vanity's Fiend: ${card} can't be activated while it is face-up`, () => {
    const c = duel(a, {}); H.passUntil(c, p => p.type === 'idle'); const base = !!offer(c, 0, card);
    const g = duel(a, { m: ["Vanity's Fiend"] }); H.passUntil(g, p => p.type === 'idle'); const v = !!offer(g, 0, card);
    return { ok: base && !v, msg: `${card} offered without Vanity's Fiend ${base} (want true), with it ${v} (want false)` };
  });
}

// Scapegoat: "If you have already Summoned a monster ... you cannot activate Scapegoat." "You can Set a monster in the same turn you activate Scapegoat."
report('Scapegoat: not after a Normal Summon; a Set is still allowed after it', () => {
  const g = duel({ hand: ['Scapegoat', 'Vorse Raider'] }, {}); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [optKey(g, 'ns:', 'Vorse Raider')]); drive(g, idleA); const after = !!offer(g, 0, 'Scapegoat');
  const h = duel({ hand: ['Scapegoat', 'Vorse Raider'] }, {}); H.passUntil(h, p => p.type === 'idle');
  E.act(h, [offer(h, 0, 'Scapegoat').key]); drive(h, idleA);
  const tokens = h.p[0].m.filter(Boolean).length, set = !!h.prompt.opts.find(o => o.key.startsWith('set') && H.name(h, o.u) === 'Vorse Raider'), ns = !!h.prompt.opts.find(o => o.key.startsWith('ns') && H.name(h, o.u) === 'Vorse Raider');
  return { ok: !after && tokens === 4 && set && !ns, msg: `Scapegoat offered after a Normal Summon ${after} (want false); after Scapegoat: ${tokens} tokens, Set offered ${set} (want true), Normal Summon offered ${ns} (want false)` };
});

// Revived King Ha Des: "Effects that activate in Substep 7 (ex: Mystic Tomato) are negated."
report('Revived King Ha Des: Mystic Tomato destroyed by it gets no effect (control: by a non-Zombie it does)', () => {
  const run = atkr => { const g = duel({ m: [atkr] }, { m: [{ n: 'Mystic Tomato', pos: 'atk' }], deckTop: ['Mystic Tomato', ...filler] });
    toBattle(g); attack(g, atkr, 'Mystic Tomato'); let res = false;
    drive(g, idleA, g => { if (g.prompt.p === 1 && g.prompt.type !== 'idle' && use(g, 1, 'Mystic Tomato')) res = true; });
    return { res, field: names(g, 1, 'm') }; };
  const c = run('Vorse Raider'), h = run('Revived King Ha Des');
  return { ok: c.field.length > 0 && h.field.length === 0, msg: `by Vorse Raider: Tomato used ${c.res}, B field ${c.field} (want a monster); by Ha Des: used ${h.res}, B field ${h.field} (want empty)` };
});

// Evil HERO Malicious Edge: "If your opponent controls only 1 monster and you activate Soul Exchange [on it], you can Tribute that 1 monster to Tribute Summon Malicious Edge."
report('Malicious Edge: Tribute Summoned with the 1 monster taken by Soul Exchange', () => {
  const g = duel({ hand: ['Soul Exchange', 'Evil HERO Malicious Edge'] }, { m: ['Vorse Raider'] }); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [offer(g, 0, 'Soul Exchange').key]); drive(g, idleA);
  const ns = g.prompt.opts.find(o => o.key.startsWith('ns') && H.name(g, o.u) === 'Evil HERO Malicious Edge'); if (!ns) return { ok: false, msg: 'Malicious Edge Normal Summon not offered: ' + H.show(g) };
  E.act(g, [ns.key]); let trib = null;
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && trib == null) { trib = g.prompt.opts.map(o => H.name(g, o.u)).join(','); const o = g.prompt.opts.find(o => H.name(g, o.u) === 'Vorse Raider'); if (o) E.act(g, [o.key]); } else if (g.prompt.type === 'choose' && g.prompt.opts.find(o => /Tribute|1/.test(o.label))) {} });
  const on = !!H.find(g, 0, 'm', 'Evil HERO Malicious Edge'), gone = names(g, 1, 'gy').includes('Vorse Raider');
  return { ok: on && gone, msg: `Tribute choices: ${trib}; Edge on the field ${on}, B's Vorse Raider in B's GY ${gone} (want both true)` };
});

// Mobius the Frost Monarch: "The (1) effect CANNOT ACTIVATE if Mobius was Tribute Summoned as Chain Link 2+ by Ultimate Offering."
const mobius = cl2 => {
  const g = duel({ hand: ['Mobius the Frost Monarch', 'Mystical Space Typhoon'], m: ['Vorse Raider'], st: [{ n: 'Ultimate Offering', pos: 'up' }] }, { st: [{ n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle');
  if (cl2) { E.act(g, [offer(g, 0, 'Mystical Space Typhoon').key]); for (let i = 0; i < 10 && g.prompt && !(g.prompt.type === 'respond' && offer(g, 0, 'Ultimate Offering')); i++) dflt(g);
    const uo = offer(g, 0, 'Ultimate Offering'); if (!uo) throw new Error('Ultimate Offering not offered in the chain: ' + H.show(g)); E.act(g, [uo.key]); }
  else E.act(g, [optKey(g, 'ns:', 'Mobius the Frost Monarch')]);
  let saw = false, sum = false;
  drive(g, g => idleA(g) && sum, g => { if (g.prompt.type !== 'idle' && offer(g, 0, 'Mobius the Frost Monarch')) saw = true;
    if (!sum && g.prompt.p === 0 && g.prompt.type === 'pick' && g.prompt.opts.some(o => H.name(g, o.u) === 'Mobius the Frost Monarch')) { E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Mobius the Frost Monarch').key]); }
    sum = sum || !!H.find(g, 0, 'm', 'Mobius the Frost Monarch'); });
  return { saw, on: !!H.find(g, 0, 'm', 'Mobius the Frost Monarch'), log: g.log.slice(-10).join(' / ') };
};
report('Mobius: Tribute Summoned normally, its effect is offered (control)', () => { const r = mobius(false); return { ok: r.on && r.saw, msg: `Mobius on field ${r.on}, effect offered ${r.saw} (want true)` }; });
report('Mobius: Tribute Summoned by Ultimate Offering at Chain Link 2, its effect misses the timing', () => { const r = mobius(true); return { ok: r.on && !r.saw, msg: `Mobius on field ${r.on}, effect offered ${r.saw} (want false)` + (VERBOSE ? ' :: ' + r.log : '') }; });

// Blackwing - Vayu: "Player B chains D.D. Crow and targets that same Sirocco ... Vayu is not removed from play, and no Blackwing Synchro monster is Special Summoned."
report('Vayu: D.D. Crow on the target leaves Vayu in the GY and summons nothing', () => {
  const g = duel({ gy: ['Blackwing - Vayu the Emblem of Honor', 'Blackwing - Sirocco the Dawn'], extra: ['Blackwing Armed Wing'] }, { hand: ['D.D. Crow'] });
  H.passUntil(g, p => p.type === 'idle'); const v = offer(g, 0, 'Blackwing - Vayu the Emblem of Honor'); if (!v) return { ok: false, msg: 'Vayu not offered: ' + H.show(g) };
  E.act(g, [v.key]); let crow = false;
  drive(g, idleA, g => { if (!crow && g.prompt.p === 1 && use(g, 1, 'D.D. Crow')) { crow = true; return; } if (g.prompt.type === 'pick' && g.prompt.opts.some(o => H.name(g, o.u) === 'Blackwing - Sirocco the Dawn')) E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Blackwing - Sirocco the Dawn').key]); });
  const vgy = names(g, 0, 'gy').includes('Blackwing - Vayu the Emblem of Honor'), aw = !!H.find(g, 0, 'm', 'Blackwing Armed Wing');
  return { ok: crow && vgy && !aw, msg: `Crow used ${crow}; Vayu still in GY ${vgy} (want true); Armed Wing summoned ${aw} (want false); A banished ${names(g, 0, 'ban')}` };
});

// Raiza: "Monarchs don't need to remain on the field to resolve their effects, so destroying them with Bottomless Trap Hole will not negate their effect."
report('Raiza: Bottomless Trap Hole chained to its trigger does not stop the effect', () => {
  const g = duel({ hand: ['Raiza the Storm Monarch'], m: ['Vorse Raider'] }, { m: ['Goblin Zombie'], st: [{ n: 'Bottomless Trap Hole', pos: 'set' }] });
  H.passUntil(g, p => p.type === 'idle'); E.act(g, [optKey(g, 'ns:', 'Raiza the Storm Monarch')]); let bth = false;
  drive(g, idleA, g => { if (g.prompt.type === 'pick' && g.prompt.p === 0 && g.prompt.opts.some(o => H.name(g, o.u) === 'Goblin Zombie')) { E.act(g, [g.prompt.opts.find(o => H.name(g, o.u) === 'Goblin Zombie').key]); return; } if (!bth && g.prompt.p === 1 && use(g, 1, 'Bottomless Trap Hole')) bth = true; });
  const top = g.p[1].deck.length ? E.name(g.p[1].deck[g.p[1].deck.length - 1]) + '|' + E.name(g.p[1].deck[0]) : '';
  const gone = !H.find(g, 1, 'm', 'Goblin Zombie'), raiza = names(g, 0, 'ban').includes('Raiza the Storm Monarch');
  return { ok: bth && raiza && gone && /Goblin Zombie/.test(top), msg: `Bottomless used ${bth}, Raiza banished ${raiza}, Goblin Zombie left the field ${gone}, B's deck ends ${top} (want Goblin Zombie on top)` };
});

// Enemy Controller: "The monster you gain control of is returned during the End Phase, even if it was flipped face-down (by Book of Moon)."
report('Enemy Controller: a taken monster flipped face-down stays until the End Phase, then returns', () => {
  const g = duel({ hand: ['Enemy Controller', 'Book of Moon'], m: ['Vorse Raider'] }, { m: ['Goblin Zombie'] }); H.passUntil(g, p => p.type === 'idle');
  E.act(g, [offer(g, 0, 'Enemy Controller').key]);
  drive(g, idleA, g => { const p = g.prompt; if (p.type === 'choose' && p.opts.some(o => /control/i.test(o.label))) E.act(g, [p.opts.find(o => /control/i.test(o.label)).key]); else if (p.type === 'pick' && p.opts.some(o => H.name(g, o.u) === 'Goblin Zombie') && p.p === 0 && /target|control|Choose/i.test(p.text) && !p.opts.some(o => H.name(g, o.u) === 'Vorse Raider')) E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Goblin Zombie').key]); });
  if (!H.find(g, 0, 'm', 'Goblin Zombie')) return { ok: false, msg: 'control not taken (setup): ' + H.show(g) + ' log ' + g.log.slice(-5).join(' / ') };
  E.act(g, [offer(g, 0, 'Book of Moon').key]); drive(g, idleA);
  const z = H.find(g, 0, 'm', 'Goblin Zombie'), mine = !!z, down = z && (z.pos === 'set' || z.face === 'down' || z.fd || /down/i.test(JSON.stringify(z.pos)));
  E.act(g, ['end']); drive(g, g => g.turnNo >= 2 && g.prompt.p === 1 && g.prompt.type === 'idle');
  const back = !!H.find(g, 1, 'm', 'Goblin Zombie');
  return { ok: mine && back, msg: `after Book of Moon A still controls it: ${mine} (want true, face-down ${down}); back with B next turn: ${back} (want true)` };
});

// Evil HERO Infernal Prodigy: draws in the End Phase when Tributed for a HERO Tribute Summon; "WILL STILL activate if ... removed from play ... after it was Tributed (by Soul Release)"; "will NOT trigger if Prodigy is Tributed to Set a HERO monster."
const prodigy = mode => {
  const g = duel({ hand: ['Evil HERO Malicious Edge', ...(mode === 'release' ? ['Soul Release'] : [])], m: ['Evil HERO Infernal Prodigy', ...(mode === 'set' ? ['Vorse Raider'] : [])] }, { m: ['Goblin Zombie'] });   // a Set takes 2 Tributes here
  H.passUntil(g, p => p.type === 'idle');
  E.act(g, [optKey(g, mode === 'set' ? 'set:' : 'ns:', 'Evil HERO Malicious Edge')]); drive(g, idleA);
  if (!H.find(g, 0, 'm', 'Evil HERO Malicious Edge')) throw new Error('Edge not summoned/set (setup): ' + H.show(g));
  if (mode === 'release') { const sr = offer(g, 0, 'Soul Release'); if (!sr) throw new Error('Soul Release not offered: ' + H.show(g)); E.act(g, [sr.key]);
    drive(g, idleA, g => { const p = g.prompt; if (p.type === 'pick' && p.opts.some(o => H.name(g, o.u) === 'Evil HERO Infernal Prodigy')) E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Evil HERO Infernal Prodigy').key]); }); }
  const hand = g.p[0].hand.length, where = g.p[0].ban.some(c => E.name(c) === 'Evil HERO Infernal Prodigy') ? 'banished' : 'GY';
  E.act(g, ['end']); drive(g, g => g.turnNo >= 2 && g.prompt.p === 1 && g.prompt.type === 'idle', g => { if (g.prompt.p === 0 && g.prompt.type === 'yesno') E.act(g, ['y']); });
  return { drew: g.p[0].hand.length - hand, where };
};
report('Infernal Prodigy: Tributed for a HERO Tribute Summon, draws 1 in the End Phase (control)', () => { const r = prodigy('summon'); return { ok: r.drew === 1, msg: `cards drawn in the End Phase: ${r.drew} (want 1)` }; });
report('Infernal Prodigy: still draws when banished from the GY by Soul Release after being Tributed', () => { const r = prodigy('release'); return { ok: r.where === 'banished' && r.drew === 1, msg: `Prodigy ${r.where}; cards drawn in the End Phase: ${r.drew} (want 1)` }; });
report('Infernal Prodigy: Tributed to Set a HERO, no draw', () => { const r = prodigy('set'); return { ok: r.drew === 0, msg: `cards drawn in the End Phase: ${r.drew} (want 0)` }; });

if (bad) process.exit(1);
