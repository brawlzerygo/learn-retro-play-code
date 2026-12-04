// Local test server for the accounts Worker (node play/server/dev-accounts.mjs [port], default 8802). Runs accounts-worker.js unchanged
// against an in-memory SQLite database shaped like D1, and signs its own test sign-in tokens, so the profile screens can be built and
// tested on localhost without Firebase or the live database. The game uses it with ?acctest (js/account.js).
//   GET /dev/token?uid=&email=&verified=1&provider=password|google.com   a signed test token for that player
// Testing only: never deployed, never used by the preview or the live game.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), PORT = +(process.argv[2] || 8802);

// test signing key; the Worker fetches Google's key list, so answer that address with ours
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pub = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'dev1', alg: 'RS256', use: 'sig' };
const realFetch = globalThis.fetch;
globalThis.fetch = (u, ...a) => String(u).includes('securetoken@system.gserviceaccount.com') ? Promise.resolve(new Response(JSON.stringify({ keys: [pub] }), { headers: { 'Cache-Control': 'max-age=3600' } })) : realFetch(u, ...a);
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function token(uid, email, verified, provider) {
  const now = Math.floor(Date.now() / 1000);
  const data = enc({ alg: 'RS256', kid: 'dev1', typ: 'JWT' }) + '.' + enc({ aud: 'learn-retro', iss: 'https://securetoken.google.com/learn-retro', sub: uid, email,
    email_verified: verified, iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: provider } });
  return data + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(data))).toString('base64url');
}

// D1 shim
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE duels (id INTEGER PRIMARY KEY, pid TEXT, created TEXT, format TEXT, level TEXT, result TEXT, turns INTEGER, you_deck TEXT, cpu_deck TEXT, data TEXT)');
for (const st of fs.readFileSync(path.join(HERE, 'accounts-schema.sql'), 'utf8').replace(/--.*$/gm, '').split(';').map(s => s.trim()).filter(Boolean)) db.exec(st);
const stmt = (sql, args = []) => ({
  bind: (...b) => stmt(sql, b),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes } }; },
});
const env = { DB: { prepare: sql => stmt(sql), batch: async list => Promise.all(list.map(s => s.run())) } };
const worker = (await import('./accounts-worker.js')).default;

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), o = req.headers.origin || '';
  if (url.pathname === '/dev/token') {
    const q = url.searchParams, t = await token(q.get('uid') || 'dev-uid', q.get('email') || 'dev@example.com', q.get('verified') !== '0', q.get('provider') || 'password');
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': o || '*' }); return res.end(JSON.stringify({ token: t }));
  }
  const chunks = []; for await (const c of req) chunks.push(c);
  // test only: put a saved duel in the stand-in database, as the report Worker would have (old-duel replay tests)
  if (url.pathname === '/dev/seed-duel' && req.method === 'POST') {
    const b = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    const r = db.prepare('INSERT INTO duels (pid, uid, created, format, level, result, turns, you_deck, cpu_deck, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(b.pid || null, b.uid || null, b.created, b.format, b.level, b.result, b.turns, b.you, b.cpu, JSON.stringify(b.data));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': o || '*' }); return res.end(JSON.stringify({ id: Number(r.lastInsertRowid) }));
  }
  const r = await worker.fetch(new Request('http://localhost' + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(PORT, () => console.log('accounts test server on http://localhost:' + PORT));
