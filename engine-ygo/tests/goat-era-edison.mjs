// Goat-era scripts ported to Edison (shared cards, 2026-12-03): one guard per card (two where the change has two parts), each
// checking the 2010 behavior in play/.audit/goat-era/port-list.json. Most are cases the modern script gets wrong.
//   node play/engine-ygo/tests/goat-era-edison.mjs
import { load } from '../test.mjs';
import { make } from './_drive.mjs';
const ctx = await load(), E = ctx.EdisonEngine; E.init(ctx.FORMATS.edison.cards, { format: 'edison' });
const H = make(E), filler = Array(10).fill('Mystic Tomato');
const duel = (a, b, extra = {}) => E.newDuel({ decks: [H.deck(), H.deck()], seed: 1, first: 0, noShuffle: true, names: ['A', 'B'], yv: E.defaultYv, ...extra,
  board: [{ deckTop: filler, ...a }, { deckTop: filler, ...b }] });
let bad = 0; const report = (what, fn) => { let r; try { r = fn(); } catch (e) { r = { ok: false, msg: e.message.slice(0, 500) }; } if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${what}: ${r.msg}`); };
const names = (g, p, z) => g.p[p][z].filter(Boolean).map(c => E.name(c));
const has = (g, p, z, n) => names(g, p, z).includes(n);
const count = (g, p, z, n) => names(g, p, z).filter(x => x === n).length;
const optOf = (g, n, kind = 'act') => g.prompt && g.prompt.opts.find(o => o.kind === kind && o.u != null && H.name(g, o.u) === n);
const actOf = (g, n) => optOf(g, n, 'act');
const logHas = (g, re) => g.log.some(l => re.test(l));
const revealed = g => logHas(g, /revealed|looked at/);
const atA = g => g.prompt && g.prompt.type === 'idle' && g.prompt.p === 0;
// answer prompts until stop(g) (default: A at a free action). on(g) may answer first (return true when it did); otherwise
// response windows pass, yes/no says no, picks take the first options, and a player at a free action ends the Battle Phase or the turn
const drive = (g, on = () => false, stop = atA, n = 120) => {
  for (let i = 0; i < n && g.prompt && g.winner == null && !stop(g); i++) {
    if (on(g)) continue; const p = g.prompt;
    if (p.type === 'idle') { const k = p.opts.find(o => o.key === 'endbp') || p.opts.find(o => o.key === 'end'); E.act(g, [k.key]); continue; }
    E.act(g, p.type === 'respond' ? ['pass'] : p.type === 'yesno' ? ['n'] : p.opts.slice(0, Math.max(p.min || 0, 1)).map(o => o.key));
  }
};
// an on() handler that uses card n's effect whenever it is offered (yes/no or an activation), counting the offers
const use = n => { const h = g => { const p = g.prompt;
  if (p.type === 'yesno' && (p.text || '').includes(n)) { h.offered++; E.act(g, ['y']); return true; }
  if ((p.type === 'respond' || p.type === 'idle') && actOf(g, n) && !h.done) { h.offered++; h.done = true; E.act(g, [actOf(g, n).key]); return true; }
  return false; }; h.offered = 0; h.done = false; return h; };
const both = (...hs) => g => hs.some(h => h(g));
const toBattle = g => { drive(g); E.act(g, ['bp']); drive(g); };
const attack = (g, targetName) => { const o = g.prompt.opts.find(o => o.kind === 'atk' && (targetName == null ? o.t == null : o.t != null && H.name(g, o.t) === targetName));
  if (!o) throw new Error(`no attack on ${targetName || 'direct'}: ` + H.show(g)); E.act(g, [o.key]); };

/* ---------- Altar for Tribute: a Sheep Token can be the cost, 0 LP gained ---------- */
report('Altar for Tribute: a Token can be Tributed (no LP gained)', () => {
  const g = duel({ hand: ['Scapegoat'], st: [{ n: 'Altar for Tribute', pos: 'set' }] }, {});
  E.act(g, [actOf(g, 'Scapegoat').key]); drive(g);
  const tok0 = g.p[0].m.filter(Boolean).length; const a = actOf(g, 'Altar for Tribute');
  if (!a) return { ok: false, msg: `Altar for Tribute not offered with only ${tok0} Sheep Tokens (want offered)` };
  E.act(g, [a.key]); drive(g);
  const tok = g.p[0].m.filter(Boolean).length;
  return { ok: tok0 === 4 && tok === 3 && g.p[0].lp === 8000, msg: `Tokens ${tok0} -> ${tok} (want 4 -> 3), LP ${g.p[0].lp} (want 8000)` };
});

/* ---------- Behemoth the King of All Animals: at Level 5 (Cost Down), the 1-Tribute 2000 ATK summon is still offered ---------- */
const behemoth = k => {
  const g = duel({ m: ['Vorse Raider'], hand: ['Cost Down', 'Behemoth the King of All Animals', 'Mystic Tomato'] }, {});
  E.act(g, [actOf(g, 'Cost Down').key]); drive(g, g => { const p = g.prompt; if (p.type === 'pick' && p.p === 0) { const o = p.opts.find(o => H.name(g, o.u) === 'Mystic Tomato'); if (o) { E.act(g, [o.key]); return true; } } return false; });
  E.act(g, [optOf(g, 'Behemoth the King of All Animals', 'ns').key]);
  const ch = g.prompt.type === 'choose' ? g.prompt.opts.map(o => o.label) : [];
  if (ch.length) E.act(g, [k]); drive(g, g => { const p = g.prompt; if (p.type === 'yesno' && p.p === 0) { E.act(g, ['n']); return true; } return false; });
  const b = g.p[0].m.find(c => c && E.name(c) === 'Behemoth the King of All Animals');
  return { ch, atk: b ? b.atk : null, log: g.log.slice(-4).join(' / ') };
};
report('Behemoth: after Cost Down, both the 2000 ATK (1 Tribute) and 2700 ATK summons are offered', () => {
  const a = behemoth('c0'), b = behemoth('c1');
  return { ok: a.ch.length === 2 && [a.atk, b.atk].sort().join() === '2000,2700', msg: `${a.ch.length} summon ways offered; ATK ${a.atk} / ${b.atk} (want 2000 and 2700)${a.atk == null || b.atk == null ? ' | ' + a.log + ' | ' + b.log : ''}` };
});

/* ---------- the 2010 rule for monster effects that add or summon from the Deck: they activate with no valid card left, and the
   cards are shown (Edison rulings for Sangan, Witch of the Black Forest and Gravekeeper's Spy). The modern scripts aren't offered. ---------- */
// after the activation the cards were shown (Duel.GoatConfirm: the Deck to its owner, logged "looked at", the hand to the opponent)
const shownAfter = (g, n) => { const i = g.log.findIndex(l => l.includes(`activated ${n}`)); return i >= 0 && g.log.slice(i).some(l => /revealed|looked at/.test(l)); };
const noFind = (what, n, h, g, extra = '') => ({ ok: h.offered >= 1 && shownAfter(g, n) && (extra === '' || extra === true), msg: `${what}: effect offered ${h.offered} (want 1), cards shown after it ${shownAfter(g, n)} (want true)${extra === '' || extra === true ? '' : ' ' + extra}` });
// B's monster in Attack Position is destroyed by A's Vorse Raider (1900)
const destroyedByBattle = n => { const g = duel({ m: ['Vorse Raider'] }, { m: [n] }); toBattle(g); attack(g, n); const h = use(n); drive(g, h); return [g, h]; };

report('Birdface: destroyed by battle with no Harpie Lady in the Deck, its effect still activates', () => { const [g, h] = destroyedByBattle('Birdface'); return noFind('Birdface', 'Birdface', h, g); });
report('Hyena: destroyed by battle with no Hyena in the Deck, its effect still activates', () => { const [g, h] = destroyedByBattle('Hyena'); return noFind('Hyena', 'Hyena', h, g); });
report('UFO Turtle: destroyed by battle with no FIRE 1500 or less in the Deck, its effect still activates', () => { const [g, h] = destroyedByBattle('UFO Turtle'); return noFind('UFO Turtle', 'UFO Turtle', h, g); });

report('Bubonic Vermin: flipped with no Bubonic Vermin in the Deck, its FLIP effect still activates', () => {
  const g = duel({ m: [{ n: 'Bubonic Vermin', pos: 'set' }] }, {}); const h = use('Bubonic Vermin');
  E.act(g, [optOf(g, 'Bubonic Vermin', 'flip').key]); drive(g, h);
  const act = g.log.some(l => l.includes('activated Bubonic Vermin'));
  return { ok: act && shownAfter(g, 'Bubonic Vermin'), msg: `FLIP effect activated ${act} (offered ${h.offered}), Deck shown ${shownAfter(g, 'Bubonic Vermin')} (want true, true)` };
});

report('Dark Scorpion - Meanae the Thorn: battle damage with no Dark Scorpion card in the Deck or GY, its effect still activates', () => {
  const g = duel({ m: ['Dark Scorpion - Meanae the Thorn'] }, {}); toBattle(g); attack(g, null); const h = use('Dark Scorpion - Meanae the Thorn'); drive(g, h);
  return noFind('Meanae', 'Dark Scorpion - Meanae the Thorn', h, g, g.p[1].lp < 8000 ? true : `(no battle damage dealt: B at ${g.p[1].lp})`);
});

// Mystic Swordsman LV2 / LV4 destroy Sangan by battle, then in the End Phase the level-up is offered with no next level in hand or Deck
const swordsman = (n, pos) => { const g = duel({ m: [n] }, { m: [{ n: 'Sangan', pos }] }); toBattle(g); attack(g, 'Sangan'); const h = use(n);
  drive(g, h, g => g.tp === 1 && g.prompt && g.prompt.type === 'idle'); return [g, h]; };
report('Mystic Swordsman LV2: End Phase level-up offered with no LV4 in hand or Deck; LV2 goes to the GY', () => {
  const [g, h] = swordsman('Mystic Swordsman LV2', 'def'); const gy = has(g, 0, 'gy', 'Mystic Swordsman LV2');
  return noFind('LV2', 'Mystic Swordsman LV2', h, g, gy ? true : '(LV2 not in the GY)');
});
report('Mystic Swordsman LV4: End Phase level-up offered with no LV6 in hand or Deck; LV4 goes to the GY', () => {
  const [g, h] = swordsman('Mystic Swordsman LV4', 'atk'); const gy = has(g, 0, 'gy', 'Mystic Swordsman LV4');
  return noFind('LV4', 'Mystic Swordsman LV4', h, g, gy ? true : '(LV4 not in the GY)');
});

report('Peten the Dark Clown: the last Peten sent to the GY still offers its effect; Peten is banished', () => {
  const g = duel({ m: ['Peten the Dark Clown'] }, { m: ['Vorse Raider'] }); toBattle(g); attack(g, 'Vorse Raider'); const h = use('Peten the Dark Clown'); drive(g, h);
  const ban = has(g, 0, 'ban', 'Peten the Dark Clown');
  return noFind('Peten', 'Peten the Dark Clown', h, g, ban ? true : '(Peten not banished)');
});

report('Release Restraint: activated with no Gearfried the Swordmaster in hand or Deck; Iron Knight is Tributed', () => {
  const g = duel({ m: ['Gearfried the Iron Knight'], st: [{ n: 'Release Restraint', pos: 'set' }] }, {}); const h = use('Release Restraint'); h(g); drive(g);
  const gone = has(g, 0, 'gy', 'Gearfried the Iron Knight');
  return noFind('Release Restraint', 'Release Restraint', h, g, gone ? true : '(Iron Knight not in the GY)');
});

const summonNoFind = n => { const g = duel({ hand: [n] }, {}); const h = use(n); E.act(g, [optOf(g, n, 'ns').key]); drive(g, h); return noFind(n, n, h, g); };
report('Senju of the Thousand Hands: Normal Summoned with no Ritual Monster in the Deck, its effect still activates', () => summonNoFind('Senju of the Thousand Hands'));
report('Sonic Bird: Normal Summoned with no Ritual Spell in the Deck, its effect still activates', () => summonNoFind('Sonic Bird'));

// an on() handler: when player p may respond while card `on` is on the chain, activate card n (then pick tgt for its target)
const chainTo = (p, on, n, tgt) => { const h = g => { const P = g.prompt;
  if (!h.done && P.p === p && P.type === 'respond' && g.chain.some(L => L.c && E.name(L.c) === on) && actOf(g, n)) { h.done = true; E.act(g, [actOf(g, n).key]); return true; }
  if (h.done && !h.picked && tgt && P.p === p && P.type === 'pick' && P.opts.some(o => H.name(g, o.u) === tgt)) { h.picked = true; E.act(g, [P.opts.find(o => H.name(g, o.u) === tgt).key]); return true; }
  return false; }; h.done = false; return h; };
// every card move, with what destroyed it (battle or effect)
const watchMoves = g => { const out = []; g.hooks = { ev: (g, e) => { if (e.type === 'move' && e.c) out.push({ n: E.name(e.c), from: e.from, to: e.to, reason: e.reason, battle: e.battle, destroyed: e.destroyed }); } }; return out; };

/* ---------- Continuous Destruction Punch: decided at damage calculation, so the attacker is destroyed even when the defender leaves ---------- */
report('Continuous Destruction Punch: Card Trooper (400) hits a Set Penguin Soldier (DEF 500) that bounces itself: Card Trooper is still destroyed', () => {
  const g = duel({ m: ['Card Trooper'] }, { m: [{ n: 'Penguin Soldier', pos: 'set' }], st: [{ n: 'Continuous Destruction Punch', pos: 'up' }] });
  toBattle(g); attack(g, 'Penguin Soldier'); const h = use('Penguin Soldier'); let picked = false;
  drive(g, both(h, g => { const p = g.prompt; if (p.p === 1 && p.type === 'pick' && !picked && p.opts.some(o => H.name(g, o.u) === 'Penguin Soldier')) { picked = true; E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Penguin Soldier').key]); return true; }
    if (p.p === 1 && p.type === 'pick' && picked && p.min === 0) { E.act(g, []); return true; } return false; }));
  const back = has(g, 1, 'hand', 'Penguin Soldier'), gone = has(g, 0, 'gy', 'Card Trooper');
  return { ok: back && gone, msg: `Penguin back in hand ${back}; Card Trooper destroyed ${gone} (want true, true)` };
});

/* ---------- Disc Fighter: it always triggers, and Defense Position and DEF 2000+ are checked when the effect resolves ---------- */
// Edison ruling: after the face-down monster is flipped, Micro Ray can drop its DEF under 2000 and it isn't destroyed by the effect
// (it then loses the battle instead). The modern script resolves at the attack, before the flip, and destroys it.
report('Disc Fighter: the Set Big Shield Gardna flips, Micro Ray makes its DEF 0: not destroyed by the effect (battle instead)', () => {
  const g = duel({ m: ['Disc Fighter'] }, { m: [{ n: 'Big Shield Gardna', pos: 'set' }], st: [{ n: 'Micro Ray', pos: 'set' }] });
  const mv = watchMoves(g); toBattle(g); attack(g, 'Big Shield Gardna'); let ray = false, picked = false;
  drive(g, g => { const p = g.prompt, bs = g.p[1].m.find(c => c && E.name(c) === 'Big Shield Gardna');
    if (!ray && p.p === 1 && p.type === 'respond' && bs && bs.pos !== 'set' && actOf(g, 'Micro Ray')) { ray = true; E.act(g, [actOf(g, 'Micro Ray').key]); return true; }
    if (ray && !picked && p.p === 1 && p.type === 'pick' && p.opts.some(o => H.name(g, o.u) === 'Big Shield Gardna')) { picked = true; E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Big Shield Gardna').key]); return true; }
    return false; });
  const d = mv.find(m => m.n === 'Big Shield Gardna' && m.from === 'm'), act = logHas(g, /activated Disc Fighter/);
  return { ok: ray && act && !!d && d.reason === 'battle', msg: `Micro Ray after the flip ${ray}; Disc Fighter's effect activated ${act}; Big Shield Gardna left the field by ${d ? d.reason : 'nothing'} (want battle, not effect)` };
});

