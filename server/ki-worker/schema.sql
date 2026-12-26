-- WerkSuite-Datenbank (Cloudflare D1): Spiele-Galerie und Familien-Abo.
-- Anlegen oder ergänzen: npx wrangler d1 execute werksuite --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS spiele (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, beschr TEXT NOT NULL DEFAULT '', autor TEXT NOT NULL DEFAULT '', kat TEXT NOT NULL DEFAULT 'andere',
  kopie INTEGER NOT NULL DEFAULT 0, tok TEXT NOT NULL, t INTEGER NOT NULL, v INTEGER NOT NULL DEFAULT 1,
  gespielt INTEGER NOT NULL DEFAULT 0, summe INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bewertungen (
  spiel TEXT NOT NULL, geraet TEXT NOT NULL, wert INTEGER NOT NULL, PRIMARY KEY (spiel, geraet)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS familien (
  fid TEXT PRIMARY KEY, abo TEXT NOT NULL, code TEXT NOT NULL UNIQUE, codeBis INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS mitglieder (
  id TEXT PRIMARY KEY, fid TEXT NOT NULL, name TEXT NOT NULL, tok TEXT NOT NULL, t INTEGER NOT NULL, weg INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS mitglieder_fid ON mitglieder (fid);
