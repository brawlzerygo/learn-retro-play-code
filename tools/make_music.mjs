// Background music for the game, made with ElevenLabs Music (Zack, 2026-11-24: "lofi/chillhop with a retro anime feel", "elevenlabs").
// Terms (elevenlabs.io/music-terms, checked 2026-11-24): paid plans may use output commercially, indie games included; prompts never
// name an artist, song, album or label. About 900 credits a minute. Skips tracks that already exist; pass names to remake them.
// node tools/make_music.mjs [name ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '..', '.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = env.ELEVENLABS_API_KEY;
const OUT = path.join(PLAY, 'assets', 'music');

const TRACKS = {
  m_menu: ['Instrumental lofi chillhop loop for a retro anime card game main menu. Mellow dusty boom-bap drums, warm Rhodes electric piano chords, soft vinyl crackle, a gentle 90s anime-style synth lead melody, deep round bass. Calm, nostalgic, cozy late-night card shop mood. 82 BPM. Steady groove from start to end with no big build or drop, so it loops cleanly.', 120000],
  m_duel: ['Instrumental chillhop beat for a retro anime card game duel. Punchier swung hip-hop drums, plucky bass, bright 90s anime-style synth brass and electric piano hooks, light tape saturation and vinyl texture. Focused, confident and a little tense, but still laid-back so players can think. 92 BPM. Even energy throughout with no big ending, so it loops cleanly.', 150000],
};

if (!KEY) { console.error('ELEVENLABS_API_KEY missing in learn-edison/.env'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TRACKS).filter(n => !fs.existsSync(path.join(OUT, n + '.mp3')));
for (const n of want) {
  const [prompt, ms] = TRACKS[n];
  const r = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, music_length_ms: ms, force_instrumental: true, model_id: 'music_v2_5' }) });
  if (!r.ok) { console.error(n, 'failed', r.status, (await r.text()).slice(0, 400)); process.exitCode = 1; continue; }
  fs.writeFileSync(path.join(OUT, n + '.raw.mp3'), Buffer.from(await r.arrayBuffer()));
  console.log(n, 'ok');
}
