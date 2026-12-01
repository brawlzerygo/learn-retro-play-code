// Small helpers for the period-script scenario tests (patches-edison.mjs, patches-goat.mjs).
export function make(E) {
  const deck = (main = []) => ({ name: 'T', main, extra: [] });
  const show = g => g.prompt ? `[p${g.prompt.p} ${g.prompt.type}] ${g.prompt.text || ''} :: ` + g.prompt.opts.map(o => `${o.key}=${o.label}${o.u != null ? '#' + o.u : ''}`).join(' | ') : '(no prompt)';
  const name = (g, u) => { for (const P of g.p) for (const z of ['hand', 'deck', 'extra', 'gy', 'ban', 'm', 'st']) for (const c of P[z]) if (c && c.u === u) return E.name(c); return ''; };
  // answer the prompt with the option whose label (or card's name) matches re; throws with the prompt if none
  const pick = (g, re, who) => {
    const P = g.prompt; if (!P) throw new Error('no prompt');
    if (who != null && P.p !== who) throw new Error(`expected p${who}: ` + show(g));
    const o = P.opts.find(o => re.test(o.label) || (o.u != null && re.test(name(g, o.u)) && o.kind !== 'phase'));
    if (!o) throw new Error(`no option ${re}: ` + show(g));
    E.act(g, [o.key]); return o;
  };
  // pass response windows until the prompt matches pred (or 40 steps)
  const passUntil = (g, pred) => { for (let i = 0; i < 40 && g.prompt && !pred(g.prompt); i++) { if (g.prompt.type === 'respond') E.act(g, ['pass']); else if (g.prompt.type === 'yesno') E.act(g, ['n']); else if (g.prompt.type === 'choose') E.act(g, [g.prompt.opts[0].key]); else throw new Error('stuck: ' + show(g)); } };
  const find = (g, p, zone, n) => g.p[p][zone].find(c => c && E.name(c) === n);
  return { deck, show, pick, passUntil, find, name };
}
