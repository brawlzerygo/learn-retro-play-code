# Goat rulings the engine follows

Source: goatformat.com, read 2026-12-01: Rules & Policies, Basic Mechanics (Goat Format rules 1 to 20) and the three Ruling Notices (Mind Crush, Gearfried the Iron Knight, Last Will), written here in our own words. Raw pages: `play/.audit/raw/goat-basics.txt`, `goat-rulingnotices.txt`, `goat-notice-*.txt`. Goat runs on YGOPro's MODE_GOAT flags; the Goat rules the flags don't cover live in `GOAT_LUA` in engine-ygo.js (loaded into every Goat duel from rules revision 4, `yv: 4`; saved duels keep their own revision) and in Goat scripts in `scripts/goat/`. Tests: `node play/engine-ygo/tests/goat-basics.mjs`.

**When a goatformat.com ruling and our card text disagree, the ruling wins** (Zack, 2026-12-01: "Yes, follow the ruling."). Darkness Approaches, Chaos Emperor Dragon and Spell Absorption were settled this way.

Status: **core** = built into the engine's rules (MODE_GOAT flag or GOAT_LUA), with a test. **ok** = already right, with a test. **script** = a Goat card script, with a test. **open** = the engine gets it wrong; see Open questions. **n/a** = not about play in a simulator.