/* ---------- Hallowed Life Barrier: damage becomes 0, but your monster is still destroyed by battle ---------- */
report('Hallowed Life Barrier: the weaker defender is still destroyed by battle; no damage taken', () => {
  const g = duel({ m: ['Vorse Raider'] }, { m: ['Mystic Tomato'], hand: ['Vorse Raider'], st: [{ n: 'Hallowed Life Barrier', pos: 'set' }] });
  toBattle(g); attack(g, 'Mystic Tomato'); const h = use('Hallowed Life Barrier'); drive(g, h);
  const gone = has(g, 1, 'gy', 'Mystic Tomato');
  return { ok: h.done && gone && g.p[1].lp === 8000, msg: `Barrier used ${h.done}; Mystic Tomato destroyed ${gone} (want true); B's LP ${g.p[1].lp} (want 8000)` };
});

/* ---------- Helping Robo for Combat: the draw happens while the destroyed monster is still on the field ---------- */
report('Helping Robo for Combat: it draws while the monster it destroyed is still on the field', () => {
  const g = duel({ m: ['Helping Robo for Combat'] }, { m: ['Mystic Tomato'] }); let onField = null, drew = false;
  g.hooks = { ev: (g, e) => { if (e.type === 'move' && e.from === 'deck' && e.to === 'hand' && e.reason === 'draw' && !drew) { drew = true; onField = has(g, 1, 'm', 'Mystic Tomato'); } } };
  toBattle(g); attack(g, 'Mystic Tomato'); drive(g, use('Helping Robo for Combat'));
  return { ok: drew && onField === true && has(g, 1, 'gy', 'Mystic Tomato'), msg: `drew ${drew}; Mystic Tomato still on the field at the draw ${onField} (want true); in the GY after ${has(g, 1, 'gy', 'Mystic Tomato')}` };
});

