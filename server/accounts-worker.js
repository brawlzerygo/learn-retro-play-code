// Learn Retro Play accounts (Cloudflare Worker + D1), for 1.88 (Zack, 2026-12-02: "use firebase ... lets set up the account and build
// the baseline"). Sign-in is Firebase Authentication (project learn-retro: email and password, or Google). The game signs the player in
// with the Firebase web SDK and sends its ID token as "Authorization: Bearer <token>"; this Worker checks the token itself (Google's
// public keys, no Firebase admin key needed) and keeps everything else in D1, keyed by the Firebase uid. No email, name or IP is stored.
//
// GET    /username?name=x   is this username free and allowed? { ok, reason }        (no sign-in needed)
// GET    /me                the signed-in player's profile, or 404 { needsProfile }
// POST   /me                create the profile { username, age13: true, terms: '<date of the terms agreed to>' }
// POST   /me/terms          agree to the current terms { terms } (profiles made before them, or after the terms change)
// POST   /me/username       change the username { username } (once every 30 days)
// GET    /save              the player's saved data { data, rev } (empty the first time)
// PUT    /save              write it { data, rev } (rev must match the stored one, so an old device can't overwrite a newer save)
// POST   /me/link-duels     attach this browser's past saved duels { pid } to the account
// POST   /duels/mine, /duels/one   the player's own saved duels, for replays (by this browser's pid and/or the signed-in uid)
// DELETE /me                delete the profile, the save and the link to past duels (the game deletes the Firebase user itself)
//
// Ready for online play: profiles keep rating_cpu, rating_online and flags, and the friends and blocks tables exist (accounts-schema.sql).
// Deploy: a new Worker "learn-retro-accounts" with a D1 binding named DB to learn-retro-reports (the database of the saved duels);
// run accounts-schema.sql in that database's console once. No secrets.

const PROJECT = 'learn-retro';
const ORIGINS = ['https://play.learnretro.com', 'https://preview-play.learnretro.com', 'http://localhost:8801'];
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const SAVE_MAX = 1000000;           // bytes of saved data per player (decks, settings, stats, replays: about 1 MB today at most)
const RENAME_DAYS = 30;
const WINDOW = 10 * 60 * 1000, PER_IP = 120;

// ---------- usernames ----------
// 3 to 20 letters, numbers or underscores; unique ignoring capitals; no reserved names; no profanity or slurs, including
// letter-swap spellings (a55, sh1t) and names hidden inside longer ones.
export const RESERVED = new Set(['admin', 'administrator', 'mod', 'moderator', 'learnretro', 'learn_retro', 'support', 'official', 'staff',
  'system', 'root', 'null', 'undefined', 'cpu', 'computer', 'konami', 'help', 'owner', 'dev', 'developer', 'zack']);
// matched anywhere in the name (after the swaps below): words with no innocent use inside other words
const BLOCK_ANY = ['fuck', 'fuk', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'nigg', 'faggot', 'fagot', 'retard', 'rapist',
  'nazi', 'hitler', 'kike', 'chink', 'tranny', 'wetback', 'beaner', 'dyke', 'pussy', 'penis', 'vagina',
  'porn', 'hentai', 'molest', 'pedophile', 'kkk', 'jizz', 'dildo', 'boob', 'twat', 'wank', 'bastard', 'killyourself'];
// matched only as a whole word part (split on _ and digits): short words that live inside innocent ones (ass in classic, tit in title,
// rape in grape, coon in raccoon, cum in cucumber, anal in analysis, cock in peacock, pedo in torpedo)
const BLOCK_WORD = ['ass', 'asshole', 'fag', 'tit', 'tits', 'sex', 'dick', 'hoe', 'hoes', 'jap', 'paki', 'negro', 'homo', 'nonce',
  'rape', 'coon', 'cum', 'anal', 'cock', 'pedo', 'spic', 'gook', 'semen', 'nude', 'kys'];
