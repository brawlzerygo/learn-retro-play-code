-- Learn Retro Play accounts (profiles), 1.88 (Zack, 2026-12-02: "use firebase ... lets set up the account and build the baseline").
-- Same D1 database as the reports and saved duels (learn-retro-reports), so a player's past duels can be linked to their account.
-- Sign-in itself lives in Firebase Authentication (project learn-retro); these tables hold everything else, keyed by the Firebase uid.
-- We never store the email or a real name here: Firebase holds the email, and the public name is the username.

-- one row per player. uid never changes; the username can (once every 30 days). uname_key is the username lowercased, so
-- "Zack" and "zack" can't both exist.
CREATE TABLE IF NOT EXISTS profiles (
  uid TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  uname_key TEXT NOT NULL UNIQUE,
  created TEXT NOT NULL,
  renamed TEXT,
  last_seen TEXT,
  rating_cpu INTEGER,      -- later: a rating earned against the computer (idea on the Idea Board)
  rating_online INTEGER,   -- later: a separate rating for online play
  flags TEXT DEFAULT '',   -- later: 'muted', 'banned' and the like for online play
  terms TEXT,              -- the date of the Terms of Service they agreed to (learnretro.com/terms)
  terms_at TEXT            -- when they agreed
);
-- added 2026-12-03 to the live table with: ALTER TABLE profiles ADD COLUMN terms TEXT; ALTER TABLE profiles ADD COLUMN terms_at TEXT;

-- the player's saved game data (decks, favorites, settings, duel history and stats, replays), one JSON document per player.
-- rev goes up by one on every write, so two devices can't overwrite each other's newer save by accident.
CREATE TABLE IF NOT EXISTS saves (
  uid TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 0,
  updated TEXT NOT NULL
);

-- ready for online play (not used by the 1.88 screens)
CREATE TABLE IF NOT EXISTS friends (uid TEXT NOT NULL, friend_uid TEXT NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY (uid, friend_uid));
CREATE TABLE IF NOT EXISTS blocks (uid TEXT NOT NULL, blocked_uid TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY (uid, blocked_uid));

-- link saved duels to an account: the duels table (schema.sql) gets a uid column. Run once; D1 says "duplicate column" if it's there.
ALTER TABLE duels ADD COLUMN uid TEXT;
CREATE INDEX IF NOT EXISTS duels_uid ON duels (uid);
