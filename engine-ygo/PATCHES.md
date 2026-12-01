# Period scripts for the YGOPro engine (how to write one)

YGOPro's card scripts follow today's rulings. Where a card played differently in 2010 (Edison) or 2005 (Goat), we write our own
version of its script. It loads in place of YGOPro's for that format only. The list of cards: notes/sessions/game-engine/ygopro-trial/rulings/PATCH_LIST.md.

- File: `play/engine-ygo/scripts/<edison|goat>/c<passcode>.lua`. Use the passcode the card has in our data (`play/data/<fmt>.js`).
  Start from YGOPro's version (`play/.audit/edopro/official/c<passcode>.lua`; for an alternate-art passcode, the alias's script)
  and change only what the period text and rulings require. Keep the header comment line (`--Card Name`), then add a line
  `--Learn Retro <format> version: <what changed and why, one sentence, citing the ruling>`.
- The rules to follow: the card's period text (Edison: `data/cards.js` field `ps`, else `tx`, and `data/errata.js`; Goat:
  `goat/data/cards.js` and the archive) and its rulings (`play/.audit/rulings-edison.json`, `play/.audit/rulings-goat.json`;
  raw pages in `play/.audit/raw/`). The helper functions every script uses are in `play/.audit/edopro/*.lua` (utility.lua, constant.lua...).
- Test: Node scripts can load the engine with `import { load } from '../test.mjs'` (from play/engine-ygo/tests/), which picks up
  scripts/ directly, no rebuild needed. Build a position with `E.newDuel({ decks, seed, first: 0, noShuffle: true, names: ['A','B'], board: [side0, side1] })`
  (each side: `{ hand, m, st, gy, ban, extra, deckTop, lp }`, cards by exact name or `{ n, pos: 'set'|'def'|'atk', zi }`). The duel
  opens at your Main Phase 1. `g.prompt` is the question (`type` idle/respond/pick/yesno/choose, `opts` with `key` and `label`),
  `E.act(g, [key])` answers, `g.log` is the duel log, `g.p[0|1]` the board (hand, m, st, gy, ban, deck, lp).
  `node engine-ygo/build.mjs` bundles the scripts for the game afterwards (only one session runs it at a time).