/* ---------- Hino-Kagu-Tsuchi: a skipped Draw Phase moves the discard to the Standby Phase ---------- */
report("Hino-Kagu-Tsuchi: after Time Seal skips B's Draw Phase, B discards the hand in the Standby Phase", () => {
  const g = duel({ m: ['Hino-Kagu-Tsuchi'], st: [{ n: 'Time Seal', pos: 'set' }] }, { hand: ['Vorse Raider', 'Sangan'] });
  E.act(g, [actOf(g, 'Time Seal').key]); drive(g); toBattle(g); attack(g, null); drive(g);
  const deck1 = g.p[1].deck.length; E.act(g, [g.prompt.opts.find(o => o.key === 'endbp').key]); drive(g, () => false, g => g.tp === 1 && g.phase === 'main1');
  const i = g.log.findIndex(l => /B entered the Standby Phase/.test(l)), j = g.log.findIndex(l => /B discarded Vorse Raider/.test(l));
  return { ok: g.p[1].lp === 5200 && g.p[1].deck.length === deck1 && g.p[1].hand.length === 0 && i >= 0 && j > i, msg: `B took ${8000 - g.p[1].lp} (want 2800); B drew ${deck1 - g.p[1].deck.length} (want 0); B's hand ${g.p[1].hand.length} (want 0); discarded in the Standby Phase ${i >= 0 && j > i}` };
});

