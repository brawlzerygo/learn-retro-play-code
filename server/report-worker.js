// Learn Retro Play: bug reports and saved duels (Cloudflare Worker + D1, Zack 2026-11-29).
// POST /report: a player's bug report: the duel (version, format, decks, seed and every move), their note and the card they picked.
//   Or a general report from the home screen's Report a problem (Zack, 2026-11-30): kind 'general', their note, the game version
//   and the device type only (format saved as 'general'; no duel, no name, no IP).
//   Or a feature idea from the home screen's Suggest a feature (Zack, 2026-11-30, option A): kind 'idea', their note, a category
//   (saved in the card column), the game version and the device type (format saved as 'idea'; the reply id starts with I-).
// POST /duel: every finished duel, sent automatically unless the player turns off "Share my duels" in Settings (Zack, 2026-11-29:
//   "yes build it with the random id"): the same duel data, the level, the result and a random player id the browser made up
//   (no name, account or IP is stored).
// GET /duels (optional since, format, limit up to 500, before=<id> to page back), GET /duel/<id>: read-only, for tools/duels.mjs; need the admin key (Worker secret ADMIN_KEY, the same value as
//   LR_DUELS_KEY in learn-edison/.env).
// GET /votes, POST /vote: roadmap upvotes (see VOTE_ITEMS).
// POST /share, GET /share/<id>: replay share links, permanent (1.89; Zack, 2026-12-03: "make the links permanent"; table `shares` in schema.sql).
// GET /where: the visitor's country as {"country": "US"} (Cloudflare's two-letter code, "XX" if unknown), so learnretro.com's
//   consent.js shows the cookie banner only where the law asks for it (Zack, 2026-11-30, via analytics). No key; nothing is stored
//   or logged (no D1 write, no IP kept).
const ORIGINS = ['https://play.learnretro.com', 'https://learnretro.com', 'https://www.learnretro.com', 'https://brawlzerygo.github.io', 'http://localhost:8801'];
const WINDOW = 10 * 60 * 1000;
const SHARE_ORIGINS = ['https://play.learnretro.com', 'https://preview-play.learnretro.com', 'http://localhost:8801', 'http://localhost:8833'];   // replay share links (1.89)
const LIMITS = { report: { bytes: 120000, perIp: 6, daily: 300 }, duel: { bytes: 250000, perIp: 40, daily: 20000 } };
const WHERE_ORIGINS = ['https://learnretro.com', 'https://www.learnretro.com', 'https://play.learnretro.com', 'https://preview.learnretro.com', 'http://preview.learnretro.com', 'https://brawlzerygo.github.io'];
// roadmap votes (Zack, 2026-11-30): learnretro.com/roadmap, upvote only, one vote per item per browser (a random id the browser makes;
// no name, account or IP stored). Item ids and starting counts come from play/tools/build_roadmap.mjs (VOTE_IDS, SEED): keep them in step.
// feature requests that reached 3 asks join the roadmap with an fr- id (2026-12-01); any such id takes votes, no redeploy needed
const voteOk = id => typeof id === 'string' && (VOTE_ITEMS.has(id) || /^fr-[a-z0-9-]{2,40}$/.test(id));
const VOTE_ITEMS = new Set(['fmt-perfect-circle', 'fmt-hat', 'fmt-tengu-plant', 'fmt-wind-up', 'online-rooms', 'online-matchmaking', 'practice', 'accounts', 'boosters', 'summon-effects', 'save-export']);
const SEED = { 'fmt-perfect-circle': 5, 'fmt-hat': 4, 'fmt-tengu-plant': 1, 'online-rooms': 5, 'practice': 1, 'summon-effects': 1 };
const VOTE_ORIGINS = [...WHERE_ORIGINS, 'http://localhost:8801'];
const hits = new Map(); // in memory only, never stored
const cors = o => ({ 'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0], 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', Vary: 'Origin' });
const json = (body, status, o) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(o) } });
const s = (x, n) => String(x == null ? '' : x).slice(0, n);
function validDuel(r) {
  return r && ['edison', 'goat'].includes(r.format) && Array.isArray(r.history) && r.history.length <= 3000 && Array.isArray(r.decks) && r.decks.length === 2;
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '', url = new URL(request.url), path = url.pathname;
    // the visitor's country, for the cookie banner (nothing stored)
    if (path === '/where' && (request.method === 'GET' || request.method === 'OPTIONS')) {
      const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
      if (WHERE_ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
      const c = request.cf && /^[A-Z]{2}$/.test(request.cf.country || '') ? request.cf.country : 'XX';
      return new Response(JSON.stringify({ country: c }), { status: 200, headers: h });
    }

    // roadmap votes: GET /votes?voter=<id> -> { counts, mine }, POST /vote { item, voter, on } -> the same
    if (path === '/votes' || path === '/vote') {
      const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
      if (VOTE_ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
      const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: h });
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS votes (item TEXT NOT NULL, voter TEXT NOT NULL, created TEXT, PRIMARY KEY (item, voter))').run();
      let voter = url.searchParams.get('voter') || '';
      if (path === '/vote') {
        if (request.method !== 'POST') return out({ error: 'not found' }, 404);
        const ip = request.headers.get('CF-Connecting-IP') || '', now = Date.now(), key = 'vote' + ip;
        const recent = (hits.get(key) || []).filter(t => now - t < WINDOW); if (recent.length >= 80) return out({ error: 'too many, try again later' }, 429);
        let r; try { r = JSON.parse((await request.text()).slice(0, 500)); } catch { return out({ error: 'bad request' }, 400); }
        voter = s(r && r.voter, 64);
        if (!voteOk(r && r.item) || !/^[a-z0-9-]{8,64}$/i.test(voter)) return out({ error: 'bad request' }, 400);
        if (r.on) await env.DB.prepare('INSERT OR IGNORE INTO votes (item, voter, created) VALUES (?, ?, ?)').bind(r.item, voter, new Date().toISOString()).run();
        else await env.DB.prepare('DELETE FROM votes WHERE item = ? AND voter = ?').bind(r.item, voter).run();
        recent.push(now); hits.set(key, recent);
      } else if (request.method !== 'GET') return out({ error: 'not found' }, 404);
      const counts = { ...SEED }, rows = await env.DB.prepare('SELECT item, COUNT(*) AS n FROM votes GROUP BY item').all();
      for (const x of rows.results) if (voteOk(x.item)) counts[x.item] = (counts[x.item] || 0) + x.n;
      let mine = [];
      if (/^[a-z0-9-]{8,64}$/i.test(voter)) mine = (await env.DB.prepare('SELECT item FROM votes WHERE voter = ?').bind(voter).all()).results.map(x => x.item);
      return out({ counts, mine });
    }

    // /share answers its own preflight below (it allows the preview and localhost too); this one only allows the live game
    if (request.method === 'OPTIONS' && path !== '/share' && !path.startsWith('/share/')) return new Response(null, { status: 204, headers: cors(origin) });

    // replay share links (1.89, duel-simulator; Zack, 2026-12-02: "yes with share links"): POST /share { meta, data } -> { id }, a random
    // 10-letter id; GET /share/<id> -> { meta, data }, kept for good (Zack, 2026-12-03). Anyone with the link can read it.
    if (path === '/share' || path.startsWith('/share/')) {
      const so = SHARE_ORIGINS.includes(origin) ? origin : SHARE_ORIGINS[0];
      const sh = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'Access-Control-Allow-Origin': so, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
      const out = (b, st) => new Response(JSON.stringify(b), { status: st, headers: sh });
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: sh });
      if (request.method === 'GET' && path.startsWith('/share/')) {
        const id = path.slice(7); if (!/^[A-Za-z0-9]{10}$/.test(id)) return out({ error: 'not found' }, 404);
        const row = await env.DB.prepare('SELECT created, data FROM shares WHERE id = ?').bind(id).first(); if (!row) return out({ error: 'not found' }, 404);
        return new Response(row.data, { status: 200, headers: sh });
      }
      if (request.method !== 'POST' || path !== '/share') return out({ error: 'not found' }, 404);
      if (!SHARE_ORIGINS.includes(origin)) return out({ error: 'not allowed' }, 403);
      const ip = request.headers.get('CF-Connecting-IP') || '', now = Date.now(), key = 'share' + ip, recent = (hits.get(key) || []).filter(t => now - t < WINDOW);
      if (recent.length >= 20) return out({ error: 'too many, try again later' }, 429);
      const raw = await request.text(); if (raw.length > 250000) return out({ error: 'too big' }, 413);
      let r; try { r = JSON.parse(raw); } catch { return out({ error: 'bad request' }, 400); }
      if (!r || !validDuel(r.data)) return out({ error: 'bad request' }, 400);
      const today = new Date().toISOString().slice(0, 10);
      if ((await env.DB.prepare('SELECT COUNT(*) AS n FROM shares WHERE created >= ?').bind(today).first('n')) >= 5000) return out({ error: 'too many today' }, 429);
      const m = r.meta || {}, meta = { you: s(m.you, 60), cpu: s(m.cpu, 60), fmt: s(m.fmt, 10), level: s(m.level, 20), result: s(m.result, 10), at: Number(m.at) || 0 };
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(10)), id = [...b].map(x => abc[x % abc.length]).join('');
      await env.DB.prepare('INSERT INTO shares (id, created, data) VALUES (?, ?, ?)').bind(id, new Date().toISOString(), JSON.stringify({ meta, data: r.data })).run();
      recent.push(now); hits.set(key, recent); return out({ id }, 200);
    }

    // reading saved duels (admin only)
    if (request.method === 'GET' && (path === '/duels' || path.startsWith('/duel/'))) {
      if (!env.ADMIN_KEY || request.headers.get('Authorization') !== 'Bearer ' + env.ADMIN_KEY) return json({ error: 'not allowed' }, 403, origin);
      if (path === '/duels') {
        const since = s(url.searchParams.get('since'), 30) || '0', fmt = url.searchParams.get('format'), lim = Math.min(+url.searchParams.get('limit') || 100, 500);
        // before=<id>: only rows with a lower id, so a reader can page back through every duel (analytics, 2026-11-30)
        const before = Math.floor(+url.searchParams.get('before')) || 0;
        const q = 'SELECT id, created, v, format, level, result, why, turns, pid, you_deck, cpu_deck, device FROM duels WHERE created > ?' + (fmt ? ' AND format = ?' : '') + (before > 0 ? ' AND id < ?' : '') + ' ORDER BY id DESC LIMIT ?';
        const args = [since, ...(fmt ? [fmt] : []), ...(before > 0 ? [before] : []), lim];
        const rows = await env.DB.prepare(q).bind(...args).all();
        return json({ duels: rows.results }, 200, origin);
      }
      const row = await env.DB.prepare('SELECT * FROM duels WHERE id = ?').bind(+path.slice(6) || 0).first();
      return row ? json(row, 200, origin) : json({ error: 'not found' }, 404, origin);
    }

    const kind = path === '/report' ? 'report' : path === '/duel' ? 'duel' : null;
    if (request.method !== 'POST' || !kind) return json({ error: 'not found' }, 404, origin);
    if (!ORIGINS.includes(origin)) return json({ error: 'not allowed' }, 403, origin);
    const L = LIMITS[kind], ip = request.headers.get('CF-Connecting-IP') || '', now = Date.now(), key = kind + ip;
    const recent = (hits.get(key) || []).filter(t => now - t < WINDOW);
    if (recent.length >= L.perIp) return json({ error: 'too many, try again later' }, 429, origin);
    const raw = await request.text();
    if (raw.length > L.bytes) return json({ error: 'too big' }, 413, origin);
    let r; try { r = JSON.parse(raw); } catch { return json({ error: 'bad request' }, 400, origin); }
    const idea = kind === 'report' && r && r.kind === 'idea' && s(r.text, 600).trim().length > 0;
    const general = idea || (kind === 'report' && r && r.kind === 'general' && s(r.text, 600).trim().length > 0);
    if (!general && !validDuel(r)) return json({ error: 'bad request' }, 400, origin);
    const today = new Date().toISOString().slice(0, 10), table = kind === 'report' ? 'reports' : 'duels';
    const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE created >= ?`).bind(today).first('n');
    if (n >= L.daily) return json({ error: 'too many today' }, 429, origin);
    const created = new Date().toISOString(), v = Number(r.v) || 0;
    let res;
    if (kind === 'report') {
      const text = s(r.text, 600), card = s(r.card, 80); delete r.text; delete r.card;
      const data = general ? JSON.stringify({ kind: idea ? 'idea' : 'general', v, device: s(r.device, 10), screen: s(r.screen, 20) }) : JSON.stringify(r);
      res = await env.DB.prepare('INSERT INTO reports (created, v, format, card, text, data) VALUES (?, ?, ?, ?, ?, ?)').bind(created, v, idea ? 'idea' : general ? 'general' : r.format, card, text, data).run();
    } else {
      const pid = /^[a-z0-9-]{8,40}$/i.test(r.pid || '') ? r.pid : '';
      res = await env.DB.prepare('INSERT INTO duels (created, v, format, level, result, why, turns, pid, you_deck, cpu_deck, device, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(created, v, r.format, s(r.level, 20), s(r.result, 10), s(r.why, 120), Number(r.turn) || 0, pid, s(r.decks[0] && r.decks[0].name, 60), s(r.decks[1] && r.decks[1].name, 60), s(r.device, 10), JSON.stringify(r)).run();
    }
    recent.push(now); hits.set(key, recent);
    return json({ id: (idea ? 'I-' : kind === 'report' ? 'R-' : 'D-') + (1000 + res.meta.last_row_id) }, 200, origin);
  },
};
