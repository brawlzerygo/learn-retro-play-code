// Shared cards (Zack, 2026-12-02: "if it's the same card that had the same text in both 2005 and 2010, like it needs to apply to both"):
// the Goat guards of cards whose Goat period script was ported to Edison, run again on the Edison rules. Each listed Goat test file is
// loaded with its format switched to Edison, and only the lines about these cards are kept.
//   node play/engine-ygo/tests/shared-cards.mjs
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const H = path.dirname(new URL(import.meta.url).pathname.replace(/%20/g, ' '));
const CARDS = ['Catapult Turtle', 'D.D. Designator', 'Dark Snake Syndrome', 'Diffusion Wave-Motion', 'Ekibyo Drakmord', 'Element Soldier', 'Fiber Jar',
  'Fissure', 'Raigeki', 'Kuriboh', 'Magic Reflector', 'Pineapple Blast', 'Premature Burial', 'Raging Flame Sprite', 'Smoke Grenade of the Thief',
  'Theinen the Great Sphinx', 'Throwstone Unit', 'Timeater', 'Burning Land', 'Deal of Phantom', 'Element Dragon', 'Slate Warrior', 'Tyrant Dragon', 'My Body as a Shield', 'King Tiger Wanghu', 'Giant Rat'];
const FILES = ['patches-goat.mjs', 'card-rulings/goat-03.mjs', 'card-rulings/goat-04.mjs', 'card-rulings/goat-05.mjs', 'card-rulings/goat-06.mjs', 'card-rulings/goat-07.mjs', 'card-rulings/goat-09.mjs', 'card-rulings/goat-10.mjs', 'card-rulings/goat-11.mjs',
  'card-rulings/goat-12.mjs', 'card-rulings/goat-13.mjs', 'card-rulings/goat-14.mjs', 'card-rulings/goat-15.mjs'];
// Goat-only halves of a check, where the Edison text differs on purpose (EDISON_RULES.md, Shared cards with Goat)
const SKIP = [/^Burning Land: not offered with no Field Spell/];
let bad = 0, n = 0;
for (const f of FILES) {
  const src = fs.readFileSync(path.join(H, f), 'utf8'), out = path.join(path.dirname(path.join(H, f)), '.shared-' + path.basename(f));
  const ed = src.replace(/ctx\.FORMATS\.goat\.cards, \{ format: 'goat' \}/g, "ctx.FORMATS.edison.cards, { format: 'edison' }").replace(/FORMATS\.goat/g, 'FORMATS.edison').replace(/\byv: 4\b/g, 'yv: E.defaultYv');   // the newest Edison rules revision
  fs.writeFileSync(out, ed);
  let text = ''; try { text = execFileSync(process.execPath, [out], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { text = (e.stdout || '') + (e.stderr || ''); } finally { fs.rmSync(out, { force: true }); }
  for (const line of text.split('\n')) { if (!/^(ok|PASS|FAIL)/.test(line)) continue; const title = line.slice(5).split(':')[0]; if (SKIP.some(re => re.test(line.slice(5)))) continue; if (!CARDS.some(c => title.includes(c)) && !/^Different Dimension Dragon/.test(title)) continue; n++; if (line.startsWith('FAIL')) bad++; console.log(line.slice(0, 260)); }
}
console.log(bad ? `${bad} of ${n} FAIL` : `all ${n} ok`); process.exitCode = bad ? 1 : 0;
