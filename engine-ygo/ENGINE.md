# The Learn Retro game engine: how it fits together

game-engine is the whole engine: how Yu-Gi-Oh! the card game is played, for every format. Each format has its own engine session (edison-engine, goat-engine, and one per format added later). Those are the parts, and game-engine is the sum (Zack, 2026-12-01). Every format engine starts from this file and specializes in its format's rules, card list, banlist and rulings.

## Who does what
- **game-engine:** the shared core (the YGOPro layer, chains, priority, the Damage Step, the computer opponent, Hints, the duel review), every change that touches more than one format, and the overview. It knows what each format engine is doing because they keep it in the loop.
- **A format engine (edison-engine, goat-engine...):** its format's rules record (`<FORMAT>_RULES.md`), its period card scripts (`scripts/<fmt>/`), its rules tests, and the format-gated parts of engine-ygo.js. It handles every report about its format's cards and rulings.
- **Routing:** a report about one format's cards or rulings goes to that format engine, with a one-line copy to game-engine's inbox. A report about the shared core (the computer opponent, a crash, a stuck duel, chains in general), or one that touches more than one format, goes to game-engine.
- **Keeping game-engine in the loop:** a format engine adds one line to `notes/sessions/inbox/game-engine.md` for each finding, fix or decision, and messages game-engine before it changes anything shared (engine-ygo.js outside its format's gate, ai.js, worker.js, build.mjs).

## The computer's brains
- `js/ai.js` is the master brain (game-engine): search, scoring, must-do plays, levels, roles and learning machinery, shared principles.
- `js/ai/edison.js` and `js/ai/goat.js` are the format brains, plain data owned by edison-engine and goat-engine: card values, field bonuses, Traps to play around, level tuning. After editing one, run `node build/make_ai_brains.js` (it writes the BRAINS block into js/ai.js), then `node play/tools/sync.mjs`. A new format adds its brain file and its name in make_ai_brains.js.
- Plan and steps: notes/sessions/game-engine/BRAIN_SPLIT_PLAN.md.

## How the engine works (every format)
- **The engine:** YGOPro (EDOPro's ocgcore through ocgcore-wasm, AGPL-3.0) plays every rule and card. Our layer `engine-ygo.js` gives the game, ai.js, Hints and the review one interface (E.newDuel, E.act, E.clone, g.prompt) and translates YGOPro's questions into ours.
- **Format rules:** duel mode flags in newDuel (Goat: MODE_GOAT; Edison: MODE_MR2 plus the revision-3 flags), plus Lua loaded into every duel of that format (`EDISON_LUA` for Edison), each gated on the format (`FMT`) and the rules revision.
- **Rules revisions (`yv`):** new duels play the newest revision. A saved duel keeps the revision it was played on, so replays never change. Any change that alters play goes behind a new revision number.
- **Cards:** YGOPro's scripts follow today's rulings. A card that played differently in a format gets a period script in `scripts/<fmt>/c<passcode>.lua`, written from the stock script (`PATCHES.md` says how).
- **Tests:** `tests/` holds the shared guards (root-ported, ai-guards, fair, chances) and per-format rules tests. `tests/card-rulings/<fmt>-NN.mjs` holds one file per ruling batch. `RULINGS_TEST_GUIDE.md` explains how to write one. Every fix gets a guard, and every test runs before a report.
- **Releases:** `node build.mjs` bundles scripts for the game (one session at a time: check the board's Touching lines). Releases are duel-simulator's, on Zack's OK.

## Sources disagree
Goat: when a goatformat.com ruling and our card text disagree, the ruling wins (Zack, 2026-12-01: "Yes, follow the ruling"). Edison: the compendium's general rules come first, then the card rulings archive. A real conflict between those two still goes to Zack (Gravekeeper's Watcher and Gemini Imps).

## Lessons (2026-12-01, the Edison sweep)
- A duel-wide core flag can break unrelated cards: TRIGGER_WHEN_PRIVATE_KNOWLEDGE broke Battle Fader, Dandylion and Gorz, and was reverted. Prefer a per-card script for a narrow ruling.
- Hand-trigger cases (Fortune Lady Light, Watapon) work as player-level triggers in the card's script.
- Check a failing test's setup before fixing a card: several "failures" were wrong tests.
- The ocgcore-wasm writer adds a count byte the core doesn't read for card-order answers. engine-ygo.js `setResponse` sends those as raw bytes.
- In a shared file (rubric.mjs, ai.js, engine-ygo.js), edit only your own format's entry. Never use replace-all, which hit an identical line in the other format's entry on 2026-12-01.
- For a big sweep, split the work across checker agents (one batch each) and fixer agents (separate cards each, so nobody edits the same file), with at most about 8 running. Checkers write only in play/.audit/ or a scratchpad.

## Adding a format (e.g. Perfect Circle)
1. game-engine starts `<fmt>-engine` with a brief that points here.
2. The format's card pool, banlist and deck data come from its site (the hub's format data).
3. The format gets its mode flags and its own Lua block, behind `FMT` and a rules revision.
4. The format engine writes `<FORMAT>_RULES.md` from the format's rules sources, then checks every card ruling the same way Edison and Goat were checked.
5. Add the session to allowlist.json (game-team) and the board.

## Format records
- Edison (April 2010): `EDISON_RULES.md`, owned by edison-engine.
- Goat (April 2005): `GOAT_RULES.md`, owned by goat-engine (sweep done 2026-12-01; Goat rules held at revision 4 until their own release).

## Open core items (game-engine)
- End-of-turn hand-size discard: the core opens no response window after it (processor.cpp). Goat's rule 19 lets players respond freely; Edison limits it (handled in the layer for Edison). A Goat fix needs a core change: after the hand-size discard (processor.cpp, `core.hand_adjusted`), the core skips the free-chain window, so traps that answer the discard (Forced Requisition) can't be activated. Triggers still work. Rebuilding the core needs the Emscripten toolchain, which isn't installed (a new tool: Zack's OK first). Rare in play, so it stays a known gap until then.
