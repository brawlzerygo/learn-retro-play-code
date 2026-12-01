// The root-cause guards of build/test_root.js that failed on YGOPro through the old tests' setup, rebuilt as real scenarios on the
// YGOPro stand-in (real hands, real turns, YGOPro option keys). One check per guard, named like the original. A check that still
// FAILs here is a real difference from the card text or ruling the guard protects (left failing on purpose, see the triage notes).
//   node play/engine-ygo/tests/root-ported.mjs            all
//   ONLY=PH1 node play/engine-ygo/tests/root-ported.mjs   one guard (name prefix)
import { load } from '../test.mjs';
const ctx = await load(), E = ctx.EdisonEngine, AI = ctx.EdisonAI;
let FMT = 'edison', C = ctx.FORMATS.edison.cards; E.init(C, { format: 'edison' });
const useFmt = f => { FMT = f; C = ctx.FORMATS[f].cards; E.init(C, { format: f }); };
const id = n => { const c = C.find(x => x.n === n); if (!c) throw new Error('no card ' + n); return c.id; };
const FILL = 'Gene-Warped Warwolf';
const mk = (main) => ({ name: 't', main: (main || Array(40).fill(FILL)).map(id), extra: [] });
function duel(board, o = {}) {
  return E.newDuel({ decks: [o.deck0 || mk(), o.deck1 || mk()], first: o.first || 0, seed: o.seed || 1, noShuffle: true, names: ['A', 'B'], board, askPos: true, standbyWin: true, drawWin: true });
}
let fails = 0; const ONLY = process.env.ONLY;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };
const T = (name, f) => { if (ONLY && !name.startsWith(ONLY)) return; try { f(); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } };
const show = g => g.prompt ? `[p${g.prompt.p} ${g.prompt.type}] ${g.prompt.text || ''} :: ` + g.prompt.opts.map(o => `${o.label}[${o.key}]`).join(', ') : '(no prompt)';
const nameU = (g, u) => { for (const P of g.p) for (const z of ['hand', 'deck', 'extra', 'gy', 'ban', 'm', 'st']) for (const c of P[z]) if (c && c.u === u) return E.name(c); for (const P of g.p) if (P.fz && P.fz.u === u) return E.name(P.fz); return ''; };
const opt = (g, re) => g.prompt && g.prompt.opts.find(o => re.test(o.label + ' ' + o.key) || (o.u != null && o.kind !== 'phase' && re.test(nameU(g, o.u))));
const act = (g, re) => { const o = opt(g, re); if (!o) throw new Error(`no option ${re} in ${show(g)}`); E.act(g, [o.key]); return o; };
const passAll = g => { for (let i = 0; i < 30 && g.prompt && g.prompt.type === 'respond'; i++) E.act(g, ['pass']); };
const hand = (g, n, p = 0) => g.p[p].hand.find(c => E.name(c) === n);
const fld = (g, p, n) => g.p[p].m.concat(g.p[p].st, [g.p[p].fz]).find(c => c && E.name(c) === n);
const inZ = (g, p, z, n) => g.p[p][z].some(c => c && E.name(c) === n);
const cnt = (g, p, z, n) => g.p[p][z].filter(c => c && E.name(c) === n).length;
const keyOf = (g, c) => c && g.prompt && g.prompt.opts.find(o => o.key.startsWith('a:' + c.u + ':'));
const actU = (g, c) => { const o = keyOf(g, c); if (!o) throw new Error(`no activation for ${c && E.name(c)} in ${show(g)}`); E.act(g, [o.key]); };
const pickFirst = g => { for (let i = 0; i < 5 && g.prompt && g.prompt.type === 'pick'; i++) E.act(g, g.prompt.opts.slice(0, g.prompt.min || 1).map(o => o.key)); };
const pickName = (g, n) => { const o = g.prompt.opts.find(x => x.label === n || nameU(g, x.u) === n); if (!o) throw new Error(`no pick ${n} in ${show(g)}`); E.act(g, [o.key]); };
const respondWith = (g, p, n) => pr => { if (pr.p !== p) return null; const cs = g.p[p].st.concat(g.p[p].m, g.p[p].hand).filter(x => x && E.name(x) === n); for (const c of cs) { const o = pr.opts.find(x => x.key.startsWith('a:' + c.u + ':')); if (o) return o.key; } return null; };
const respondOpt = (g, p, n) => !!(g.prompt && g.prompt.type === 'respond' && g.prompt.p === p && respondWith(g, p, n)(g.prompt));
// answer every prompt until a free action: pass responses (or o.respond's pick), first option on picks/chooses, yes (or o.no) on yes/no; returns the yes/no texts
function drive(g, o = {}) { const seen = []; for (let i = 0; i < 80 && g.prompt && g.prompt.type !== 'idle'; i++) { const pr = g.prompt;
  if (pr.type === 'respond') { const a = o.respond && o.respond(pr); E.act(g, [a || 'pass']); }
  else if (pr.type === 'yesno') { seen.push(pr.text); E.act(g, [(o.yes ? o.yes(pr) : !o.no) ? 'y' : 'n']); }
  else { const k = o.pick && o.pick(pr); E.act(g, k || pr.opts.slice(0, pr.min || 1).map(x => x.key)); } } return seen; }
// end turns until player `who` has a free action on a later turn; o.stop(prompt) stops early
function toTurnOf(g, who, o = {}) { const t0 = g.turnNo; for (let i = 0; i < 120 && g.prompt; i++) { if (o.stop && o.stop(g.prompt)) return true;
  if (g.prompt.type === 'idle' && g.prompt.p === who && g.turnNo !== t0) return false;
  if (g.prompt.type === 'respond') E.act(g, ['pass']); else if (g.prompt.type === 'idle') E.act(g, [(g.prompt.opts.find(o => o.key === 'end' || o.key === 'endbp') || g.prompt.opts[g.prompt.opts.length - 1]).key]);
  else if (g.prompt.type === 'yesno') E.act(g, [o.yes ? 'y' : 'n']); else E.act(g, g.prompt.opts.slice(0, g.prompt.min || 1).map(o => o.key)); } return false; }
// ask the core a question in Lua (Debug.Message comes back through the engine's error handler)
ctx.YGO_DEBUG = true;
const luaQ = (g, expr) => { const w = console.warn; const out = []; console.warn = (...a) => out.push(a.slice(1).join(' ')); try { E._lua(g, `Debug.Message(tostring(${expr}))`); } finally { console.warn = w; } return out.join('|'); };
const toBattle = g => { act(g, /^Battle Phase/); passAll(g); };
const anyLog = (g, re) => g.log.some(l => re.test(l));

