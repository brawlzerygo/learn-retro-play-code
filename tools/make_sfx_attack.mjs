// Attack sound options (Zack, 2026-11-30: "we need a better attack sound", with Master Duel as a reference only: no Master Duel audio is
// downloaded or used). Each option is a set: the dash as the attacker moves (atk), the hit on a monster (clash) and the hit on a player
// (direct). ElevenLabs sound generation into mockups/sfx/attack/<opt>-<part>.raw.mp3, leveled to -18 LUFS as <opt>-<part>.mp3.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const T = ', digital card game battle sound effect, crisp and punchy, short, foley only, no human sounds, no music, no voice';
const SOUNDS = {
  // A: blade slash. A fast rising dash, then a sharp sword slash with a solid hit
  'a-atk': ['a fast rising whoosh of a card dashing forward through the air' + T, 0.5],
  'a-clash': ['a sharp quick sword slash cutting through, followed by a solid punchy impact with a short bright metallic ring' + T, 0.8],
  'a-direct': ['a sharp sword slash followed by a heavy deep body impact thump with a short low rumble' + T, 0.9],
  // B: energy strike. A charged dash, then a bright energy impact
  'b-atk': ['a quick charged energy whoosh rushing forward, short and sharp' + T, 0.5],
  'b-clash': ['a bright sharp energy strike impact, a punchy crack with a quick electric sizzle tail' + T, 0.8],
  'b-direct': ['a heavy energy blast impact, deep punchy boom with a short crackle tail' + T, 0.9],
  // C: heavy hit. A weighty swing, then a thick punch with a little crunch
  'c-atk': ['a heavy weighty swing whoosh, low and fast' + T, 0.5],
  'c-clash': ['a thick heavy punch impact with a short crunchy crack and a little metal clang' + T, 0.7],
  'c-direct': ['a very heavy deep punch impact with a short crunch and low thump' + T, 0.8],
};
const dir = path.join(PLAY, 'mockups/sfx/attack'); fs.mkdirSync(dir, { recursive: true });
for (const [n, [text, dur]] of Object.entries(SOUNDS)) {
  const raw = path.join(dir, n + '.raw.mp3'), out = path.join(dir, n + '.mp3');
  if (!fs.existsSync(raw)) {
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.6 }) });
    if (!r.ok) { console.log(n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
    fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer())); console.log('made', n);
  }
  if (!fs.existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '128k', out]);
}
