# Edison rulings the engine follows

Source: the Edison Rules Compendium, edisonformat.net/rules/compendium (all 25 sections read 2026-12-01), written here in our own words. The engine follows these from rules revision 3 (`yv: 3`, new duels since the release after 1.86; saved duels keep their own revision). Tests: `node play/engine-ygo/tests/edison-compendium.mjs` and `tests/chances.mjs`.

Status: **core** = built into the engine's rules, with a test. **ok** = already right, with a test. **untested** = no test yet (the engine may or may not get it right).

## Turn structure and priority
| Rule | Status |
|---|---|
| The player going first draws in their first Draw Phase (6 cards in hand). | ok (since 1.0) |
| Ignition Priority: right after your own monster is successfully summoned (and the summon didn't start a chain), you can activate an Ignition Effect as Chain Link 1 before your opponent can respond. Any Ignition Effect counts, including one in the Graveyard (Plaguespreader Zombie after Vorse Raider). It counts after a Gemini Summon too. | core (rev 3) |
| You lose that priority if a trigger effect triggers off the summon, even if you decline it. | core (rev 3) |
| No Ignition Priority after a chain resolves in Edison (that is Goat's rule). | core (rev 3) |
| Game state flow: after an action that doesn't start a chain, triggers are checked first, then the turn player's fast or ignition effect, then the opponent's fast effect. | ok |

## Chains and triggers
| Rule | Status |
|---|---|
| SEGOC: mandatory triggers go before optional ones, the turn player's before the opponent's in each group. | ok |
| Early Trigger: what happened first triggers first, ahead of SEGOC (Sangan Tributed for Caius: Sangan is Chain Link 1). | core (rev 3) |
| Missing the Timing: an optional "When ... you can" effect works only if its event was the last thing that happened. Things after a "then", a summon at Chain Link 2 or later, or a card sent as a cost all miss it. Mandatory and "If" effects never miss. | ok for chain link 2 and Tribute cost; "then" (Drill Warrior) untested |
| Conjunctions: "and" both parts needed, at the same time; "also" neither needed, at the same time; "and if you do" first part needed; "then" first part needed, in order (can miss the timing); "also, after that" neither needed, in order. | untested (script level) |
| Both / those / them: "all" means every target or none (Pot of Avarice); "those targets" skips the ones no longer legal (Silverwind); "them" still hits the rest (Icarus Attack). | untested (script level) |
| Trigger locations: a monster's trigger still activates on a new chain even if it moved (Sacred Crane after MST destroys Call). | ok (a card bounced to the hand is handled per card, e.g. Fortune Lady Light) |
| Phase triggers: negating one doesn't stop it (Lightsworn against Light and Darkness Dragon keeps re-activating). Two phase triggers at the same time don't chain; the second waits (two Gladiator Beast tag-outs). | partly tested (tag-outs) |
| End Phase discard for hand size: only negation, Counter Traps and mandatory effects can be chained to the resulting activation; an optional discard trigger (Peten the Dark Clown) can't activate. | untested |

## Battle
| Rule | Status |
|---|---|
| Only one chain in response to an attack declaration; cards can still be used later in the Battle Step (Skill Drain), but not attack-declaration cards (Dimensional Prison). | ok |
| Replays: the attacker can attack again or stop. After a replay, Mirror Force and Dimensional Prison can't be used, but "when targeted for an attack" effects can (Vengeful Shinobi). Attack costs aren't paid again (Dark Elf). | ok |
| Damage Step: only Counter Traps, activation negators, mandatory effects, triggers of cards that moved or flipped (not in damage calculation), and ATK/DEF changers (not in damage calculation unless they say "during the Damage Step", like Honest and Kalut). | ok (engine core) |
| Damage substeps: 7 steps; from damage calculation on, only one chain per step. | core (rev 3) |
| Substep 7 triggers: each battle trigger has a set substep and is mandatory or optional (edisonformat's Substep Triggers tool, 357 cards; e.g. Goyo Guardian attacks Machina Fortress: Fortress is Chain Link 1, Goyo Chain Link 2). | ok (Goyo/Fortress, Shura/Sangan, Shura/Dupe Frog tested) |
| Zero ATK: two 0 ATK monsters battling are both destroyed (Thousand-Eyes Idol). | core (rev 3) |

## Other rules
| Rule | Status |
|---|---|
| Changing control: you can't change the position of a monster you summoned this turn, but you can for one you took control of (Brain Control on a monster the opponent summoned). | core (rev 3) |
| Paying Life Points: you can't pay a cost that would leave you at 0 (no Brain Control at 800 LP). | core (rev 3) |
| Unions: one per monster, summoned in Attack Position, only six protect from card effects, no "destroy instead" when both are destroyed. | core (rev 3, Lua) |
| End Phase hand-size discard: only negation, Counter Traps and mandatory effects can be chained; optional discard triggers can't activate. | core (rev 3, layer) |
| Single Field Spell: your own old one goes as you activate a new one; the opponent's waits until the new one resolves and stays if it's negated. | ok |
| Single Field Spell: a new one destroys the old one when it resolves; if the new one is negated, the old one stays (Geartown and Earthbound Immortal timing cases). | untested |
| Prohibition: the named card can't be activated, Set, summoned from hand or Extra Deck, use effects, be material, change position or attack; cards already on the field are spared until they first leave. It can still be summoned from the Deck or GY (Machina Fortress), sent to the GY, returned to hand or banished by other cards. | untested (script level) |
| Unions: one Union per monster; only six Unions also protect from card effects; both destroyed by one effect means no "destroy this instead"; a Union summoned from equip is summoned in Attack Position. | untested (script level) |
| Gemini monsters: Normal Monsters on the field and in the GY; under Skill Drain they're Effect Monsters and can't be Gemini Summoned; a Gemini Summon is a Normal Summon (Trap Hole and Solemn Judgment can respond; Ignition Priority is kept). | partly tested (priority) |
| Targeting is decided by the Edison card text, not old text. | ok (scripts use Edison text) |
| Ryko: targeting is optional; the top 3 cards are milled either way. | untested (script level) |

## Card rulings (edisonformat.com archive, every card, checked 2026-12-01)
All 2,127 cards with rulings in the archive were checked in 32 batches (`play/.audit/edison-rules/batch-NN.json`, findings in `findings-NN.md`, tests in `tests/card-rulings/edison-NN.mjs`). Rulings that differ from today's YGOPro scripts got an Edison script in `scripts/edison/` (about 105 cards today: timing, "when" vs "if", costs vs effects, face-down cases, 2010 card text). Open items:
- Decided (Zack, 2026-12-01): Gravekeeper's Watcher and Gemini Imps can be used in the Damage Step, per the compendium (monster effects that negate an activation work at any point), over one card ruling that said not. Test: card-rulings/edison-11.mjs.
- Dark Lucius LV6: **fixed 2026-12-01** (scripts/edison/c12817939.lua). LV8 counts as earned only when the destroyed monster had a Trigger Effect that would have activated where it ended up (its condition, cost and target checks run as if it weren't negated): Sangan yes; Exiled Force (Ignition), Mysterious Puppeteer (trigger doesn't apply), Sangan banished by Macro Cosmos no. The earned mark survives a temporary banish and is lost when LV6 is flipped face-down. Not covered: a Graveyard effect used on a later turn (Necro Gardna) never counts. Tests: tests/edison-open-items.mjs.
- Penumbral Soldier Lady: **fixed 2026-12-01** (scripts/edison/c64751286.lua). The +1000 is a mandatory effect that starts a chain in the Damage Step, after a face-down monster is flipped and before damage calculation, so Damage Step cards can answer it; it lasts until the end of the Damage Step, on either player's turn. She isn't in edisonformat's Substep Triggers list, so the step follows her rulings. Tests: tests/edison-open-items.mjs.
- Decided (Zack, 2026-12-01): Hand Destruction stays not activatable when the opponent has under 2 cards in hand (one archive line allows it, but it would do nothing). Test: card-rulings/edison-27.mjs.
- Mausoleum of the Emperor vs Solemn Judgment: **fixed 2026-12-01** (scripts/edison/c80921533.lua). The Summon made while its effect resolves can't be negated (Solemn Judgment, Horn of Heaven). Test: edison-errata-2.mjs.
- Summoning more monsters than you have zones for: **one shared helper since 2026-12-01**, `aux.EdisonZoneOverflow` in engine-ygo.js (EDISON_HELPERS_LUA, every Edison duel): the player picks which fill the open zones, the rest go to the GY (destroyed when the ruling says so: Secutor). Used by Gladiator Beast Secutor and Wolf in Sheep's Clothing. It is not one rule for every card: the 2010 rulings differ (Portable Battery Pack's extra stays in the GY, Limit Impulse summons no tokens). YGOPro's core already sends the extras of one group Special Summon to the GY with the player's pick (Forgotten Temple of the Deep, tested), and Future Visions, Inferno Reckless Summon and Enchanting Fitting Room already send extras to the GY. Cyber Jar under Ground Collapse sends them to the GY instead of destroying them; same result (they come from the Deck, so nothing triggers). Tests: tests/edison-open-items.mjs, card-rulings/edison-23b.mjs.
- Face-down Attack Position: **visible since 2026-12-01**. A face-down monster still reports pos 'set'; one in face-down Attack Position also carries `c.fdAtk = true` (engine-ygo.js sync, from YGOPro's position). YGOPro already played it right (it can't attack, flips face-up in Attack Position when attacked). Follow-up for the game: js/worker.js's card view sends only `pos`, so the board still draws it as face-down Defense; add `fdAtk` there and draw it upright (duel-simulator). Tests: tests/edison-open-items.mjs.
