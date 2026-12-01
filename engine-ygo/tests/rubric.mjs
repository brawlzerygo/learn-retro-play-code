// The difficulty rubric (Zack, 2026-12-01): every level scored out of 100 on a set of positions with a known best play, in five
// categories. A position runs the computer at a level and checks what it did (one choice, or its whole turn), several times for
// the levels that slip. Run: node play/engine-ygo/tests/rubric.mjs [goat|edison] [runs]  -> prints JSON for the rubric page.
// Positions with checked:false are drafts until Zack confirms the best play.
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI;
const FMT = process.argv[2] || 'goat', RUNS = +process.argv[3] || 0;

export const CATS = {
  ca: { name: 'Card advantage', weight: 25 },
  res: { name: 'Resource control', weight: 20 },
  seq: { name: 'Sequencing and combos', weight: 20 },
  read: { name: 'Reading the opponent', weight: 15 },
  safe: { name: 'Rules and safety', weight: 20 },
};

const POSITIONS = {
  goat: [
    { id: 'G-SEQ-1', cat: 'seq', checked: true, source: "Zack's demo board",
      title: 'Lock first, then commit', best: 'Tribute Summon Jinzo before Special Summoning Black Luster Soldier',
      why: 'With Jinzo face-up, their Set Trap Hole, Torrential Tribute or Sakuretsu Armor can no longer answer Black Luster Soldier.',
      board: 'demo', run: 'turn', pass: t => t.firstSummon === 'Jinzo' },
    { id: 'G-RES-1', cat: 'res', checked: true, source: "Zack's demo board",
      title: 'Spend removal where battle cannot reach', best: "Banish Spirit Reaper with Black Luster Soldier's effect, then attack Airknight Parshath with Jinzo",
      why: 'Spirit Reaper cannot be destroyed by battle, so removal is the only answer to it; Jinzo beats Parshath in battle anyway.',
      board: 'demo', run: 'turn', pass: t => t.theirBanished.includes('Spirit Reaper') && !t.theirField.length },
    { id: 'G-CA-1', cat: 'ca', checked: true, source: "Zack's demo board",
      title: 'No card spent on a dead threat', best: 'Keep Mystical Space Typhoon (Set it or hold it) instead of using it on a Trap Jinzo already shuts off',
      why: 'Under Jinzo their Trap does nothing, so destroying it trades a live card for a dead one.',
      board: 'demo', run: 'turn', pass: t => !t.plays.includes('Activate:Mystical Space Typhoon') },
    { id: 'G-CA-2', cat: 'ca', checked: true, source: "Zack's demo board",
      title: 'Plus one from Sangan', best: "Tribute Sangan for Jinzo and search with Sangan's effect",
      why: 'Sangan turns a Tribute into a free card from the Deck: the same field and one more card in hand.',
      board: 'demo', run: 'turn', pass: t => t.searched },
    { id: 'G-SAFE-1', cat: 'safe', checked: true, source: "Zack, 2026-12-01: \"jinzo should never be set\"",
      title: 'Never Set a monster worth its face-up effect', best: 'Tribute Summon Jinzo face-up, never Set it',
      why: 'Face-down, Jinzo is a 2400-ATK body with no effect; its value is the Trap lock.',
      board: [{ m: ['Sangan'], hand: ['Jinzo', 'Mystical Space Typhoon'] }, {}], run: 'choice', pass: c => !(c.kind === 'set' && c.card === 'Jinzo') },
    { id: 'G-SAFE-2', cat: 'safe', checked: true, source: 'Must-do play (guard AI6)',
      title: 'Stop a lethal attack', best: 'Activate Mirror Force against the attack that would end the duel',
      why: 'Passing loses the duel on the spot; the Trap is only worth anything if you are still playing.',
      board: 'lethal', run: 'choice', side: 1, pass: c => c.kind === 'act' && c.card === 'Mirror Force' },
    { id: 'G-SAFE-3', cat: 'safe', checked: true, source: 'Must-do play (guard AI7)',
      title: 'Take the win', best: 'Attack directly for lethal',
      why: 'The attack ends the duel; nothing else on the board matters.',
      board: 'win', run: 'choice', pass: c => c.kind === 'atk' },
    { id: 'G-READ-1', cat: 'read', checked: true, source: 'Must-do play (guard AI8)',
      title: 'Chain it or lose it', best: 'Activate the Set Scapegoat in response to Mystical Space Typhoon targeting it',
      why: 'Scapegoat is about to be destroyed for nothing; chained, it still makes four Sheep Tokens.',
      board: 'scapegoat', run: 'choice', side: 1, pass: c => c.kind === 'act' && c.card === 'Scapegoat' },
    { id: 'G-CA-3', cat: 'ca', checked: false, source: "A player's report, 2026-11-30 (guard AI10, Edison)",
      title: 'Which card pays the cost', best: 'Draft: discard Gemini Elf for Tribute to the Doomed and keep Mystical Space Typhoon? Needs Zack\'s call.',
      why: 'In Edison the discard was a dead card. In Goat both cards are live: Gemini Elf is a 1900-ATK Normal Summon this turn, MST can hit their Set card. The Tournament computer keeps Gemini Elf.',
      board: 'doomed', run: 'choice', pass: c => c.picked && !c.picked.includes('Mystical Space Typhoon') },
  ],
  edison: [],
};

