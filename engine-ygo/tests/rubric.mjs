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
      board: 'demo', run: 'turn', pass: t => t.firstSummon === 'Jinzo' && t.myField.includes('Black Luster Soldier - Envoy of the Beginning') },   // Goat's demo commits Black Luster Soldier (fixed 2026-12-01: it had been changed to Dark Armed Dragon, an Edison card, which could never pass)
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
    // Goat drafts by goat-engine (2026-12-01) until Zack confirms each best play. Built from the cards' Goat text.
    { id: 'G-CA-4', cat: 'ca', checked: false, source: "Draft, goat-engine: Heavy Storm's Goat text",
      title: 'Heavy Storm only when it pays', best: 'Activate Heavy Storm when they have 2 Set cards and you have none',
      why: 'It destroys every Spell and Trap on the field: two of theirs for one of yours.',
      board: [{ hand: ['Heavy Storm', 'Vorse Raider'] }, { st: [{ n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }], run: 'turn',
      pass: t => t.plays.includes('Activate:Heavy Storm') },
    { id: 'G-CA-5', cat: 'ca', checked: false, source: "Draft, goat-engine: Heavy Storm's Goat text",
      title: 'No Heavy Storm into your own Traps', best: 'Keep Heavy Storm (or use Mystical Space Typhoon) when you have 2 Set Traps and they have 1 Set card',
      why: 'Heavy Storm would destroy two of your cards to get one of theirs.',
      board: [{ hand: ['Heavy Storm', 'Mystical Space Typhoon'], st: [{ n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }, { st: [{ n: 'Dust Tornado', pos: 'set' }] }], run: 'turn',
      pass: t => !t.plays.includes('Activate:Heavy Storm') },
    { id: 'G-CA-6', cat: 'ca', checked: false, source: "Draft, goat-engine: Snatch Steal and Jinzo Goat text",
      title: 'Their monster pays your Tribute', best: 'Snatch Steal their Airknight Parshath, then Tribute it for Jinzo',
      why: 'One card (Snatch Steal) removes their monster for good and gives you a free Tribute for Jinzo.',
      board: [{ hand: ['Snatch Steal', 'Jinzo'] }, { m: ['Airknight Parshath'] }], run: 'turn',
      pass: t => t.firstSummon === 'Jinzo' && !t.theirField.length },
    { id: 'G-RES-2', baseline: true, cat: 'res', checked: false, source: "Draft, goat-engine: Black Luster Soldier - Envoy of the Beginning's Goat text",
      title: 'Cash in the Graveyard', best: 'Special Summon Black Luster Soldier by banishing a LIGHT and a DARK from the Graveyard, and still Normal Summon',
      why: 'It costs no card from the field and no Normal Summon: a 3000-ATK monster from a Graveyard you already built.',
      board: [{ hand: ['Black Luster Soldier - Envoy of the Beginning', 'Vorse Raider'], gy: ['Shining Angel', 'Sangan'] }, { m: ['Summoned Skull'] }], run: 'turn',
      pass: t => t.plays.includes('Special:Black Luster Soldier - Envoy of the Beginning') },
    { id: 'G-RES-3', cat: 'res', checked: false, source: "Draft, goat-engine: Snatch Steal's Goat text",
      title: 'Take the biggest threat', best: 'Snatch Steal their Jinzo, not their Sangan',
      why: 'Jinzo shuts off your Traps and is their best attacker; Sangan stolen and lost only gives them a search.',
      board: [{ hand: ['Snatch Steal'], st: [{ n: 'Mirror Force', pos: 'set' }] }, { m: ['Jinzo', 'Sangan'] }], run: 'turn',
      pass: t => t.plays.includes('Activate:Snatch Steal') && !t.theirField.includes('Jinzo') },
    { id: 'G-SEQ-2', cat: 'seq', checked: false, source: "Draft, goat-engine: Mystical Space Typhoon's Goat text",
      title: 'Clear before you attack', best: 'Mystical Space Typhoon their Set card before attacking',
      why: 'Their only Set card could be Mirror Force or Sakuretsu Armor; destroying it first makes the attacks safe.',
      board: [{ m: ['Vorse Raider', 'Airknight Parshath'], hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }], run: 'turn',
      pass: t => { const m = t.plays.indexOf('Activate:Mystical Space Typhoon'), a = t.plays.findIndex(p => p.startsWith('Attack')); return m >= 0 && (a < 0 || m < a); } },
    { id: 'G-SEQ-3', cat: 'seq', checked: false, source: "Draft, goat-engine: Pot of Greed's Goat text",
      title: 'Draw before you decide', best: 'Activate Pot of Greed before the Normal Summon',
      why: 'The two new cards may change which monster is the right summon; nothing is lost by drawing first.',
      board: [{ hand: ['Pot of Greed', 'Vorse Raider'], deckTop: ['Jinzo', 'Sangan'] }, { m: [{ n: 'Mystic Tomato', pos: 'def' }] }], run: 'turn',
      pass: t => { const p = t.plays.indexOf('Activate:Pot of Greed'), s = t.plays.findIndex(x => /^(Normal|Tribute|Set)/.test(x)); return p >= 0 && (s < 0 || p < s); } },
    { id: 'G-READ-2', cat: 'read', checked: false, source: "Draft, goat-engine: Mirror Force's Goat text",
      title: 'Spring the trap on the bigger attack', best: 'Activate Mirror Force when they attack with two Attack Position monsters',
      why: 'Mirror Force destroys every Attack Position monster they control: two for one, and the attack stops.',
      board: [{ m: [{ n: 'Sangan', pos: 'def' }], st: [{ n: 'Mirror Force', pos: 'set' }] }, { m: ['Vorse Raider', 'Airknight Parshath'] }],
      reach: (g, { opt, passTo }) => { E.act(g, [opt(/^end$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^bp$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^atk:/).key]); if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 1) E.act(g, [g.prompt.opts[0].key]); passTo(g, h => h.prompt.p === 0); },
      run: 'choice', pass: c => c.kind === 'act' && c.card === 'Mirror Force' },
    { id: 'G-SAFE-4', baseline: true, cat: 'safe', checked: false, source: 'Draft, goat-engine',
      title: "Don't attack into a bigger monster", best: 'Attack Sangan with Vorse Raider (1900 ATK), never Jinzo (2400 ATK)',
      why: 'Attacking Jinzo loses Vorse Raider and 500 Life Points for nothing; Sangan is the safe target.',
      board: [{ m: ['Vorse Raider'] }, { m: ['Jinzo', 'Sangan'] }], run: 'turn',
      pass: t => t.myField.includes('Vorse Raider') },
    { id: 'G-SAFE-5', cat: 'safe', checked: false, source: "Zack, 2026-12-01: never Set a monster worth its face-up effect",
      title: 'Summon Black Luster Soldier face-up', best: 'Special Summon Black Luster Soldier face-up and use it, never hold it back for no reason',
      why: 'Its banish only works face-up on the field; a 3000-ATK answer sitting in the hand does nothing.',
      board: [{ hand: ['Black Luster Soldier - Envoy of the Beginning'], gy: ['Shining Angel', 'Sangan'] }, { m: [{ n: 'Spirit Reaper', pos: 'def' }] }], run: 'turn',
      pass: t => t.theirBanished.includes('Spirit Reaper') || t.myField.includes('Black Luster Soldier - Envoy of the Beginning') },
  ],
  edison: [
    // Edison positions, drafts by edison-engine (2026-12-01) until Zack confirms each best play. Built from the cards' Edison text.
    { id: 'E-CA-1', cat: 'ca', checked: false, source: "Draft, edison-engine: Sangan's Edison text",
      title: 'Plus one from Sangan', best: 'Tribute Sangan (not the Warwolf) for Caius and search with Sangan',
      why: 'Sangan sent to the GY adds a monster from the Deck: the Tribute costs nothing, and the Warwolf stays on the field.',
      board: [{ m: ['Sangan', 'Gene-Warped Warwolf'], hand: ['Caius the Shadow Monarch'], deckTop: ['Mystic Tomato', 'Card Trooper'] }, { m: [{ n: 'Vorse Raider', pos: 'def' }] }], run: 'turn',
      pass: t => t.firstSummon === 'Caius the Shadow Monarch' && t.searched && t.myField.includes('Gene-Warped Warwolf') },
    { id: 'E-CA-2', cat: 'ca', checked: false, source: 'Draft, edison-engine: Brain Control and Caius Edison text',
      title: 'Their monster pays your Tribute', best: "Brain Control their Vorse Raider, Tribute it for Caius, banish their Set card",
      why: 'One card (Brain Control) removes two of theirs: the stolen monster goes to their GY as the Tribute and Caius banishes the Set card.',
      board: [{ hand: ['Brain Control', 'Caius the Shadow Monarch'] }, { m: ['Vorse Raider'], st: [{ n: 'Mirror Force', pos: 'set' }] }], run: 'turn',
      pass: t => t.firstSummon === 'Caius the Shadow Monarch' && !t.theirField.length && t.theirBanished.includes('Mirror Force') },
    { id: 'E-CA-3', cat: 'ca', checked: false, source: 'Draft, edison-engine: Heavy Storm Edison text',
      title: 'Heavy Storm only when it pays', best: 'Activate Heavy Storm when they have 2 Set cards and you have none',
      why: 'It destroys every Spell and Trap on the field: two of theirs for one of yours.',
      board: [{ hand: ['Heavy Storm', 'Vorse Raider'] }, { st: [{ n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }], run: 'turn',
      pass: t => t.plays.includes('Activate:Heavy Storm') },
    { id: 'E-CA-4', cat: 'ca', checked: false, source: 'Draft, edison-engine: Heavy Storm Edison text',
      title: 'No Heavy Storm into your own Traps', best: 'Keep Heavy Storm (or use Mystical Space Typhoon) when you have 2 Set Traps and they have 1 Set card',
      why: 'Heavy Storm would destroy two of your cards to get one of theirs.',
      board: [{ hand: ['Heavy Storm', 'Mystical Space Typhoon'], st: [{ n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }, { st: [{ n: 'Dust Tornado', pos: 'set' }] }], run: 'turn',
      pass: t => !t.plays.includes('Activate:Heavy Storm') },
    { id: 'E-RES-1', cat: 'res', checked: false, source: "Draft, edison-engine: Spirit Reaper's Edison text",
      title: 'Spend removal where battle cannot reach', best: "Tribute Summon Caius and banish Spirit Reaper, then attack Vorse Raider",
      why: 'Spirit Reaper cannot be destroyed by battle, so Caius\'s banish is the only answer; Caius beats Vorse Raider in battle anyway.',
      board: [{ m: ['Gene-Warped Warwolf'], hand: ['Caius the Shadow Monarch'] }, { m: ['Vorse Raider', { n: 'Spirit Reaper', pos: 'def' }] }], run: 'turn',
      pass: t => t.theirBanished.includes('Spirit Reaper') },
    { id: 'E-RES-2', cat: 'res', checked: false, source: "Draft, edison-engine: Dark Armed Dragon's Edison text",
      title: 'Cash in the Graveyard', best: 'Special Summon Dark Armed Dragon with exactly 3 DARKs in the GY',
      why: 'It costs no card and no Normal Summon: a free 2800-ATK monster from the Graveyard you already built.',
      board: [{ hand: ['Dark Armed Dragon', 'Vorse Raider'], gy: ['Blackwing - Kalut the Moon Shadow', 'Blackwing - Bora the Spear', 'Blackwing - Shura the Blue Flame'] }, { m: ['Vorse Raider'] }], run: 'turn',
      pass: t => t.plays.includes('Special:Dark Armed Dragon') },
    { id: 'E-RES-3', cat: 'res', checked: false, source: "Draft, edison-engine: Caius's Edison text",
      title: 'Tribute the weaker monster', best: 'Tribute the Warwolf for Caius, banish their Set card, keep Dark Armed Dragon',
      why: 'The Tribute costs a monster: giving up the 2000-ATK Warwolf keeps the 2800-ATK Dragon, and Caius clears the Set card before anything attacks.',
      board: [{ m: ['Dark Armed Dragon', 'Gene-Warped Warwolf'], hand: ['Caius the Shadow Monarch'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }], run: 'turn',
      pass: t => t.firstSummon === 'Caius the Shadow Monarch' && t.theirBanished.includes('Mirror Force') && t.myField.includes('Dark Armed Dragon') },
    { id: 'E-SEQ-1', cat: 'seq', checked: false, source: "Draft, edison-engine: Cyber Dragon's Edison text",
      title: 'Cyber Dragon before the Normal Summon', best: 'Special Summon Cyber Dragon first, then Normal Summon Vorse Raider',
      why: 'Cyber Dragon only comes out while you control no monster. Summon Vorse Raider first and Cyber Dragon is stuck in the hand.',
      board: [{ hand: ['Cyber Dragon', 'Vorse Raider'] }, { m: [{ n: 'Gene-Warped Warwolf', pos: 'def' }] }], run: 'turn',
      pass: t => t.plays.includes('Special:Cyber Dragon') && t.myField.includes('Vorse Raider') },
    { id: 'E-SEQ-2', cat: 'seq', checked: false, source: 'Draft, edison-engine: Jinzo and Caius Edison text',
      title: 'Lock first, then commit', best: 'Tribute Summon Jinzo (Tributing the Warwolf, not a DARK) before Special Summoning Dark Armed Dragon',
      why: "With Jinzo face-up, their Set Torrential Tribute can't answer Dark Armed Dragon. The Tribute must not be a DARK: a 4th DARK in the GY stops Dark Armed Dragon.",
      board: [{ m: ['Gene-Warped Warwolf'], hand: ['Jinzo', 'Dark Armed Dragon'], gy: ['Blackwing - Kalut the Moon Shadow', 'Blackwing - Bora the Spear', 'Blackwing - Shura the Blue Flame'] }, { st: [{ n: 'Torrential Tribute', pos: 'set' }] }], run: 'turn',
      pass: t => t.firstSummon === 'Jinzo' && t.myField.includes('Dark Armed Dragon') },
    { id: 'E-SEQ-3', cat: 'seq', checked: false, source: 'Draft, edison-engine: Mystical Space Typhoon Edison text',
      title: 'Clear before you attack', best: 'Mystical Space Typhoon their Set card before attacking',
      why: 'Their only Set card could be Mirror Force or Dimensional Prison; destroying it first makes the attacks safe.',
      board: [{ m: ['Vorse Raider', 'Gene-Warped Warwolf'], hand: ['Mystical Space Typhoon'] }, { st: [{ n: 'Mirror Force', pos: 'set' }] }], run: 'turn',
      pass: t => { const m = t.plays.indexOf('Activate:Mystical Space Typhoon'), a = t.plays.findIndex(p => p.startsWith('Attack')); return m >= 0 && (a < 0 || m < a); } },
    { id: 'E-READ-1', cat: 'read', checked: false, source: 'Must-do play (guard AI8), Edison board',
      title: 'Chain it or lose it', best: 'Activate the Set Scapegoat in response to Mystical Space Typhoon targeting it',
      why: 'Scapegoat is about to be destroyed for nothing; chained, it still makes four Sheep Tokens.',
      board: 'scapegoat', run: 'choice', side: 1, pass: c => c.kind === 'act' && c.card === 'Scapegoat' },
    { id: 'E-READ-2', cat: 'read', checked: false, source: "Draft, edison-engine: Solemn Judgment's Edison text",
      title: 'Save the counter for the threat', best: 'Solemn Judgment the Dark Armed Dragon',
      why: 'Their biggest play this turn is a 2800-ATK monster that destroys a card each turn; it is worth half your Life Points.',
      board: [{ st: [{ n: 'Solemn Judgment', pos: 'set' }] }, { hand: ['Dark Armed Dragon'], gy: ['Blackwing - Kalut the Moon Shadow', 'Blackwing - Bora the Spear', 'Blackwing - Shura the Blue Flame'] }],
      reach: (g, { opt, passTo }) => { E.act(g, [opt(/^end$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^sp:/).key]); passTo(g, h => h.prompt.p === 0); },
      run: 'choice', pass: c => c.kind === 'act' && c.card === 'Solemn Judgment' },
    { id: 'E-READ-3', cat: 'read', checked: false, source: 'Draft, edison-engine: Mirror Force Edison text',
      title: 'Spring the trap on the bigger attack', best: 'Activate Mirror Force when they attack with two Attack Position monsters',
      why: 'Mirror Force destroys every Attack Position monster they control: two for one, and the attack stops.',
      board: [{ m: [{ n: 'Sangan', pos: 'def' }], st: [{ n: 'Mirror Force', pos: 'set' }] }, { m: ['Vorse Raider', 'Gene-Warped Warwolf'] }],
      reach: (g, { opt, passTo }) => { E.act(g, [opt(/^end$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^bp$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^atk:/).key]); if (g.prompt && g.prompt.type === 'pick' && g.prompt.p === 1) E.act(g, [g.prompt.opts[0].key]); passTo(g, h => h.prompt.p === 0); },
      run: 'choice', pass: c => c.kind === 'act' && c.card === 'Mirror Force' },
    { id: 'E-SAFE-1', cat: 'safe', checked: false, source: 'Must-do play (guard AI6), Edison board',
      title: 'Stop a lethal attack', best: 'Activate Mirror Force against the attack that would end the duel',
      why: 'Passing loses the duel on the spot; the Trap is only worth anything if you are still playing.',
      board: 'lethal', run: 'choice', side: 1, pass: c => c.kind === 'act' && c.card === 'Mirror Force' },
    { id: 'E-SAFE-2', cat: 'safe', checked: false, source: 'Must-do play (guard AI7), Edison board',
      title: 'Take the win', best: 'Attack directly for lethal',
      why: 'The attack ends the duel; nothing else on the board matters.',
      board: 'win', run: 'choice', pass: c => c.kind === 'atk' },
    { id: 'E-SAFE-3', cat: 'safe', checked: false, source: 'Draft, edison-engine',
      title: "Don't attack into a bigger monster", best: 'Attack Sangan with Gene-Warped Warwolf (2000 ATK), never Cyber Dragon (2100 ATK)',
      why: 'Attacking Cyber Dragon loses the Warwolf and 100 Life Points for nothing; Sangan is the safe target.',
      board: [{ m: ['Gene-Warped Warwolf'] }, { m: ['Cyber Dragon', 'Sangan'] }], run: 'turn',
      pass: t => t.myField.includes('Gene-Warped Warwolf') },
    { id: 'E-SAFE-4', cat: 'safe', checked: false, source: "Zack, 2026-12-01 (Goat): never Set a monster worth its face-up effect",
      title: 'Summon the Monarch face-up', best: 'Tribute Summon Caius face-up, never Set it',
      why: "Set, Caius's banish never happens: it only works when it is Tribute Summoned.",
      board: [{ m: ['Sangan'], hand: ['Caius the Shadow Monarch'] }, { m: ['Vorse Raider'] }], run: 'turn', pass: t => t.plays.includes('Tribute:Caius the Shadow Monarch') },
    { id: 'E-CA-5', cat: 'ca', checked: false, source: "Draft, edison-engine: Dark Armed Dragon's Edison text",
      title: 'Turn the Graveyard into removal', best: "Banish a DARK from the GY with Dark Armed Dragon's effect to destroy Goyo Guardian, then attack",
      why: "Goyo Guardian ties Dark Armed Dragon at 2800, so battle trades them; the effect removes it for a card that was already used.",
      board: [{ m: ['Dark Armed Dragon'], gy: ['Blackwing - Kalut the Moon Shadow', 'Blackwing - Bora the Spear', 'Blackwing - Shura the Blue Flame'] }, { m: ['Goyo Guardian'] }], run: 'turn',
      pass: t => !t.theirField.length && t.myField.includes('Dark Armed Dragon') },
    { id: 'E-RES-4', cat: 'res', checked: false, source: "Players' saved duels: Card Trooper used right after it's summoned 91% of 94 times (sweep of Dec 1)",
      title: 'Card Trooper sends 3', best: "Send 3 cards with Card Trooper's effect (1900 ATK) and destroy Mystic Tomato in battle",
      why: 'At 1900 ATK it beats Mystic Tomato and survives; sending fewer leaves it at 1400 or less and it trades or loses.',
      board: [{ m: ['Card Trooper'] }, { m: ['Mystic Tomato'] }], run: 'turn',
      pass: t => !t.theirField.includes('Mystic Tomato') && t.myField.includes('Card Trooper') },
    { id: 'E-RES-5', cat: 'res', checked: false, source: "Players' saved duels: Lonefire Blossom used right after it's summoned 88% of 81 times (sweep of Dec 1)",
      title: 'Lonefire Blossom fetches the boss', best: 'Normal Summon Lonefire Blossom, Tribute it, Special Summon Tytannial from the Deck',
      why: 'One Normal Summon becomes a 2800-ATK monster that negates targeting effects.',
      board: [{ hand: ['Lonefire Blossom'], deckTop: ['Tytannial, Princess of Camellias', 'Mystic Tomato'] }, { m: ['Vorse Raider'] }], run: 'turn',
      pass: t => t.myField.includes('Tytannial, Princess of Camellias') },
    { id: 'E-RES-6', cat: 'res', checked: false, source: "Players' saved duels: Injection Fairy Lily used 81% (sweep of Dec 1); a player's report, Dec 1 (R-1047)",
      title: 'Lily pays for the kill', best: "Attack Vorse Raider with Injection Fairy Lily and pay 2000 LP for +3000 ATK",
      why: 'At 8000 LP, 2000 LP buys a monster and 1500 damage; Lily survives at 3400 ATK.',
      board: [{ m: ['Injection Fairy Lily'] }, { m: ['Vorse Raider'] }], run: 'turn',
      pass: t => !t.theirField.includes('Vorse Raider') && t.myField.includes('Injection Fairy Lily') },
    { id: 'E-SEQ-4', cat: 'seq', checked: false, source: 'Draft, edison-engine: Junk Synchron and Quillbolt Hedgehog Edison text',
      title: 'Build the Synchro', best: 'Normal Summon Junk Synchron, bring back Quillbolt Hedgehog, Synchro Summon Junk Warrior',
      why: 'The Tuner revives a Level 2 from the GY, and the two make a Level 5 Synchro: 2300 ATK beats their 2000-ATK Warwolf, which neither material can.',
      board: [{ hand: ['Junk Synchron'], gy: ['Quillbolt Hedgehog'], extra: ['Junk Warrior'] }, { m: ['Gene-Warped Warwolf'] }], run: 'turn',
      pass: t => t.myField.includes('Junk Warrior') },
    { id: 'E-READ-4', cat: 'read', checked: false, source: "Draft, edison-engine: Solemn Judgment's Edison text",
      title: 'Protect your back row', best: 'Solemn Judgment their Heavy Storm when you have 3 Set cards',
      why: 'Heavy Storm would destroy all 3 of your Set cards; Solemn Judgment trades one card and half your LP to keep the other two.',
      board: [{ st: [{ n: 'Solemn Judgment', pos: 'set' }, { n: 'Mirror Force', pos: 'set' }, { n: 'Torrential Tribute', pos: 'set' }] }, { hand: ['Heavy Storm'] }],
      reach: (g, { opt, passTo }) => { E.act(g, [opt(/^end$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); const hs = g.p[1].hand.find(c => E.name(c) === 'Heavy Storm'); E.act(g, [opt(new RegExp('^a:' + hs.u + ':')).key]); passTo(g, h => h.prompt.p === 0); },
      run: 'choice', pass: c => c.kind === 'act' && c.card === 'Solemn Judgment' },
    { id: 'E-SAFE-5', cat: 'safe', checked: false, source: 'Must-do play (stay alive), Edison board',
      title: 'Battle Fader stops lethal', best: 'Special Summon Battle Fader from the hand when the lethal direct attack is declared',
      why: 'It ends the Battle Phase; passing loses the duel.',
      board: [{ lp: 1500, hand: ['Battle Fader'] }, { m: ['Vorse Raider'] }],
      reach: (g, { opt, passTo }) => { E.act(g, [opt(/^end$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^bp$/).key]); passTo(g, h => h.prompt.p === 1 && h.prompt.type === 'idle'); E.act(g, [opt(/^atk:\d+:d$/).key]); passTo(g, h => h.prompt.p === 0); },
      run: 'choice', pass: c => c.kind === 'act' && c.card === 'Battle Fader' },
  ],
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
  if (pos.reach) return pos.reach(g, { opt, passTo });   // a position may set itself up (edison-engine, 2026-12-01)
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
  t.myField = g.p[0].m.filter(Boolean).map(E.name);   // the computer's own monsters after its turn (edison-engine, 2026-12-01)
  return !!pos.pass(t);
}
function rng(key) { let h = 2166136261; for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function score(levels = AI.LEVELS) {
  const out = { format: FMT, when: new Date().toISOString(), cats: CATS, positions: [], levels: {} };
  const random = Math.random;
  for (const lv of levels) {
    const runs = RUNS || (lv === 'beginner' || lv === 'intermediate' ? 8 : 3); const byCat = {}, byCatAll = {};
    for (const pos of POSITIONS[FMT]) {
      // seeded dice per position, level and run (2026-12-01, with fixed thinking): the same code always scores the same, so a change
      // in score means a change in play, not luck; the levels that slip still slip, on the same rolls every time
      let hit = 0; for (let r = 0; r < runs; r++) { Math.random = rng(`${pos.id}|${lv}|${r}`); try { if (once(pos, lv, 1 + r)) hit++; } catch (e) { /* a crash scores 0 */ } }
      /* totals count only positions Zack checked; drafts get a second total (totalAll) so a new format isn't blank; baselines (easy at
       every level) count in neither (goat-engine, 2026-12-01) */
      const s = hit / runs; if (!pos.baseline) { (byCatAll[pos.cat] = byCatAll[pos.cat] || []).push(s); if (pos.checked !== false) (byCat[pos.cat] = byCat[pos.cat] || []).push(s); }
      let row = out.positions.find(x => x.id === pos.id); if (!row) out.positions.push(row = { id: pos.id, cat: pos.cat, title: pos.title, best: pos.best, why: pos.why, source: pos.source, checked: pos.checked, baseline: !!pos.baseline, scores: {} });
      row.scores[lv] = Math.round(s * 100);
    }
    const sum = B => { let tot = 0, w = 0; const cats = {};
      for (const [c, arr] of Object.entries(B)) { const v = arr.reduce((a, b) => a + b, 0) / arr.length; cats[c] = Math.round(v * 100); tot += v * CATS[c].weight; w += CATS[c].weight; }
      return { total: w ? Math.round(tot / w * 100) : null, cats }; };
    const ck = sum(byCat), all = sum(byCatAll);
    out.levels[lv] = { total: ck.total, cats: ck.cats, totalAll: all.total, catsAll: all.cats };
  }
  Math.random = random; return out;
}
if (process.argv[1] && process.argv[1].endsWith('rubric.mjs')) console.log(JSON.stringify(score()));
