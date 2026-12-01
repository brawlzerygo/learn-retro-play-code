// Edison errata batch 2: our 2010 scripts in play/engine-ygo/scripts/edison/ against small set-up boards.
//   node play/engine-ygo/tests/edison-errata-2.mjs        (DEBUG=1 prints every prompt)
import { load } from '../test.mjs';
const ctx = await load(); const E = ctx.EdisonEngine; const F = ctx.FORMATS.edison;
E.init(F.cards, { format: 'edison' });
if (process.env.OFFICIAL) { const fs = await import('node:fs');   for (const f of ['c50321796', 'c7391448', 'c71645242', 'c87910978', 'c77565204', 'c80921533', 'c47355498', 'c68005187', 'c80604091'].map(x => x + '.lua')) ctx.YGO_SCRIPTS.edison[f] = fs.readFileSync(new URL('../../.audit/edopro/official/' + f, import.meta.url).pathname.replace(/%20/g, ' '), 'utf8'); }
const DEBUG = !!process.env.DEBUG;
const id = n => { const c = F.cards.find(x => x.n === n); if (!c) throw new Error('no card ' + n); return +c.id; };
const FILL = Array(30).fill(id('Gene-Warped Warwolf'));
function duel(board, extra = [[], []], deckTop = [[], []]) {
  const decks = [0, 1].map(p => ({ name: 'T' + p, main: FILL, extra: extra[p].map(id) }));
  return E.newDuel({ decks, seed: 7, first: 0, noShuffle: true, names: ['A', 'B'], board });
}
const all = g => g.p.flatMap(P => [...P.hand, ...P.m, ...P.st, P.fz, ...P.gy, ...P.ban, ...P.extra, ...P.deck]).filter(Boolean);
const U = (g, n, zone, p) => { const c = all(g).find(c => E.name(c) === n && (!zone || c.zone === zone) && (p == null || c.ctrl === p)); if (!c) throw new Error(`no ${n} in ${zone}`); return c.u; };
const show = g => g.prompt ? `[p${g.prompt.p} ${g.prompt.type}] ${g.prompt.text} :: ${g.prompt.opts.map(o => o.key + '=' + o.label).join(' | ')}` : '(no prompt)';
function act(g, keys) { if (DEBUG) console.log('  ', show(g), '->', JSON.stringify(keys)); E.act(g, keys); }
// answer the current prompt by matching an option: a function of the option, or a label regex
function pick(g, f) {
  const o = g.prompt && g.prompt.opts.find(typeof f === 'function' ? f : o => f.test(o.label));
  if (!o) throw new Error('no option ' + f + ' in ' + show(g)); act(g, [o.key]);
}
const pickU = (g, ...us) => act(g, us.map(u => 'u' + u));
// pass everything until a prompt the test wants (pred) or nothing left; default answers: pass / no / first option
function until(g, pred, n = 60) {
  for (let i = 0; i < n && g.prompt; i++) {
    if (pred(g)) return true;
    const pr = g.prompt;
    if (pr.type === 'respond') act(g, ['pass']);
    else if (pr.type === 'yesno') act(g, ['n']);
    else if (pr.type === 'idle') return false;
    else act(g, pr.opts.slice(0, Math.max(pr.min, 1)).map(o => o.key));
  }
  return false;
}
const idle = g => g.prompt && g.prompt.type === 'idle';
const actKey = (g, u, re) => g.prompt.opts.find(o => o.u === u && o.kind === 'act' && (!re || re.test(o.label)));
const results = [];
function check(name, fn) {
  try { const r = fn(); results.push([name, r === true ? 'ok' : 'FAIL: ' + r]); }
  catch (e) { results.push([name, 'FAIL: ' + e.message]); if (DEBUG) console.error(e); }
}
const where = (g, u) => { const c = all(g).find(c => c.u === u); return c ? `${c.zone}/p${c.ctrl}` : 'gone'; };
const logHas = (g, re) => g.log.some(l => re.test(typeof l === 'string' ? l : l.t || l.text || JSON.stringify(l)));