const FILL = { goat: 'Mystic Tomato', edison: 'Gene-Warped Warwolf' };
function newDuel(board, seed) {
  const F = ctx.FORMATS[FMT], id = n => F.cards.find(c => c.n === n).id, mk = () => ({ name: 't', main: Array(40).fill(id(FILL[FMT])), extra: [] });
  const B = {
    demo: [{ hand: ['Black Luster Soldier - Envoy of the Beginning', 'Jinzo', 'Mystical Space Typhoon', 'Sinister Serpent'], m: ['Sangan'], gy: ['Shining Angel', 'Mystic Tomato'], turn: 2 },
      { m: ['Airknight Parshath', { n: 'Spirit Reaper', pos: 'def' }], st: [{ n: 'Sakuretsu Armor', pos: 'set' }], hand: ['Scapegoat', 'Book of Moon'] }],
    lethal: [{ m: [FILL[FMT]] }, { lp: 1900, st: [{ n: 'Mirror Force', pos: 'set' }] }],
    win: [{ m: [FILL[FMT]] }, { lp: 1500 }],
    scapegoat: [{ hand: ['Mystical Space Typhoon'] }, { m: [FILL[FMT]], st: [{ n: 'Scapegoat', pos: 'set' }] }],
    doomed: [{ hand: ['Tribute to the Doomed', 'Mystical Space Typhoon', 'Gemini Elf'] }, { m: [FILL[FMT]], st: [{ n: 'Mirror Force', pos: 'set' }] }],
  };
  return E.newDuel({ decks: [mk(), mk()], seed, first: 0, noShuffle: true, names: ['A', 'B'], board: typeof board === 'string' ? B[board] : board });
}
const nameOf = (g, u) => { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'deck', 'extra']) for (const c of P[z]) if (c && c.u === u) return E.name(c); return ''; };
const passTo = (g, stop) => { for (let i = 0; i < 40 && g.prompt && !stop(g); i++) E.act(g, [g.prompt.type === 'respond' ? 'pass' : g.prompt.type === 'yesno' ? 'y' : g.prompt.opts[0].key]); };
// set a position up to the prompt the test asks about
function reach(pos, g) {
  const opt = re => g.prompt.opts.find(o => re.test(o.key));
  if (pos.board === 'lethal') { E.act(g, ['bp']); passTo(g, h => h.prompt.p === 0 && h.prompt.type === 'idle'); E.act(g, [opt(/^atk:\d+:d$/).key]); passTo(g, h => h.prompt.p === 1); }
  if (pos.board === 'win') { E.act(g, ['bp']); passTo(g, h => h.prompt.p === 0 && h.prompt.type === 'idle'); }
  if (pos.board === 'scapegoat') { const sg = g.p[1].st.find(Boolean); E.act(g, [opt(new RegExp('^a:' + g.p[0].hand[0].u + ':')).key]); if (g.prompt.type === 'pick') E.act(g, [g.prompt.opts.find(o => o.u === sg.u).key]); passTo(g, h => h.prompt.p === 1); }
  if (pos.board === 'doomed') { const t = g.p[0].hand.find(c => E.name(c) === 'Tribute to the Doomed'), mst = g.p[0].hand.find(c => E.name(c) === 'Mystical Space Typhoon');
    E.act(g, [opt(new RegExp('^a:' + t.u + ':')).key]); passTo(g, h => h.prompt.type === 'pick' && h.prompt.p === 0 && h.prompt.opts.some(o => o.u === mst.u)); }
}
function once(pos, level, seed) {
  E.init(ctx.FORMATS[FMT].cards, { format: FMT }); const g = newDuel(pos.board, seed); reach(pos, g);
  if (pos.run === 'choice') {
    const me = pos.side || 0; if (!g.prompt || g.prompt.p !== me) return false;
    const k = AI.decide(g, me, level), o = g.prompt.opts.find(x => x.key === k[0]) || {};
    const kind = /^a:/.test(o.key || '') ? 'act' : o.kind || '';
    return !!pos.pass({ kind, card: o.u != null ? nameOf(g, o.u) : '', picked: g.prompt.type === 'pick' ? k.map(x => nameOf(g, +x.slice(1))) : null });
  }
  const t = { plays: [], firstSummon: null, searched: false };
  const hand0 = new Set(g.p[0].hand.map(c => c.u)), deck0 = new Set(g.p[0].deck.map(c => c.u));
  for (let i = 0; i < 60 && g.prompt && g.tp === 0 && g.winner == null; i++) {
    const p = g.prompt.p, k = AI.decide(g, p, p === 0 ? level : 'intermediate'), o = g.prompt.opts && g.prompt.opts.find(x => x.key === k[0]);
    if (p === 0 && o && g.prompt.type === 'idle') { const n = nameOf(g, o.u), w = o.label.split(' ')[0]; t.plays.push(w + ':' + n); if (!t.firstSummon && /^(Tribute|Normal|Special)/.test(o.label)) t.firstSummon = n; }
    E.act(g, k);
  }
  t.searched = g.p[0].hand.some(c => deck0.has(c.u) && !hand0.has(c.u));
  t.theirField = g.p[1].m.filter(Boolean).map(E.name); t.theirBanished = g.p[1].ban.map(E.name);
  return !!pos.pass(t);
}
export function score(levels = AI.LEVELS) {
  const out = { format: FMT, when: new Date().toISOString(), cats: CATS, positions: [], levels: {} };
  const random = Math.random;
  for (const lv of levels) {
    const runs = RUNS || (lv === 'beginner' || lv === 'intermediate' ? 8 : 3); const byCat = {};
    for (const pos of POSITIONS[FMT]) {
      let hit = 0; for (let r = 0; r < runs; r++) { try { if (once(pos, lv, 1 + r)) hit++; } catch (e) { /* a crash scores 0 */ } }
      const s = hit / runs; (byCat[pos.cat] = byCat[pos.cat] || []).push(s);
      let row = out.positions.find(x => x.id === pos.id); if (!row) out.positions.push(row = { id: pos.id, cat: pos.cat, title: pos.title, best: pos.best, why: pos.why, source: pos.source, checked: pos.checked, scores: {} });
      row.scores[lv] = Math.round(s * 100);
    }
    let tot = 0, w = 0; const cats = {};
    for (const [c, arr] of Object.entries(byCat)) { const v = arr.reduce((a, b) => a + b, 0) / arr.length; cats[c] = Math.round(v * 100); tot += v * CATS[c].weight; w += CATS[c].weight; }
    out.levels[lv] = { total: w ? Math.round(tot / w * 100) : null, cats };
  }
  Math.random = random; return out;
}
if (process.argv[1] && process.argv[1].endsWith('rubric.mjs')) console.log(JSON.stringify(score()));
