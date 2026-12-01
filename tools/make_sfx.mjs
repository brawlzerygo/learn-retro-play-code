// Makes the game's sound effects with ElevenLabs sound generation (Zack's OK, 2026-11-24), into assets/sfx/<name>.mp3.
// Only the names given (or every missing one) are made, so re-running costs nothing for sounds that exist.
//   node play/tools/make_sfx.mjs [name ...]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const PLAY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(PLAY, '../.env'), 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const KEY = env.ELEVENLABS_API_KEY;
const S = {
  // Broadcast set (Zack, 2026-11-24: "overhaul the sound effects too to match the new look and feel")
  b_tick: ['tiny crisp digital UI tick, sports broadcast graphics, very short and clean', 0.5],
  b_select: ['punchy short broadcast UI click with a tiny swoosh, sports TV graphics, clean and modern', 0.5],
  b_screen: ['fast sports broadcast graphics swoosh transition, clean and punchy', 0.7],
  b_draw: ['quick sharp single card swipe, crisp and clean, modern game', 0.5],
  b_place: ['solid punchy card slam onto a table with a subtle low thump, modern game, clean', 0.5],
  b_set: ['soft muted card laid face down on a table, short and clean', 0.5],
  b_flip: ['quick snappy card flip with a small whoosh, clean', 0.5],
  b_summon: ['energetic summon stinger, short rising synth whoosh into a bright punchy hit, sports broadcast style', 1.0],
  b_synchro: ['big dramatic stinger, rising energy riser into a heavy cinematic impact with shimmer, sports broadcast style', 1.8],
  b_activate: ['quick bright digital activation stinger, tech chime, broadcast graphics', 0.7],
  b_chain: ['two quick tense digital stabs, broadcast alert, clean', 0.7],
  b_attack: ['aggressive fast whoosh swipe, game attack, clean', 0.6],
  b_hit: ['heavy punchy impact boom, game damage hit, tight low end, clean', 0.6],
  b_destroy: ['shatter burst with a digital crunch that fades, game, clean', 0.9],
  b_lp: ['rapid digital score counter ticking down, clean blips', 0.8],
  b_turn: ['sports broadcast transition stinger, punchy drum hit with a whoosh, energetic', 1.0],
  b_phase: ['short digital swipe whoosh like a broadcast lower third animating in', 0.6],
  b_win: ['triumphant sports broadcast victory stinger, brass and drums, bright, no crowd, no vocals', 3.0],
  b_lose: ['short downbeat broadcast stinger, descending synth, calm and not harsh, no vocals', 2.5],
  g_draw: ['quick clean card slide, a single playing card smoothly drawn from a deck, soft and short, video game UI, no scratching', 0.5],
  g_place: ['single playing card placed down on a cloth table, soft clean tap with a little low thud, video game', 0.5],
  g_set: ['card placed face down on a table, soft muted tap, video game', 0.5],
  g_flip: ['playing card flipped over quickly, clean soft snap, video game', 0.5],
  g_summon: ['bright magical summon, short rising shimmer with a soft whoosh, fantasy card video game', 1.1],
  g_synchro: ['powerful magical summon, energy surge rising into a bright chime and a deep soft impact, fantasy video game', 1.8],
  g_activate: ['short bright magic spell activation chime, clean shimmer, fantasy video game UI', 0.8],
  g_chain: ['quick two note mystical chime, card game chain link, clean, video game', 0.7],
  g_attack: ['fast clean sword swoosh, video game attack swing', 0.6],
  g_hit: ['punchy soft impact thump, video game damage hit, clean low end', 0.5],
  g_destroy: ['magic card shattering into sparkles, glassy crisp break that fades, video game', 0.9],
  g_lp: ['short digital counter ticking down, soft clean blips, video game life points', 0.8],
  g_turn: ['short bright turn start sting, two note uplifting chime, game UI', 1.0],
  g_win: ['short triumphant victory fanfare jingle, retro video game, bright and happy', 2.8],
  g_lose: ['short gentle defeat jingle, descending notes, retro video game, not harsh', 2.6],
};
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(S).filter(n => n.startsWith('b_') && !fs.existsSync(path.join(PLAY, 'assets/sfx', n + '.mp3'))); // the current set is b_; g_ was the first set
for (const n of want) {
  const [text, dur] = S[n];
  const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, duration_seconds: dur, prompt_influence: 0.6 }) });
  if (!r.ok) { console.log(n, 'FAILED', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
  fs.writeFileSync(path.join(PLAY, 'assets/sfx', n + '.mp3'), Buffer.from(await r.arrayBuffer())); console.log('ok', n);
}
