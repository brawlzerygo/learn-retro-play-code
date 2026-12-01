// Tabletop-style menu sounds, two options each, for Zack to pick (2026-11-24: "make tabletop versions for the menus").
// ElevenLabs sound generation into mockups/sfx/menu/<name>.raw.mp3 (skips files that exist).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const S = {
  click_a: ['a single crisp tap of a fingertip on the back of a trading card, short, clean, close up', 0.5],
  click_b: ['a short soft snap of a trading card corner flicked once, clean UI click, close up', 0.5],
  nav_a: ['a quick smooth slide of one trading card across a felt playmat, short swish, clean', 0.6],
  nav_b: ['a fast riffle of a few trading cards, short and soft, clean', 0.7],
  hover_a: ['a tiny faint tick of a card edge being touched, extremely short and quiet', 0.5],
  hover_b: ['a very soft short paper brush, a fingertip grazing a trading card, tiny', 0.5],
};
const dir = path.join(PLAY, 'mockups/sfx/menu'); fs.mkdirSync(dir, { recursive: true });
for (const [n, [text, dur]] of Object.entries(S)) {
  if (fs.existsSync(path.join(dir, n + '.mp3'))) continue;
  const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.65 }) });
  if (!r.ok) { console.log(n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
  fs.writeFileSync(path.join(dir, n + '.raw.mp3'), Buffer.from(await r.arrayBuffer())); console.log('ok', n);
}
