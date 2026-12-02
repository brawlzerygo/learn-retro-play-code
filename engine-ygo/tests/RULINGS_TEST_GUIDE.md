# Writing a rulings test (for checker agents)

Goal: turn each ruling into a short scenario on the real engine, run it, and report whether the engine gets it right. **Only write your own test file; never edit engine-ygo.js, scripts/, ai.js or another test file.** The game-engine session fixes the engine from your report.

## Start from a working example
Copy the top of `tests/edison-compendium.mjs` (its `duel`, `report`, `offer`, `optKey`, `drive` helpers) and `tests/chances.mjs`. Run with `node play/engine-ygo/tests/<your-file>.mjs` from the repo root. Format: `E.init(ctx.FORMATS.edison.cards, { format: 'edison' })` (or `goat`). Always pass `yv: 3` to `E.newDuel`.

## Preset board (`board: [mine, theirs]`; player A = index 0 goes first and starts in Main Phase 1, no draw)
`hand: [names]`, `m: [name | {n, pos: 'atk'|'def'|'set', zi}]`, `st: [name | {n, pos: 'set'|'up'}]` (Spell/Trap zone, Set by default), `fz: name` (Field Spell), `gy`, `ban`, `extra`, `deckTop: [names]` (top of Deck first), `lp`. Card names must match the format's card list exactly (an unknown name throws "Unknown card"). Give both Decks filler (`deckTop: Array(10).fill('Mystic Tomato')`) so nobody decks out.

## Reading the duel
`g.prompt` = `{p, type, text, opts}`; types: `idle` (free actions; option keys `ns:` Normal Summon, `set:`, `sp:` Special Summon, `a:` activate, `pos:`, `atk:`, `bp`, `endbp`, `end`), `respond` (chain window: `a:` options and `pass`), `pick` (choose cards; send `min` keys), `choose`, `yesno` (`y`/`n`). Answer with `E.act(g, [key, ...])`. `H.name(g, o.u)` gives an option's card name; `g.p[p].hand|m|st|gy|ban|deck` the zones (`E.name(c)`); `g.chain` the current chain (`g.chain[i].c`); `g.p[p].lp`; `g.phase`; `g.turnNo`; `g.log` is a list of plain-language lines (useful for debugging). `H.show(g)` prints the prompt.

## Gotchas
- A card's effect isn't offered when it has no legal use (no target, no card to search): set up the board so it can work, and add a positive control (the effect IS offered in the normal case) before asserting it's NOT offered in the ruling's case. A test that passes because nothing ever happens is a bad test.
- `idle` prompts also list activations, so check `type === 'respond'` when you mean a chain window.
- Keep each file under about 2 minutes to run.

## Report back (your final message)
One line per ruling: PASS / FAIL / NOT TESTABLE (why), the test name, and for FAIL what the engine did instead and your best guess of the cause (core rule, the card's script, or our layer engine-ygo.js). Keep it short and plain.

## Card rulings batches (Edison `.audit/edison-rules/batch-NN.json`, Goat `.audit/goat-rules/batch-NN.json`)
Each batch maps card name -> its rulings from the format's archive (Edison: edisonformat.com; Goat: goatformat.com Individual Card Rulings). Work fast and smart:
- The engine is YGOPro, whose card scripts follow *today's* rulings. Our period fixes live in `play/engine-ygo/scripts/<fmt>/c<id>.lua` (they override). The stock script is `play/engine-ygo/vendor/CardScripts/official/c<id>.lua` (Goat also may use a `goat/` or `pre-errata/` version: see `goatVer` in build.mjs). Card ids and Edison text: `E.cards()` (fields `id`, `n`, `ps` Edison text, `tx`).
- For each ruling decide: **T** (testable play behavior that could differ from today's rulings: timing, "when" vs "if" / missing the timing, cost vs effect, targeting, what can respond, where the card goes, once per turn, negation, damage step, interaction with a named card), **S** (answered by reading the script: confirm it does what the ruling says), or **N** (not about play in a simulator: showing cards, shuffling, tournament procedure, physical handling, card-text history).
- Write scenario tests only for T rulings where a mismatch is plausible; one test can cover several rulings. Skip rulings that just restate the card text when the script plainly does it.
- Your test file: `play/engine-ygo/tests/card-rulings/<fmt>-NN.mjs` (NN = your batch number). Your findings: `play/.audit/<fmt>-rules/findings-NN.md`: a line per card that has any FAIL or doubt (card, the ruling in a few words, what the engine does, likely cause and the script file), then a count line: cards, rulings T/S/N, tests PASS/FAIL. Cards that are all fine need no line beyond the count.
- Your final message: the count line and the FAIL lines only.
- Files in tests/card-rulings/ import `../../test.mjs` and `../_drive.mjs`.
- Scratch files: put them in your own folder or give them names with your batch number (other checkers share the scratchpad).