/* ---------- Horn of Light: doesn't miss the timing when its monster is Tributed for a Tribute Summon ---------- */
report('Horn of Light: its monster Tributed for a Tribute Summon, Horn still returns to the Deck (pay 500)', () => {
  const g = duel({ m: ['Mystic Tomato'], hand: ['Horn of Light', 'Dark Ruler Ha Des'] }, {});
  E.act(g, [actOf(g, 'Horn of Light').key]); drive(g);
  E.act(g, [optOf(g, 'Dark Ruler Ha Des', 'ns').key]); const h = use('Horn of Light'); drive(g, h);
  const inDeck = has(g, 0, 'deck', 'Horn of Light');
  return { ok: has(g, 0, 'm', 'Dark Ruler Ha Des') && h.offered >= 1 && inDeck && g.p[0].lp === 7500, msg: `Dark Ruler Ha Des out ${has(g, 0, 'm', 'Dark Ruler Ha Des')}; Horn's effect offered ${h.offered} (want 1); Horn in the Deck ${inDeck}; LP ${g.p[0].lp} (want 7500)` };
});

/* ---------- Jirai Gumo: the coin is part of declaring the attack (a cost): no chain, and not tossed again on a replay ---------- */
const coins = g => g.log.filter(l => /^(Heads|Tails)(, (Heads|Tails))*\.$/.test(l)).length;
report('Jirai Gumo: its attack opens no chain for the coin', () => {
  const g = duel({ m: ['Jirai Gumo'] }, {}); toBattle(g); attack(g, null); let onChain = false;
  drive(g, g => { if (g.chain.some(L => L.c && E.name(L.c) === 'Jirai Gumo')) onChain = true; return false; });
  const act = logHas(g, /activated Jirai Gumo/);
  return { ok: coins(g) === 1 && !act && !onChain, msg: `coin tossed ${coins(g)} (want 1); Jirai Gumo activated ${act || onChain} (want false); B took ${8000 - g.p[1].lp}` };
});
// the attack option's label: the coin call comes before the target question, so it reads just "Attack", never "Attack directly"
// while the opponent has a monster (fixed in engine-ygo.js attackTargets, 2026-12-03)
report('Jirai Gumo: with a monster to attack, its attack is labeled "Attack", not "Attack directly"', () => {
  const g = duel({ m: ['Jirai Gumo'] }, { m: ['Mystic Tomato'] }); toBattle(g);
  const L = g.prompt.opts.filter(o => o.kind === 'atk').map(o => o.label);
  return { ok: L.length > 0 && !L.includes('Attack directly') && L.includes('Attack'), msg: `labels: ${L.join(' | ')}` };
});
report('Jirai Gumo: on a replay (Scapegoat) it attacks again with no second coin toss', () => {
  const g = duel({ m: ['Jirai Gumo'] }, { m: ['Mystic Tomato'], st: [{ n: 'Scapegoat', pos: 'set' }] }); toBattle(g);
  E.act(g, [g.prompt.opts.find(o => o.kind === 'atk').key]);
  const sg = use('Scapegoat'); let replay = false;
  drive(g, both(g => { const p = g.prompt; if (p.p === 1 && p.type === 'respond' && !sg.done && actOf(g, 'Scapegoat')) return sg(g); return false; },
    g => { const p = g.prompt; if (p.p === 0 && p.type === 'yesno' && /Attack again/.test(p.text || '')) { replay = true; E.act(g, ['y']); return true; } return false; }));
  const hits = g.log.filter(l => /^Jirai Gumo attacks/.test(l)).length;
  return { ok: sg.done && replay && hits === 2 && coins(g) === 1, msg: `Scapegoat ${sg.done}; replay ${replay}; attack declared ${hits} times (want 2); coins tossed ${coins(g)} (want 1)` };
});

