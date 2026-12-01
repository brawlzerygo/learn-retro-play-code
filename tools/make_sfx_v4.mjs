// Epic duel sounds (Zack, 2026-11-30: "this is a tcg with attacking, battle, monsters, warriors, dragons... these sfx sound too danty. we need more epic sounding sfx across the board"; he disliked the light "pitter patter" card sounds).
// clanking... the sfx need to be relevant to whats happening"). ElevenLabs sound generation into mockups/sfx/v4/<name>.raw.mp3 (skips files
// that exist), then leveled to -18 LUFS as <name>.mp3. Zack picks on mockups/sfx/v4/index.html.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = env.ELEVENLABS_API_KEY;
export const SOUNDS = {
  'draw': ['a card drawn with a sharp heavy swish of air and a deep resonant snap, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.6],
  'place': ['a card slammed down onto a stone table, deep heavy thud with a low boom, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.6],
  'set': ['a card placed face down with a low heavy thump and a dark muffled whoosh, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.6],
  'flip': ['a card flipped face up with a sharp powerful whoosh and a metallic shing, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.6],
  'summon': ['a monster summoned: deep rumbling boom, burst of energy and a short powerful roar-like rush of wind, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.4],
  'synchro': ['massive energy charging through rings of light, rising power surge, then a huge thunderous explosion burst, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 2.0],
  'spell': ['a powerful magic spell cast, deep arcane whoosh with a bright crackling energy burst, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.0],
  'trap': ['a heavy iron trap slamming shut, loud metallic clang with a dark boom, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.8],
  'chain': ['heavy iron chains whipping and locking together, loud metallic rattle and clank, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.9],
  'resolve': ['a deep magical energy release, short low whoom, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.6],
  'attack': ['a mighty warrior charging forward, heavy sword swing with a powerful whoosh, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.7],
  'clash': ['two giant steel swords clashing with huge force, loud metallic clang, sparks, ringing impact, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.0],
  'direct': ['a massive heavy hit to a player, deep explosive punch impact with a boom, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.9],
  'destroy': ['a monster destroyed: a powerful shattering explosion of glass and energy, deep boom, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.2],
  'lp': ['life points draining, a fast heavy digital counter ticking down with a low rumble, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.9],
  'heal': ['a powerful healing light, rising holy choir-free shimmer swell with deep warmth, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.2],
  'turn': ['a new turn begins: deep epic taiko drum hit with a sweeping cinematic whoosh, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.2],
  'phase': ['a short deep cinematic whoosh transition with a low boom, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 0.6],
  'coin': ['a heavy gold coin flipped high, ringing metallic spin, then landing with a solid clink on stone, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.6],
  'win': ['epic victory, triumphant brass stab and big cymbal swell, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 2.5],
  'lose': ['defeat, deep low ominous brass hit fading into a dark rumble, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 2.5],
  'shuffle': ['a deck of cards shuffled fast and powerfully, sharp riffle with a deep snap, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.2],
  'dice': ['a heavy stone die thrown onto a stone table, rattling and tumbling, settling with a solid thud, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.4],
  'pack': ['a booster pack torn open with a sharp rip and a burst of magical sparkle energy, epic fantasy anime battle game sound effect, powerful, cinematic, clean, no music, no voice', 1.0],
};
const dir = path.join(PLAY, 'mockups/sfx/v4'); fs.mkdirSync(dir, { recursive: true });
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [n, [text, dur]] of Object.entries(SOUNDS)) {
  const raw = path.join(dir, n + '.raw.mp3'), out = path.join(dir, n + '.mp3');
  if (!fs.existsSync(raw)) {
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.6 }) });
    if (!r.ok) { console.log(n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
    fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer())); console.log('made', n);
  }
  if (!fs.existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '128k', out]);
}
