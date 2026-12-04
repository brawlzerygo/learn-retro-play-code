// Checks for the accounts Worker (node play/server/test_accounts.mjs): the username rules and filter, and the Firebase token check
// with a key made here (no network). Exits 1 on any failure.
import { checkUsername, verifyToken } from './accounts-worker.js';
let fails = 0; const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL', msg); } };

// usernames that must pass
for (const n of ['Zack_99', 'BlackwingFan', 'grape_juice', 'Raccoon', 'Cucumber', 'Torpedo', 'Analysis', 'Peacock', 'Classic_Duelist',
  'Title_Holder', 'Spicy', 'Cocoon', 'Scrape', 'Basement', 'Document', 'Assassin', 'Hitmonlee', 'GoatControl', 'edison2010'])
  ok(checkUsername(n).ok, 'should pass: ' + n);
// usernames that must fail
const bad = { ab: 'too short', ['a'.repeat(21)]: 'too long', 'has space': 'characters', 'dash-name': 'characters', '12345': 'letter',
  admin: 'reserved', Learn_Retro: 'reserved', LearnRetro: 'reserved', sh1tlord: 'filter', FUUUCK: 'filter', a55_hat: 'filter', RapeLord: 'filter',
  Big_Ass: 'filter', n1gg4: 'filter', xX_b1tch_Xx: 'filter', cum_lord: 'filter', Kill_Your_Self: 'filter' };
for (const [n, why] of Object.entries(bad)) ok(!checkUsername(n).ok, `should fail (${why}): ${n}`);
ok(checkUsername('DuelKing').key === 'duelking', 'key is lowercased'); ok(!checkUsername('ZACK').ok, 'reserved ignores capitals');

// Firebase tokens: sign with our own RSA key and hand the Worker that key
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pub = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
const getKeys = async () => new Map([['k1', pub]]);
const enc = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const sign = async (claims, head = { alg: 'RS256', kid: 'k1', typ: 'JWT' }) => {
  const data = enc(head) + '.' + enc(claims);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(data));
  return data + '.' + Buffer.from(sig).toString('base64url');
};
const now = Math.floor(Date.now() / 1000);
const good = { aud: 'learn-retro', iss: 'https://securetoken.google.com/learn-retro', sub: 'uid123', iat: now - 10, exp: now + 3000, auth_time: now - 10, email_verified: true, firebase: { sign_in_provider: 'google.com' } };
ok((await verifyToken(await sign(good), getKeys))?.sub === 'uid123', 'a good token passes');
ok(!(await verifyToken(await sign({ ...good, aud: 'other-project' }), getKeys)), 'another project is refused');
ok(!(await verifyToken(await sign({ ...good, iss: 'https://evil.example' }), getKeys)), 'a wrong issuer is refused');
ok(!(await verifyToken(await sign({ ...good, exp: now - 1 }), getKeys)), 'an expired token is refused');
ok(!(await verifyToken(await sign(good, { alg: 'none', kid: 'k1' }), getKeys)), 'alg none is refused');
ok(!(await verifyToken(await sign(good, { alg: 'RS256', kid: 'unknown' }), getKeys)), 'an unknown key is refused');
const t = await sign(good); const [h, , s] = t.split('.');
ok(!(await verifyToken(h + '.' + enc({ ...good, sub: 'someone_else' }) + '.' + s, getKeys)), 'a changed token is refused');
ok(!(await verifyToken('nonsense', getKeys)), 'garbage is refused');

console.log(fails ? `${fails} check(s) failed` : 'accounts: all checks passed'); process.exit(fails ? 1 : 0);