/* ---------- Mysterious Puppeteer: gains 500 for its own Normal Summon ---------- */
report('Mysterious Puppeteer: Normal Summoned on an empty board, LP 8000 -> 8500', () => {
  const g = duel({ hand: ['Mysterious Puppeteer'] }, {}); E.act(g, [optOf(g, 'Mysterious Puppeteer', 'ns').key]); drive(g, use('Mysterious Puppeteer'));
  return { ok: g.p[0].lp === 8500, msg: `LP ${g.p[0].lp} (want 8500)` };
});

/* ---------- Skull Knight 2: a Tribute Set counts; a Skull Knight 2 Tributed from the opponent's side does nothing ---------- */
report('Skull Knight 2: Tributed to Set Dark Ruler Ha Des, another Skull Knight 2 comes from the Deck', () => {
  const g = duel({ m: ['Skull Knight 2'], hand: ['Dark Ruler Ha Des'], deckTop: ['Skull Knight 2', ...filler] }, {});
  E.act(g, [optOf(g, 'Dark Ruler Ha Des', 'set').key]); drive(g, use('Skull Knight 2'));
  return { ok: has(g, 0, 'm', 'Dark Ruler Ha Des') && count(g, 0, 'm', 'Skull Knight 2') === 1 && count(g, 0, 'deck', 'Skull Knight 2') === 0, msg: `Dark Ruler Ha Des Set ${has(g, 0, 'm', 'Dark Ruler Ha Des')}; Skull Knight 2 on the field ${count(g, 0, 'm', 'Skull Knight 2')} (want 1)` };
});
report("Skull Knight 2: the opponent's one Tributed through Soul Exchange for Dark Ruler Ha Des: nothing is summoned", () => {
  const g = duel({ hand: ['Soul Exchange', 'Dark Ruler Ha Des'], deckTop: ['Skull Knight 2', ...filler] }, { m: ['Skull Knight 2'], deckTop: ['Skull Knight 2', ...filler] });
  E.act(g, [actOf(g, 'Soul Exchange').key]); drive(g);
  E.act(g, [optOf(g, 'Dark Ruler Ha Des', 'ns').key]); const h = use('Skull Knight 2'); drive(g, h);
  const sk = count(g, 0, 'm', 'Skull Knight 2') + count(g, 1, 'm', 'Skull Knight 2');
  return { ok: has(g, 0, 'm', 'Dark Ruler Ha Des') && has(g, 1, 'gy', 'Skull Knight 2') && sk === 0 && h.offered === 0, msg: `Dark Ruler Ha Des out ${has(g, 0, 'm', 'Dark Ruler Ha Des')}; B's Skull Knight 2 Tributed ${has(g, 1, 'gy', 'Skull Knight 2')}; Skull Knight 2 summoned ${sk}, effect offered ${h.offered} (want 0, 0)` };
});