const SWAP = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i' };
const norm = s => s.toLowerCase().replace(/[013457899@$!]/g, c => SWAP[c] || c);
const squeeze = s => s.replace(/(.)\1+/g, '$1');   // fuuuck -> fuck
export function checkUsername(name) {
  if (typeof name !== 'string') return { ok: false, reason: 'Pick a username.' };
  const n = name.trim();
  if (n.length < 3 || n.length > 20) return { ok: false, reason: 'Usernames are 3 to 20 characters.' };
  if (!/^[A-Za-z0-9_]+$/.test(n)) return { ok: false, reason: 'Use only letters, numbers and underscores.' };
  if (!/[A-Za-z]/.test(n)) return { ok: false, reason: 'Use at least one letter.' };
  const key = n.toLowerCase();
  if (RESERVED.has(key) || RESERVED.has(key.replace(/_/g, ''))) return { ok: false, reason: "That name can't be used." };
  const flat = norm(n).replace(/_/g, ''), tight = squeeze(flat);
  if (BLOCK_ANY.some(w => flat.includes(w) || tight.includes(w))) return { ok: false, reason: "That name isn't allowed." };
  const parts = norm(n.replace(/([a-z])([A-Z])/g, '$1_$2')).split(/[^a-z]+/).filter(Boolean);
  if (parts.some(p => BLOCK_WORD.includes(p) || BLOCK_WORD.includes(squeeze(p)))) return { ok: false, reason: "That name isn't allowed." };
  return { ok: true, key };
}

// ---------- Firebase ID tokens ----------
let keys = null, keysUntil = 0;
async function googleKeys() {
  if (keys && Date.now() < keysUntil) return keys;
  const r = await fetch(JWKS); const j = await r.json();
  const age = Number((r.headers.get('Cache-Control') || '').match(/max-age=(\d+)/)?.[1] || 3600);
  keys = new Map(j.keys.map(k => [k.kid, k])); keysUntil = Date.now() + age * 1000; return keys;
}
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
// returns the token's claims when it is a real, current Firebase sign-in for this project, else null
export async function verifyToken(token, getKeys = googleKeys, now = Math.floor(Date.now() / 1000)) {
  try {
    const [h, p, sig] = String(token || '').split('.'); if (!sig) return null;
    const head = JSON.parse(new TextDecoder().decode(b64(h))), claims = JSON.parse(new TextDecoder().decode(b64(p)));
    if (head.alg !== 'RS256' || !head.kid) return null;
    const jwk = (await getKeys()).get(head.kid); if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(sig), new TextEncoder().encode(h + '.' + p));
    if (!good) return null;
    if (claims.aud !== PROJECT || claims.iss !== 'https://securetoken.google.com/' + PROJECT) return null;
    if (!claims.sub || typeof claims.sub !== 'string' || claims.sub.length > 128) return null;
    if (!(claims.exp > now) || claims.iat > now + 300 || (claims.auth_time && claims.auth_time > now + 300)) return null;
    return claims;
  } catch { return null; }
}

// ---------- the Worker ----------
const hits = new Map();
const cors = o => ({ 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });
const json = (body, status, o) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(o) } });
const iso = () => new Date().toISOString();
const TERMS_RE = /^\d{4}-\d{2}-\d{2}$/;   // the date on learnretro.com/terms the player agreed to (Zack, 2026-12-03)
const view = r => r && { username: r.username, created: r.created, renamed: r.renamed, terms: r.terms || null, termsAt: r.terms_at || null, ratingCpu: r.rating_cpu, ratingOnline: r.rating_online };

