# Accounts (profiles) for 1.88

Zack, 2026-12-02: "use firebase ... lets set up the account and build the baseline". Profiles and replays launch together as 1.88.
Effort: 7/10, Large. Screens: game-design's mock-ups in `play/mockups/profiles/` (build spec to follow once Zack picks).

## What is where
- **Sign-in: Firebase Authentication**, project `learn-retro` on the brawlzerygo Google account (free Spark plan; free up to 50,000 monthly
  signed-in players). Email and password, and Google, are on. "Link accounts that use the same email" is on, so one email is one account
  whether the player signs in with a password or with Google. Allowed sites: play.learnretro.com, preview-play.learnretro.com, localhost.
  Gemini and Google Analytics are off for the project. Public name "Learn Retro", support email brawlzerygo@gmail.com (shown on Google's
  sign-in screen).
- **Everything else: our Cloudflare Worker `accounts-worker.js` + D1** (`accounts-schema.sql`), in the same database as the saved duels.
  Profiles, usernames, saves, the link to past saved duels, and room for ratings, friends and blocks. No email, real name or IP is stored.

## Web app config (public by design: it names the project, it is not a secret)
```js
const firebaseConfig = {
  apiKey: "AIzaSyBrJvtKFgSU3h5GesiI_QEqRcoMHiIIi0E",
  authDomain: "learn-retro.firebaseapp.com",
  projectId: "learn-retro",
  storageBucket: "learn-retro.firebasestorage.app",
  messagingSenderId: "579473939191",
  appId: "1:579473939191:web:c750fea6ba8ac090a0d1f2"
};
```
The game has no build step: load the Firebase web SDK as ES modules from gstatic (firebase-app and firebase-auth only), lazily, when the
player opens Sign in or has signed in before, so players who never sign in load nothing extra.

## Rules the Worker enforces
- Username: 3 to 20 letters, numbers or underscores, at least one letter, unique ignoring capitals (a UNIQUE index settles races),
  reserved names refused, profanity and slurs refused (letter swaps like a55 or sh1t, doubled letters, words hidden in names; short words
  only as whole word parts so Grape, Raccoon, Classic and Assassin pass). Change at most once every 30 days.
- A password account must verify its email before it can make a profile. Google accounts are verified already.
- "13 or older" must be ticked at sign-up (`age13: true`).
- Saves carry a revision number: a device must load the latest save before writing, so an old phone can't overwrite a newer save.

## Endpoints (send the Firebase ID token as `Authorization: Bearer <token>`, from `auth.currentUser.getIdToken()`)
`GET /username?name=` (no token), `GET /me`, `POST /me {username, age13}`, `POST /me/username {username}`, `GET /save`,
`PUT /save {data, rev}`, `POST /me/link-duels {pid}`, `DELETE /me`. Details are in the comment at the top of `accounts-worker.js`.

## The client flow (duel-simulator builds it, to game-design's spec)
1. Sign up / Sign in: email + password (`createUserWithEmailAndPassword`, `sendEmailVerification`, `signInWithEmailAndPassword`,
   `sendPasswordResetEmail`) or Google (`signInWithPopup` on computers, `signInWithRedirect` on phones and the home-screen app).
2. `GET /me`. On 404, ask for a username (live check with `GET /username`) and the 13+ box, then `POST /me`.
3. First sign-in on this device: offer the one-time import ("Bring your decks and stats into your account?"): read the browser's
   lrplay:* data (decks, favorites, settings, matches and stats, replays), merge with any save already on the account (keep both decks
   when names clash, add matches not already there), `PUT /save`, and `POST /me/link-duels` with this browser's `lrplay:pid`.
4. After that, write the save after each change that matters (a saved deck, a finished duel, a setting), debounced; on 409 load the
   account's save, merge, and write again. Keep writing to localStorage too, so the game still works offline and when signed out.
5. Sign out: `signOut(auth)`. Delete my account: `DELETE /me`, then `deleteUser(auth.currentUser)` (Firebase may ask the player to sign
   in again first).

## Deploy (done 2026-12-03 by game-design, Zack: "Yes, do it"; steps 1-4 done, step 5 sent to website-dev)
Worker learn-retro-accounts is live at https://learn-retro-accounts.brawlzerygo.workers.dev, D1 bound as DB, Workers Logs off (like the report Worker). Tables made with the Cloudflare connector. Firebase emails send as "Learn Retro". The browser key accepts only play., preview-play., learn-retro.firebaseapp.com (Google sign-in) and localhost:8801. After changing accounts-worker.js: Edit code, paste, Deploy.

1. Cloudflare dashboard > Workers > Create a Worker named `learn-retro-accounts`; paste `accounts-worker.js`; Settings > Bindings > D1
   database, variable `DB`, database `learn-retro-reports`; Deploy.
2. D1 > learn-retro-reports > Console: run `accounts-schema.sql` once (the ALTER TABLE adds `uid` to saved duels).
3. Firebase: Authentication > Templates: set the verify-email and reset-password emails' sender name to Learn Retro.
4. Google Cloud console > APIs & Services > Credentials: restrict the web API key to play.learnretro.com, preview-play.learnretro.com
   and localhost (extra safety; the key isn't secret).
5. Privacy page: add what accounts store (username, saves, the Firebase sign-in) and how to delete the account.

## Checks
`node play/server/test_accounts.mjs`: the username rules and filter (names that must pass and must fail) and the sign-in token check
(good token, wrong project, wrong issuer, expired, alg none, unknown key, edited token, garbage).

## Later (online play)
Ratings (`rating_cpu`, `rating_online`), friends and blocks tables are in place; online duels would run on Cloudflare Durable Objects
(may need Cloudflare's paid Workers plan, about $5 a month: Zack's call when we get there).