/* ---------- Brain Control: can take a monster that can't be Normal Summoned (a Synchro) ---------- */
check('Brain Control', () => {
  const g = duel([{ hand: ['Brain Control'] }, { m: ['Stardust Dragon'] }]);
  const bc = U(g, 'Brain Control', 'hand'), sd = U(g, 'Stardust Dragon', 'm');
  const k = actKey(g, bc); if (!k) return 'cannot activate Brain Control against a Synchro Monster';
  act(g, [k.key]);
  until(g, g => g.prompt.type === 'pick'); pickU(g, sd);
  until(g, idle);
  const c = all(g).find(c => c.u === sd);
  return c.ctrl === 0 && g.p[0].lp === 7200 ? true : `Stardust is ${where(g, sd)}, LP ${g.p[0].lp}`;
});

/* ---------- Brionac: target cards on your own field too, more than once a turn ---------- */
check('Brionac, Dragon of the Ice Barrier', () => {
  const g = duel([{ hand: ['Sangan', 'Spirit Reaper'], m: ['Brionac, Dragon of the Ice Barrier', 'Card Trooper'] }, { m: ['Gene-Warped Warwolf'] }]);
  const br = U(g, 'Brionac, Dragon of the Ice Barrier', 'm'), ct = U(g, 'Card Trooper', 'm'), ww = U(g, 'Gene-Warped Warwolf', 'm');
  // 1st use: discard Sangan, return my own Card Trooper
  let k = actKey(g, br); if (!k) return 'no Brionac effect';
  act(g, [k.key]);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === U(g, 'Sangan', 'hand'))); act(g, ['u' + U(g, 'Sangan', 'hand')]);
  if (g.prompt.type === 'pick' && g.prompt.min === 0) act(g, []);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === ct));
  if (!g.prompt.opts.some(o => o.u === ct)) return 'cannot target own card';
  pickU(g, ct); until(g, idle);
  if (where(g, ct) !== 'hand/p0') return 'Card Trooper not returned: ' + where(g, ct);
  // 2nd use the same turn: discard Spirit Reaper, return the opponent's Warwolf
  k = actKey(g, br); if (!k) return 'second use not offered';
  act(g, [k.key]);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === U(g, 'Spirit Reaper', 'hand'))); act(g, ['u' + U(g, 'Spirit Reaper', 'hand')]);
  if (g.prompt.type === 'pick' && g.prompt.min === 0) act(g, []);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === ww)); pickU(g, ww); until(g, idle);
  return where(g, ww) === 'hand/p1' ? true : 'Warwolf ' + where(g, ww);
});


/* ---------- Goyo Guardian: any Tuner works (here a DARK one) ---------- */
check('Goyo Guardian', () => {
  const g = duel([{ m: ['Junk Synchron', 'Sangan'] }, {}], [['Goyo Guardian'], []]);
  const k = g.prompt.opts.find(o => o.kind === 'syn' && o.u === U(g, 'Goyo Guardian', 'extra'));
  if (!k) return 'Synchro Summon not offered with Junk Synchron (DARK Tuner) + Sangan';
  act(g, [k.key]);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => /Junk/.test(o.label))); act(g, ['u' + U(g, 'Junk Synchron', 'm')]);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => /Sangan/.test(o.label))); act(g, ['u' + U(g, 'Sangan', 'm')]);
  if (g.prompt.type === 'pick' && g.prompt.min === 0) act(g, []);
  until(g, idle);
  return g.p[0].m.some(c => c && E.name(c) === 'Goyo Guardian') ? true : 'Goyo not on the field';
});

/* ---------- Black Garden: a face-down Special Summon still gives a Rose Token ---------- */
check('Black Garden', () => {
  const g = duel([{ hand: ['The Shallow Grave'], fz: 'Black Garden', gy: ['Sangan'] }, { gy: ['Spirit Reaper'] }]);
  const k = actKey(g, U(g, 'The Shallow Grave', 'hand')); if (!k) return 'cannot activate The Shallow Grave';
  act(g, [k.key]);
  until(g, idle);
  const tok = p => g.p[p].m.filter(c => c && /Rose/.test(E.name(c))).length;
  const down = g.p.every(P => P.m.some(c => c && c.pos === 'set'));
  if (!down) return 'Shallow Grave did not Summon face-down: ' + g.p.map(P => P.m.filter(Boolean).map(c => E.name(c) + ':' + c.pos)).join(' / ');
  return tok(0) === 1 && tok(1) === 1 ? true : `Rose Tokens: mine ${tok(0)}, theirs ${tok(1)} (want 1 and 1)`;
});