export default {
  async fetch(request, env) {
    const o = request.headers.get('Origin') || '', url = new URL(request.url), path = url.pathname, m = request.method;
    if (m === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    const ip = request.headers.get('CF-Connecting-IP') || '', now = Date.now();
    const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW); recent.push(now); hits.set(ip, recent);
    if (recent.length > PER_IP) return json({ error: 'Too many requests. Try again in a few minutes.' }, 429, o);

    if (path === '/username' && m === 'GET') {
      const c = checkUsername(url.searchParams.get('name') || '');
      if (!c.ok) return json(c, 200, o);
      const taken = await env.DB.prepare('SELECT 1 FROM profiles WHERE uname_key = ?').bind(c.key).first();
      return json(taken ? { ok: false, reason: 'That username is taken.' } : { ok: true }, 200, o);
    }

    const tok = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    // replays of a player's own saved duels (1.89, duel-simulator; Zack, 2026-12-03: old duels watchable as replays). A duel is the player's
    // when it carries this browser's random id (pid, sent in the body, never the address) or, signed in, the account's uid. Signed in, this
    // browser's duels are linked to the account first, so they follow the player to every device. Never the admin list of everyone's duels.
    // POST /duels/mine { pid } -> { duels: [{ id, created, format, level, result, turns, you, cpu }] } (newest 400)
    // POST /duels/one { id, pid } -> { data } (the saved duel: setup and every move), only if it is this player's
    if ((path === '/duels/mine' || path === '/duels/one') && m === 'POST') {
      let b = {}; try { b = await request.json(); } catch {}
      const pid = typeof b.pid === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(b.pid) ? b.pid : null;
      const who = tok ? await verifyToken(tok) : null, u = who ? who.sub : null;
      if (!pid && !u) return json({ error: 'Nothing to look up.' }, 400, o);
      if (pid && u && (await env.DB.prepare('SELECT 1 FROM profiles WHERE uid = ?').bind(u).first())) await env.DB.prepare('UPDATE duels SET uid = ? WHERE pid = ? AND uid IS NULL').bind(u, pid).run();
      const mine = (pid ? 'pid = ?' : '') + (pid && u ? ' OR ' : '') + (u ? 'uid = ?' : ''), args = [...(pid ? [pid] : []), ...(u ? [u] : [])];
      if (path === '/duels/mine') {
        const rows = await env.DB.prepare(`SELECT id, created, format, level, result, turns, you_deck AS you, cpu_deck AS cpu FROM duels WHERE (${mine}) ORDER BY id DESC LIMIT 400`).bind(...args).all();
        return json({ duels: rows.results || [] }, 200, o);
      }
      const id = Math.floor(+b.id) || 0, row = await env.DB.prepare(`SELECT data FROM duels WHERE id = ? AND (${mine})`).bind(id, ...args).first();
      return row ? new Response(`{"data":${row.data}}`, { status: 200, headers: { 'Content-Type': 'application/json', ...cors(o) } }) : json({ error: 'Not found' }, 404, o);
    }

    const me = await verifyToken(tok);
    if (!me) return json({ error: 'Please sign in again.' }, 401, o);
    const uid = me.sub, provider = me.firebase?.sign_in_provider || '';
    const prof = () => env.DB.prepare('SELECT * FROM profiles WHERE uid = ?').bind(uid).first();
    const body = async () => { try { return await request.json(); } catch { return {}; } };

    if (path === '/me' && m === 'GET') {
      const p = await prof(); if (!p) return json({ needsProfile: true }, 404, o);
      await env.DB.prepare('UPDATE profiles SET last_seen = ? WHERE uid = ?').bind(iso(), uid).run();
      return json({ profile: view(p) }, 200, o);
    }
    if (path === '/me' && m === 'POST') {
      if (provider === 'password' && !me.email_verified) return json({ error: 'Verify your email first: check your inbox for the link.' }, 403, o);
      const b = await body(); if (b.age13 !== true) return json({ error: 'You need to be 13 or older to make an account.' }, 400, o);
      if (typeof b.terms !== 'string' || !TERMS_RE.test(b.terms)) return json({ error: 'Agree to the Terms of Service to make an account.' }, 400, o);
      const c = checkUsername(b.username); if (!c.ok) return json({ error: c.reason }, 400, o);
      if (await prof()) return json({ error: 'This account already has a profile.' }, 409, o);
      try {
        await env.DB.prepare('INSERT INTO profiles (uid, username, uname_key, created, last_seen, terms, terms_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(uid, b.username.trim(), c.key, iso(), iso(), b.terms, iso()).run();
      } catch { return json({ error: 'That username is taken.' }, 409, o); }   // the UNIQUE index settles a race between two sign-ups
      return json({ profile: view(await prof()) }, 201, o);
    }
    if (path === '/me/terms' && m === 'POST') {
      const p = await prof(); if (!p) return json({ needsProfile: true }, 404, o);
      const b = await body(); if (typeof b.terms !== 'string' || !TERMS_RE.test(b.terms)) return json({ error: 'bad request' }, 400, o);
      await env.DB.prepare('UPDATE profiles SET terms = ?, terms_at = ? WHERE uid = ?').bind(b.terms, iso(), uid).run();
      return json({ profile: view(await prof()) }, 200, o);
    }
    if (path === '/me/username' && m === 'POST') {
      const p = await prof(); if (!p) return json({ needsProfile: true }, 404, o);
      const last = Date.parse(p.renamed || p.created);
      if (p.renamed && Date.now() - last < RENAME_DAYS * 864e5) return json({ error: 'You can change your username once every 30 days.' }, 429, o);
      const b = await body(); const c = checkUsername(b.username); if (!c.ok) return json({ error: c.reason }, 400, o);
      try { await env.DB.prepare('UPDATE profiles SET username = ?, uname_key = ?, renamed = ? WHERE uid = ?').bind(b.username.trim(), c.key, iso(), uid).run(); }
      catch { return json({ error: 'That username is taken.' }, 409, o); }
      return json({ profile: view(await prof()) }, 200, o);
    }
    if (path === '/save' && m === 'GET') {
      if (!(await prof())) return json({ needsProfile: true }, 404, o);
      const s = await env.DB.prepare('SELECT data, rev, updated FROM saves WHERE uid = ?').bind(uid).first();
      return json(s ? { data: JSON.parse(s.data), rev: s.rev, updated: s.updated } : { data: null, rev: 0 }, 200, o);
    }
    if (path === '/save' && m === 'PUT') {
      if (!(await prof())) return json({ needsProfile: true }, 404, o);
      const raw = await request.text(); if (raw.length > SAVE_MAX + 200) return json({ error: 'Save is too big.' }, 413, o);
      let b; try { b = JSON.parse(raw); } catch { return json({ error: 'Bad save.' }, 400, o); }
      if (!b || typeof b.data !== 'object' || b.data === null || !Number.isInteger(b.rev)) return json({ error: 'Bad save.' }, 400, o);
      const data = JSON.stringify(b.data); if (data.length > SAVE_MAX) return json({ error: 'Save is too big.' }, 413, o);
      const cur = await env.DB.prepare('SELECT rev FROM saves WHERE uid = ?').bind(uid).first();
      if ((cur ? cur.rev : 0) !== b.rev) return json({ error: 'A newer save is on your account.', rev: cur ? cur.rev : 0 }, 409, o);
      const rev = b.rev + 1, at = iso();
      if (cur) {
        const r = await env.DB.prepare('UPDATE saves SET data = ?, rev = ?, updated = ? WHERE uid = ? AND rev = ?').bind(data, rev, at, uid, b.rev).run();
        if (!r.meta || r.meta.changes !== 1) return json({ error: 'A newer save is on your account.' }, 409, o);
      } else await env.DB.prepare('INSERT INTO saves (uid, data, rev, updated) VALUES (?, ?, ?, ?)').bind(uid, data, rev, at).run();
      return json({ rev, updated: at }, 200, o);
    }
    if (path === '/me/link-duels' && m === 'POST') {
      if (!(await prof())) return json({ needsProfile: true }, 404, o);
      const b = await body(); const pid = typeof b.pid === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(b.pid) ? b.pid : null;
      if (!pid) return json({ linked: 0 }, 200, o);
      const r = await env.DB.prepare('UPDATE duels SET uid = ? WHERE pid = ? AND uid IS NULL').bind(uid, pid).run();
      return json({ linked: r.meta ? r.meta.changes : 0 }, 200, o);
    }
    if (path === '/me' && m === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM saves WHERE uid = ?').bind(uid),
        env.DB.prepare('DELETE FROM friends WHERE uid = ? OR friend_uid = ?').bind(uid, uid),
        env.DB.prepare('DELETE FROM blocks WHERE uid = ? OR blocked_uid = ?').bind(uid, uid),
        env.DB.prepare('UPDATE duels SET uid = NULL WHERE uid = ?').bind(uid),
        env.DB.prepare('DELETE FROM profiles WHERE uid = ?').bind(uid)]);
      return json({ deleted: true }, 200, o);
    }
    return json({ error: 'Not found' }, 404, o);
  },
};
