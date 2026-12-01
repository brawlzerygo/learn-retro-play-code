// Clean duel sounds (Zack, 2026-11-30: "stop with the 'epic' sounds they sound out of place. we need mechanical sensible sfx, that represent
// what is happening on the field, not too overdone, not too flashy, but clean and sensible"; picks: real card sounds for card moves plus short
// clean effect sounds, summon = card snap + short shimmer, attack = whoosh then one clean hit, every moment keeps a sound).
// ElevenLabs sound generation into mockups/sfx/v5/<name>.raw.mp3 (skips files that exist), leveled to -18 LUFS as <name>.mp3.
// Draw and phase stay Zack's earlier picks (v_draw, v_phase), so they are not generated here.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = env.ELEVENLABS_API_KEY;
export const SOUNDS = {
  'place': ['a single playing card placed firmly onto a felt table, soft crisp tap, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'set': ['a playing card laid face down on a felt table, soft muted slide and tap, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'flip': ['a single playing card flipped over quickly, crisp paper flick, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'summon': ['a playing card snapped down firmly on a table followed by a short soft bright magical shimmer, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.9],
  'synchro': ['a short soft rising magical shimmer of bright chimes that resolves with a gentle card snap, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 1.4],
  'spell': ['a short soft magical sparkle swish, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.6],
  'trap': ['a small metal latch clicking shut, quick and crisp, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'chain': ['a short light metal chain link clink, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'resolve': ['a soft short airy release, gentle low whoosh, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'attack': ['a short quick swoosh of air, a fast light movement, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'clash': ['one short light sword clink, a single clean metal tap with a tiny ring, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.6],
  'direct': ['one short dull muted thud impact, like a fist on a cushion, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.5],
  'destroy': ['a small glass pane cracking and shattering briefly, light and quick, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.7],
  'lp': ['a soft fast digital counter ticking down, quiet clicks, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.8],
  'heal': ['a soft short gentle rising chime, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.8],
  'turn': ['a soft single wooden block knock with a light airy swish, calm, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.6],
  'coin': ['a single coin flipped with a metallic ping, spinning briefly, then landing with a small clink on a wooden table, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 1.4],
  'win': ['a short bright positive chime phrase of three rising notes, gentle and clean, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 1.5],
  'lose': ['a short soft low descending two note chime, gentle and calm, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 1.5],
  'shuffle': ['a deck of playing cards riffle shuffled once, crisp paper riffle and bridge, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 1.2],
  'dice': ['a single plastic die rolled on a wooden table, short rattle and stop, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 1.0],
  'pack': ['a foil booster pack torn open, short crisp foil rip, subtle clean card game sound effect, short, dry, not cinematic, foley only, no human sounds, no music, no voice', 0.7],
};
const dir = path.join(PLAY, 'mockups/sfx/v5'); fs.mkdirSync(dir, { recursive: true });
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [n, [text, dur]] of Object.entries(SOUNDS)) {
  const raw = path.join(dir, n + '.raw.mp3'), out = path.join(dir, n + '.mp3');
  if (!fs.existsSync(raw)) {
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.6 }) });
    if (!r.ok) { console.log(n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
    fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer())); console.log('made', n);
  }
  if (!fs.existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '128k', out]);
}
