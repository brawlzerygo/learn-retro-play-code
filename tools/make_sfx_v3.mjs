// Duel sounds that match what happens (Zack, 2026-11-30: "the coin flip needs to sound like a coin, battling needs to sound like swords
// clanking... the sfx need to be relevant to whats happening"). ElevenLabs sound generation into mockups/sfx/v3/<name>.raw.mp3 (skips files
// that exist), then leveled to -18 LUFS as <name>.mp3. Zack picks on mockups/sfx/v3/index.html.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = env.ELEVENLABS_API_KEY;
export const SOUNDS = {
  'coin-a': ['a single metal coin flipped with a thumb, spinning ring in the air, then landing and settling on a wooden table, close up, clean, no music', 1.6],
  'coin-b': ['coin toss: a metal coin flick ping, short spin, then one bright clink as it lands flat on a table, clean, no music', 1.4],
  'attack-a': ['a single fast sword swing whoosh through the air, sharp blade swish, close up, clean, no music', 0.6],
  'attack-b': ['a warrior charging forward, quick heavy blade whoosh with a short battle grunt-free rush of air, clean, no music', 0.7],
  'clash-a': ['two steel swords clashing together once, loud metallic clank with a short ring, clean, no music', 0.8],
  'clash-b': ['sword strike blocked by a metal shield, heavy metallic clang and impact, short ring out, clean, no music', 0.9],
  'direct-a': ['a heavy punch impact hitting a person, deep body blow thud with a short whoosh before it, clean, no music', 0.7],
  'destroy-a': ['a glass panel shattering into pieces, crisp shatter and falling shards, short, clean, no music', 1.0],
  'destroy-b': ['a crystal shattering with a short magical burst, sparkly shards scattering, clean, no music', 1.0],
  'spell': ['a magic spell being cast, bright rising shimmer and sparkle with a soft whoosh, short, clean, no music', 0.9],
  'trap': ['a metal trap springing shut, sharp mechanical snap and clank, short, clean, no music', 0.6],
  'chain': ['a heavy metal chain link rattling and clinking once, short, close up, clean, no music', 0.7],
  'synchro': ['magical energy charging up quickly in rising rings, then a bright powerful burst, anime style, short, clean, no music', 1.6],
  'lp': ['a fast digital score counter ticking down, rapid short electronic ticks, clean, no music', 0.8],
  'heal': ['a gentle healing magic chime, soft rising bells and warm sparkle, short, clean, no music', 1.0],
  'shuffle': ['a deck of playing cards riffle shuffled once, then bridged, close up, clean, no music', 1.3],
  'dice': ['a single six-sided die thrown onto a wooden table, rattling and tumbling, then settling, clean, no music', 1.4],
  'wheel': ['a prize wheel spinning with a fast clicking ratchet that slows down, clean, no music', 2.0],
  'turn-a': ['a short smooth whoosh sweep with a soft warm rising synth tone, a new round starting in a video game, clean, no knocking, no music', 1.0],
  'turn-b': ['a quick airy swoosh followed by a bright short sparkle chime, turn change in a card game app, clean, no knocking, no music', 1.0],
  'draw-a': ['a single trading card drawn quickly from the top of a deck, crisp light paper flick, close up, clean, no music', 0.5],
  'draw-b': ['a card slid off a deck and snapped up into a hand, quick paper slide then a soft snap, close up, clean, no music', 0.6],
  'draw-c': ['a fast card draw with a tiny bright magical sparkle at the end, video game, clean, no music', 0.6],
  'phase-a': ['a short soft whoosh, smooth UI transition, clean, no music', 0.5],
  'phase-b': ['a single soft low wooden mallet tap on a deep drum with a gentle airy tail, game phase change, clean, no knocking, no music', 0.7],
  'phase-c': ['a short clean digital swipe with a soft two-note rising chime, game interface, clean, no music', 0.6],
  'pack': ['a foil trading card booster pack torn open, crinkly foil rip, close up, clean, no music', 1.0],
};
const dir = path.join(PLAY, 'mockups/sfx/v3'); fs.mkdirSync(dir, { recursive: true });
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [n, [text, dur]] of Object.entries(SOUNDS)) {
  const raw = path.join(dir, n + '.raw.mp3'), out = path.join(dir, n + '.mp3');
  if (!fs.existsSync(raw)) {
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.6 }) });
    if (!r.ok) { console.log(n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
    fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer())); console.log('made', n);
  }
  if (!fs.existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '128k', out]);
}
