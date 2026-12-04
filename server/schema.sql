CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT NOT NULL, v INTEGER, format TEXT, card TEXT, text TEXT, data TEXT NOT NULL, status TEXT DEFAULT 'new');
CREATE INDEX IF NOT EXISTS reports_created ON reports (created);
-- saved duels (2026-11-29): every finished duel unless the player turns off "Share my duels"; pid is a random id the browser made up
CREATE TABLE IF NOT EXISTS duels (id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT NOT NULL, v INTEGER, format TEXT, level TEXT, result TEXT, why TEXT, turns INTEGER, pid TEXT, you_deck TEXT, cpu_deck TEXT, device TEXT, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS duels_created ON duels (created);
CREATE INDEX IF NOT EXISTS duels_pid ON duels (pid);
-- replay share links (1.89): one row per shared replay, read by anyone with the 10-letter id for 30 days, then deleted
CREATE TABLE IF NOT EXISTS shares (id TEXT PRIMARY KEY, created TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS shares_created ON shares (created);