/* ---------- Future Fusion: Materials go to the GY when it resolves; Fusion Summon in the 2nd Standby Phase ---------- */
check('Future Fusion', () => {
  // can't be activated while you can't Special Summon (Vanity's Fiend)
  const g0 = duel([{ hand: ['Future Fusion'], deckTop: ['Elemental HERO Avian', 'Elemental HERO Burstinatrix'] }, { m: ["Vanity's Fiend"] }], [['Elemental HERO Flame Wingman'], []]);
  if (actKey(g0, U(g0, 'Future Fusion', 'hand'))) return "activatable while Vanity's Fiend is face-up";
  const g = duel([{ hand: ['Future Fusion'], deckTop: ['Elemental HERO Avian', 'Elemental HERO Burstinatrix'] }, {}], [['Elemental HERO Flame Wingman'], []]);
  const k = actKey(g, U(g, 'Future Fusion', 'hand')); if (!k) return 'cannot activate Future Fusion';
  act(g, [k.key]);
  until(g, idle);
  const gy = g.p[0].gy.map(E.name);
  if (!gy.includes('Elemental HERO Avian') || !gy.includes('Elemental HERO Burstinatrix')) return 'Materials not in the GY on resolution: GY ' + gy.join(', ');
  // pass turns: my next turn is the 1st Standby, the one after is the 2nd
  let ends = 0;
  for (let i = 0; i < 400 && g.prompt && ends < 5; i++) {
    if (g.p[0].m.some(c => c && E.name(c) === 'Elemental HERO Flame Wingman')) break;
    if (idle(g)) { const e = g.prompt.opts.find(o => o.key === 'end') || g.prompt.opts.find(o => o.key === 'endbp'); act(g, [e.key]); ends++; }
    else until(g, g => idle(g), 1);
  }
  const fw = g.p[0].m.find(c => c && E.name(c) === 'Elemental HERO Flame Wingman');
  return fw && g.turnNo >= 5 ? true : `no Flame Wingman (turn ${g.turnNo}, turns ended ${ends})`;
});

// does player 1 ever get offered a card while we drive to the next idle prompt?
function offered(g, u) { let seen = false; until(g, g => { if (g.prompt.p === 1 && g.prompt.type === 'respond' && g.prompt.opts.some(o => o.u === u)) seen = true; return idle(g); }); return seen; }

/* ---------- Mausoleum of the Emperor: the Summon happens during resolution, so Solemn Judgment can't negate it ---------- */
check('Mausoleum of the Emperor', () => {
  // control: a plain Normal Summon of the same monster gets the Solemn window
  const c0 = duel([{ hand: ['Gene-Warped Warwolf'] }, { st: ['Solemn Judgment'] }]);
  act(c0, [c0.prompt.opts.find(o => o.kind === 'ns').key]);
  if (!offered(c0, U(c0, 'Solemn Judgment', 'st'))) return 'control failed: Solemn not offered on a normal Summon';
  const g = duel([{ hand: ['Caius the Shadow Monarch'], fz: 'Mausoleum of the Emperor' }, { st: ['Solemn Judgment'] }]);
  const k = actKey(g, U(g, 'Mausoleum of the Emperor', 'fz')); if (!k) return 'no Mausoleum effect';
  act(g, [k.key]);
  const sj = U(g, 'Solemn Judgment', 'st'); let seen = false;
  until(g, g => { if (g.prompt.p === 1 && g.prompt.type === 'respond' && g.prompt.opts.some(o => o.u === sj)) seen = true;
    if (g.prompt.type === 'pick' && g.prompt.opts.some(o => /Caius/.test(o.label))) { act(g, [g.prompt.opts.find(o => /Caius/.test(o.label)).key]); return false; }
    return idle(g); });
  const ok = g.p[0].m.some(c => c && E.name(c) === 'Caius the Shadow Monarch');
  if (!ok) return 'Caius not Summoned; LP ' + g.p[0].lp;
  if (seen) return 'Solemn Judgment was offered against the Summon';
  return g.p[0].lp === 7000 ? true : 'LP ' + g.p[0].lp;
});