/* ---------- Summoner of Illusions: Tributing the monster is a cost, paid on activation ---------- */
report('Summoner of Illusions: Divine Wrath negates it, the Tributed Vorse Raider is still gone', () => {
  const g = duel({ m: [{ n: 'Summoner of Illusions', pos: 'set' }, 'Vorse Raider'], extra: ['Gaia the Dragon Champion'] }, { st: [{ n: 'Divine Wrath', pos: 'set' }], hand: ['Sangan'] });
  E.act(g, [optOf(g, 'Summoner of Illusions', 'flip').key]); let paid = null;
  const h = chainTo(1, 'Summoner of Illusions', 'Divine Wrath');
  drive(g, both(g => { if (paid == null && g.prompt.p === 1 && g.prompt.type === 'respond' && g.chain.some(L => L.c && E.name(L.c) === 'Summoner of Illusions')) paid = has(g, 0, 'gy', 'Vorse Raider'); return false; }, h,
    g => { const p = g.prompt; if (p.p === 0 && p.type === 'pick' && p.opts.some(o => H.name(g, o.u) === 'Vorse Raider')) { E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Vorse Raider').key]); return true; } return false; }));
  const gaia = has(g, 0, 'm', 'Gaia the Dragon Champion'), vorse = has(g, 0, 'gy', 'Vorse Raider');
  return { ok: h.done && paid === true && vorse && !gaia, msg: `Vorse Raider in the GY when B could respond ${paid} (want true); Divine Wrath used ${h.done}; Vorse in the GY after ${vorse}; Gaia summoned ${gaia} (want false)` };
});

/* ---------- Swords of Concealing Light: a Token is changed to face-up Defense Position ---------- */
// player 0 makes Sheep Tokens (turn 1) and turns one to Attack Position (turn 3); player 1 resolves Swords on turn 4
report('Swords of Concealing Light: a Sheep Token in Attack Position goes to face-up Defense', () => {
  const g = duel({ st: [{ n: 'Scapegoat', pos: 'set' }] }, { hand: ['Swords of Concealing Light'] });
  E.act(g, [actOf(g, 'Scapegoat').key]); drive(g); E.act(g, ['end']); drive(g, () => false, g => atA(g) && g.turnNo === 3);
  const pos = optOf(g, 'Sheep Token', 'pos'); if (!pos) throw new Error('no position change: ' + H.show(g));
  const tok = g.p[0].m.find(c => c && c.u === pos.u); E.act(g, [pos.key]); drive(g); const before = tok.pos;
  E.act(g, ['end']); drive(g, () => false, g => g.prompt.type === 'idle' && g.prompt.p === 1 && g.turnNo === 4);
  E.act(g, [actOf(g, 'Swords of Concealing Light').key]); drive(g, () => false, g => g.prompt.type === 'idle' && g.prompt.p === 1);
  const t = g.p[0].m.find(c => c && c.u === tok.u), others = g.p[0].m.filter(c => c && c.u !== tok.u).map(c => c.pos);
  return { ok: before === 'atk' && t && t.pos === 'def' && others.every(p => p === 'def'), msg: `Token ${before} -> ${t ? t.pos : 'gone'} (want atk -> def, face-up); other Tokens ${others.join(',')}` };
});

/* ---------- Toll: a monster unaffected by it attacks without paying ---------- */
report("Toll: Silent Swordsman LV5 (unaffected by the opponent's Spells) attacks free; Vorse Raider pays 500", () => {
  const run = n => { const g = duel({ m: [n] }, { st: [{ n: 'Toll', pos: 'up' }] }); toBattle(g); attack(g, null); drive(g); return [g.p[0].lp, g.p[1].lp]; };
  const [ss, ssB] = run('Silent Swordsman LV5'), [vr, vrB] = run('Vorse Raider');
  return { ok: ss === 8000 && ssB === 5700 && vr === 7500, msg: `LP after attacking: Silent Swordsman LV5 ${ss} (want 8000, B at ${ssB}); Vorse Raider ${vr} (want 7500)` };
});

/* ---------- Toon Gemini Elf: the random discard is mandatory ---------- */
report('Toon Gemini Elf: battle damage makes B discard 1 random card, with no yes/no', () => {
  const g = duel({ m: ['Toon Gemini Elf'], st: [{ n: 'Toon World', pos: 'up' }] }, { hand: ['Vorse Raider', 'Sangan'] }); toBattle(g); attack(g, null); let asked = false;
  drive(g, g => { const p = g.prompt; if (p.p === 0 && p.type === 'yesno' && /Toon Gemini Elf/.test(p.text || '')) { asked = true; E.act(g, ['n']); return true; } return false; });
  return { ok: !asked && g.p[1].lp === 6100 && g.p[1].hand.length === 1, msg: `yes/no asked ${asked} (want false); B took ${8000 - g.p[1].lp} (want 1900); B's hand ${g.p[1].hand.length} (want 1)` };
});

/* ---------- Weapon Change: the switch ends when Weapon Change leaves the field ---------- */
report('Weapon Change: switch Marauding Captain to 400/1200, then Mystical Space Typhoon on Weapon Change: back to 1200/400', () => {
  const g = duel({ m: ['Marauding Captain'], st: [{ n: 'Weapon Change', pos: 'up' }], hand: ['Mystical Space Typhoon'] }, {}, { standbyWin: true });
  E.act(g, ['end']); const h = use('Weapon Change'); drive(g, h, g => g.tp === 0 && g.turnNo > 1 && atA(g));
  const cap = () => g.p[0].m.find(c => c && E.name(c) === 'Marauding Captain'); const sw = cap() && `${cap().atk}/${cap().def}`;
  const mst = actOf(g, 'Mystical Space Typhoon'); if (!mst) throw new Error('no MST: ' + H.show(g)); E.act(g, [mst.key]);
  drive(g, g => { const p = g.prompt; if (p.p === 0 && p.type === 'pick' && p.opts.some(o => H.name(g, o.u) === 'Weapon Change')) { E.act(g, [p.opts.find(o => H.name(g, o.u) === 'Weapon Change').key]); return true; } return false; });
  const back = cap() && `${cap().atk}/${cap().def}`;
  return { ok: h.offered >= 1 && sw === '400/1200' && back === '1200/400' && has(g, 0, 'gy', 'Weapon Change'), msg: `offered ${h.offered}; after the switch ${sw} (want 400/1200); after MST ${back} (want 1200/400)` };
});

console.log(bad ? `${bad} FAILED` : 'all ok');