## Basic Mechanics
| # | Rule | Status |
|---|---|---|
| 1 | The player going first draws in their first Draw Phase (6 cards in hand). | ok (MODE_GOAT) |
| 2 | Fusion Deck and Main Deck have no size limit; odd Side Deck rule. | n/a (the game keeps 40 to 60 and 15, like every online simulator) |
| 3 | One face-up Field Spell: a new one destroys the opponent's when it resolves; a Set one leaves it alone; if the new one is destroyed in the chain (MST), the old one stays. | ok |
| 4 | Priority: after a Summon or a chain resolves, the turn player can use a fast effect or a monster's Ignition effect before the opponent responds (Tribe-Infecting Virus before Book of Moon; Cannon Soldier Tributing Sangan before Torrential Tribute; Breaker after its counter trigger resolves). A trigger off the summon lets the opponent chain to it first. | ok (MODE_GOAT) |
| 5 | Replays are new attacks: play goes back to the start of the Battle Step, and a monster that doesn't attack in the replay can attack later that Battle Phase; attack costs (Dark Elf) are paid again. | ok (MODE_GOAT) |
| 6 | Continuous Traps with ignition-like effects can't be flipped and use that effect in the same chain (a Royal Oppression flipped in response to Scapegoat can't also negate it). | ok (MODE_GOAT) |
| 7 | Verifying hands and Decks. | n/a (the engine resolves Mind Crush and Nobleman exactly; online standard is no verification, see the Mind Crush notice) |
| 8 | Failure to find: searchers can be used with nothing to find (Reinforcement of the Army, Thunder Dragon); The Agent of Creation - Venus is the exception. | ok |
| 9 | SEGOC with early triggers: effects triggered earlier go on the chain before later ones (Sangan Tributed for Thestalos is Chain Link 1, also when it was the opponent's Sangan). | ok (MODE_GOAT) |
| 10A | Six Damage Step substeps, with their own trigger timings. | ok (MODE_GOAT; per-card timings checked in the card batches) |
| 10B | One chain per Damage Step substep (Limiter Removal, Solemn Judgment, no second Limiter). | ok (MODE_GOAT) |
| 10C | In the Damage Step, Quick-Play Spells, Normal Traps and Continuous Trap effects that negate activations can't be used; only monster effects that negate activations, Counter Traps and ATK/DEF changers (My Body as a Shield can't answer Man-Eater Bug flipped in battle). | ok |
| 11 | No match draws; end-of-match procedure. | n/a (tournament procedure) |
| 12 | Triggers are met mid-chain and even in the Deck (Night Assailant discarded for A Feather of the Phoenix and put back on the Deck still triggers; Magician of Faith revealed by Desert Sunlight then bounced). | ok (MODE_GOAT) |
| 13 | Monsters equipping monsters: if Thousand-Eyes Restrict or Relinquished leaves the field or is flipped face-down in the chain, the opponent keeps their monster. | ok (MODE_GOAT) |
| 14 | You can change the position of a monster your opponent summoned this turn after taking control of it (a Sheep Token from the opponent's Scapegoat, then Snatch Steal). | ok (MODE_GOAT) |
| 15 | Two 0 ATK monsters battling are both destroyed. | ok (MODE_GOAT) |
| 16 | A Life Point cost or maintenance cost equal to your LP can't be paid (no Premature Burial at 800; Terrorking Archfiend at 800 is destroyed instead). Chain Energy is the exception: you can pay your last 500 and lose. Effects that draw can be activated even if they deck a player out (Pot of Greed with 1 card left; drawing past the Deck still loses). | core (rev 4, GOAT_LUA; Chain Energy in scripts/goat/c79323590.lua) |
| 17 | Infinite loops: a voluntary action that would start one is illegal; an unavoidable one destroys the cause (Pole Position, Gemini Elf, Luminous Spark). | untested (needs Pole Position loop cases; the engine's own loop handling is today's) |
| 18 | Unions: one Union per monster; Unions protect only from battle, except Heavy Mech Support Platform, which protects from card effects too. | core (rev 4, GOAT_LUA) |
| 19 | Players can respond freely to the end-of-turn discard (Forced Requisition in response; a discarded Manticore of Darkness can use its effect). | open (the core gives no response window after the hand-size discard) |
| 20 | Embodiment of Apophis takes a Monster Zone and keeps its Spell/Trap Zone. | ok (MODE_GOAT) |

## Ruling Notices
| Notice | Ruling | Status |
|---|---|---|
| Mind Crush (2021-05-11) | Online, hands aren't verified; in person only when the opponent discards nothing. | n/a (the engine resolves it exactly) |
| Gearfried the Iron Knight (2021-05-11) | Its equip destruction is a Continuous Effect: an Equip Card is destroyed right after it resolves, without a chain; anything that triggers off that goes on a new chain. | ok |
| Last Will (2021-05-25) | Its "state" starts a chain the opponent can respond to, and must be used the first time a monster goes from its owner's field to the Graveyard after it resolves, or it expires. With a Tribute Summon of a trigger monster (Zaborg), both go on the same chain. | ok (goat-09.mjs: used on the first monster sent from the field, or it expires) |

## Card rulings (goatformat.com Individual Card Rulings, every card, checked 2026-12-01)
All 962 cards with rulings were checked in 16 batches (`play/.audit/goat-rules/batch-NN.json`, findings in `findings-NN.md`, tests in `tests/card-rulings/goat-NN.mjs`, 405 scenario tests). Every test runs on revision 4. Cards that played differently in 2005 got a Goat script in `scripts/goat/` (45 new, Necrovalley changed), each with a guard test that failed before the fix:
- Timing and "when" vs "if": Kuriboh (chains to Injection Fairy Lily), Pharaoh's Treasure (misses the timing after Graceful Charity), Pineapple Blast (Chain Link 1 only), Fox Fire (face-up at the start of the Damage Step), Timeater, Slate Warrior (activates in the GY, so Skill Drain and Gorgon's Eye don't stop it), Raging Flame Sprite (a Continuous Effect), Tyrant Dragon (second attack straight after its first).
- Cost vs effect, and what counts when: Fire Sorcerer and Lady Assailant of Flames (banish on resolution), The Creator, Thestalos (no damage if the card doesn't reach the GY), Deal of Phantom (counted at activation), Element Dragon and Element Soldier (the destroyed monster doesn't count), Flame Wingman (the ATK it had on the field), Machine Duplication (still summons if the target is destroyed in the chain), Curse of Darkness (owed at activation, nothing if negated), Spell Absorption (500 gained the moment a Spell is activated, before anyone responds; taken back if that activation is negated), Chaos Emperor Dragon (300 for every card sent to either Graveyard, itself included; Tokens add nothing).
- Position: Darkness Approaches (face-down, keeping the battle position: Attack Position becomes face-down Attack Position).
- Activation limits: A Wingbeat of Giant Dragon (targets, so not under Lord of D.), Curse of Royal (single-destruction cards only), Diffusion Wave-Motion, Meteorain, Moisture Creature (3-Tribute needs a Spell or Trap), D.D. Designator (does nothing on an empty hand), Wave-Motion Cannon (can be sent the turn it's activated), Theinen (one per chain), Throwstone Unit (can Tribute itself), The Last Warrior from Another Planet (can be Tributed for a Tribute Summon), Rivalry of Warlords (Tribute the one face-up monster for another Type).
- Different Dimension Dragon: Goat Mirror Force, Raigeki and Fissure can't be activated unless a monster they can actually destroy is there (a lone face-up DDD stops them; a face-down one is destroyed).
- Negation: Burst Stream of Destruction (a face-up Imperial Order or Spell Canceller, even one activated later, lifts the Blue-Eyes attack ban), Necrovalley (stops Night Assailant, Spear Cretin, Penguin Knight; not Sinister Serpent), Fiber Jar (stopped by Necrovalley), Smoke Grenade of the Thief and Premature Burial (Imperial Order and Spell Canceller), Magic Reflector (not against Messenger of Peace's own cost), Dark Snake Syndrome (negated Standby Phases still count), Burning Land (destroys Field Spells once), Ekibyo Drakmord (count resets on control change), Prohibition (a declared monster can still be Special Summoned).

## Open questions
Tests mark these OPEN (printed, not counted as failures).
- **For game-engine (shared core):** after the end-of-turn discard the core opens no response window (rule 19).
- **Site text:** our Goat card text for Sangan shows today's once-per-turn wording; the engine plays the 2005 card (no lock). Passed to website-dev.
- **Small, left as is:** Rivalry of Warlords with a 2-Tribute monster and 1 face-up monster can't force that monster to be a Tribute; A Deal with Dark Ruler (Equip-card Level 8s, original Level), Altar for Tribute with Banisher of the Light, Archlord Zerato without the Sanctuary, Makyura's effect as a trigger, Byser Shock Special Summoned face-down, The Spell Absorbing Life with a lone Normal Monster, infinite loops (rule 17, Pole Position).
- Rule 19 (responding to the end-of-turn discard) needs a change inside YGOPro's core (processor.cpp skips the response window once the hand is adjusted). A Lua stand-in would discard at the start of the End Phase instead of the end, which is wrong in other cases, so it's left as is for now.
