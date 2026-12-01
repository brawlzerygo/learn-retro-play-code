// Sample sound sets for the duel, so Zack can pick a direction (2026-11-24: "give me some other samples of sound effects for the dueling ui").
// ElevenLabs sound generation into mockups/sfx/<style>/<sound>.mp3 (skips files that exist). Then level them:
//   node play/tools/make_sfx_samples.mjs && (see the ffmpeg line in play/CLAUDE.md)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = env.ELEVENLABS_API_KEY;
const SOUNDS = ['draw', 'place', 'summon', 'activate', 'attack', 'destroy', 'turn'];
const STYLES = {
  tabletop: { // real cards on a table, with a light touch of magic
    draw: ['a single trading card slid off the top of a deck, crisp paper slide, close up, clean', 0.6],
    place: ['a trading card placed firmly onto a felt playmat, soft snap, close up, clean', 0.5],
    summon: ['a trading card slapped down on a table followed by a soft magical shimmer swell', 1.2],
    activate: ['a trading card flipped face up with a bright magical chime sparkle', 0.9],
    attack: ['a quick swoosh as a card slides forward across a table, then a soft thud', 0.8],
    destroy: ['a card swept off a table with a paper rustle and a soft magic dissolve', 1.0],
    turn: ['two soft wooden table knocks followed by a warm short chime', 1.0],
  },
  arcade: { // bright retro game, chiptune flavored
    draw: ['short bright retro arcade blip, card draw, 16-bit video game', 0.5],
    place: ['short retro arcade thunk, item placed, 16-bit video game, clean', 0.5],
    summon: ['retro 16-bit video game power up arpeggio rising, triumphant, short', 1.1],
    activate: ['retro 16-bit magic spell cast sound, sparkly rising chirp, short', 0.9],
    attack: ['retro 16-bit sword slash swoosh, punchy arcade attack', 0.6],
    destroy: ['retro 16-bit enemy defeated explosion, crunchy but clean, short', 0.9],
    turn: ['retro 16-bit video game turn start jingle, three bright notes', 1.1],
  },
  cinematic: { // anime battle: big whooshes, energy and impacts
    draw: ['fast airy anime whoosh, card drawn with a light energy flick', 0.5],
    place: ['deep short cinematic impact thump, card slammed down, clean', 0.5],
    summon: ['anime monster summon, rising energy whoosh into a deep powerful boom with shimmer', 1.6],
    activate: ['anime magic card activation, glowing energy hum swelling into a bright crystalline burst', 1.2],
    attack: ['anime battle attack, fast powerful whoosh and sharp energy slash', 0.9],
    destroy: ['anime monster destroyed, glass-like shatter with an energy burst, clean not harsh', 1.2],
    turn: ['anime battle turn start sting, short dramatic orchestral hit with shimmer', 1.3],
  },
};
for (const [style, set] of Object.entries(STYLES)) {
  const dir = path.join(PLAY, 'mockups/sfx', style); fs.mkdirSync(dir, { recursive: true });
  for (const n of SOUNDS) {
    const f = path.join(dir, n + '.raw.mp3'); if (fs.existsSync(f) || fs.existsSync(path.join(dir, n + '.mp3'))) continue;
    const [text, dur] = set[n];
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.6 }) });
    if (!r.ok) { console.log(style, n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); console.log('ok', style, n);
  }
}