/* ---------- Necrovalley: negates effects that target the GY, not ones that don't ---------- */
check('Necrovalley', () => {
  const g = duel([{ hand: ['Monster Reborn'], fz: 'Necrovalley', m: ['Red-Eyes Darkness Metal Dragon'], gy: ['Sangan', 'Twin-Headed Behemoth'] }, {}]);
  const sg = U(g, 'Sangan', 'gy'), th = U(g, 'Twin-Headed Behemoth', 'gy');
  // Monster Reborn targets Sangan: negated
  const k = actKey(g, U(g, 'Monster Reborn', 'hand'));
  if (k) { act(g, [k.key]); until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === sg)); pickU(g, sg); until(g, idle);
    if (where(g, sg) !== 'gy/p0') return 'Monster Reborn was not negated: Sangan ' + where(g, sg); }
  // Red-Eyes Darkness Metal Dragon does not target: it works
  const r = actKey(g, U(g, 'Red-Eyes Darkness Metal Dragon', 'm')); if (!r) return 'REDMD effect not offered under Necrovalley';
  act(g, [r.key]);
  until(g, g => { if (g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === th)) { pickU(g, th); return false; } return idle(g); });
  return where(g, th) === 'm/p0' ? true : 'Behemoth ' + where(g, th);
});

/* ---------- Soul Exchange: you may Tribute your own monster instead of the target ---------- */
check('Soul Exchange', () => {
  const g = duel([{ hand: ['Soul Exchange', 'Mobius the Frost Monarch'], m: ['Sangan'] }, { m: ['Gene-Warped Warwolf'] }]);
  const ww = U(g, 'Gene-Warped Warwolf', 'm'), sg = U(g, 'Sangan', 'm');
  act(g, [actKey(g, U(g, 'Soul Exchange', 'hand')).key]);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === ww)); pickU(g, ww); until(g, idle);
  if (g.prompt.opts.some(o => o.key === 'bp')) return 'Battle Phase still offered';
  act(g, [g.prompt.opts.find(o => o.kind === 'ns' && o.u === U(g, 'Mobius the Frost Monarch', 'hand')).key]);
  until(g, g => g.prompt.type === 'pick' && g.prompt.opts.some(o => o.u === sg || o.u === ww));
  const ops = g.prompt.opts.map(o => o.u);
  if (!ops.includes(sg) || !ops.includes(ww)) return 'Tribute choices: ' + g.prompt.opts.map(o => o.label).join(', ');
  pickU(g, sg); until(g, idle);
  return where(g, ww) === 'm/p1' && where(g, sg) === 'gy/p0' && g.p[0].m.some(c => c && E.name(c) === 'Mobius the Frost Monarch') ? true : `Warwolf ${where(g, ww)}, Sangan ${where(g, sg)}`;
});

/* ---------- Ultimate Offering: the Summon happens during resolution, so Solemn Judgment can't negate it ---------- */
check('Ultimate Offering', () => {
  const g = duel([{ hand: ['Gene-Warped Warwolf', 'Sangan'], st: [{ n: 'Ultimate Offering', pos: 'up' }] }, { st: ['Solemn Judgment'] }]);
  const k = actKey(g, U(g, 'Ultimate Offering', 'st')); if (!k) return 'no Ultimate Offering effect';
  act(g, [k.key]);
  const sj = U(g, 'Solemn Judgment', 'st'); let seen = false;
  until(g, g => { if (g.prompt.p === 1 && g.prompt.type === 'respond' && g.prompt.opts.some(o => o.u === sj)) seen = true;
    if (g.prompt.type === 'pick' && g.prompt.opts.some(o => /Warwolf/.test(o.label))) { act(g, [g.prompt.opts.find(o => /Warwolf/.test(o.label)).key]); return false; }
    if (g.prompt.type === 'choose' && g.prompt.opts.some(o => /Summon/.test(o.label))) { act(g, [g.prompt.opts.find(o => /Summon/.test(o.label)).key]); return false; }
    return idle(g); });
  if (!g.p[0].m.some(c => c && E.name(c) === 'Gene-Warped Warwolf')) return 'Warwolf not Summoned; LP ' + g.p[0].lp;
  if (seen) return 'Solemn Judgment was offered against the Summon';
  // still has its own Normal Summon afterwards
  if (!g.prompt.opts.some(o => o.kind === 'ns' && o.u === U(g, 'Sangan', 'hand'))) return 'Normal Summon used up';
  return g.p[0].lp === 7500 ? true : 'LP ' + g.p[0].lp;
});

console.log(results.map(([n, r]) => `${r === 'ok' ? 'ok  ' : 'FAIL'} ${n}${r === 'ok' ? '' : ': ' + r.slice(6)}`).join('\n'));
process.exitCode = results.every(r => r[1] === 'ok') ? 0 : 1;
