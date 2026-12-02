if (process.env.DATABASE_URL) {
  module.exports = require('./postgres-db');
} else {
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const { events, teams, matches } = require('./seed-data');

const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });

const databasePath = process.env.ARENA_DB_PATH
  ? path.resolve(process.env.ARENA_DB_PATH)
  : path.join(dataDir, 'arena.db');
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  game TEXT NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  prize TEXT NOT NULL,
  format TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Aberto',
  min_players INTEGER NOT NULL DEFAULT 1,
  max_players INTEGER NOT NULL DEFAULT 7,
  description TEXT NOT NULL,
  requirements TEXT NOT NULL,
  rules TEXT NOT NULL,
  schedule TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  game TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Brasil',
  rank INTEGER NOT NULL,
  initials TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  team_a TEXT NOT NULL,
  team_b TEXT NOT NULL,
  stage TEXT NOT NULL,
  FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  team TEXT NOT NULL,
  discord TEXT NOT NULL,
  players INTEGER NOT NULL CHECK(players BETWEEN 1 AND 7),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(event_id) REFERENCES events(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

const eventColumns = new Set(db.pragma('table_info(events)').map(column => column.name));
if (!eventColumns.has('min_players')) {
  db.exec('ALTER TABLE events ADD COLUMN min_players INTEGER NOT NULL DEFAULT 1');
}
if (!eventColumns.has('max_players')) {
  db.exec('ALTER TABLE events ADD COLUMN max_players INTEGER NOT NULL DEFAULT 7');
}

if (!eventColumns.has('min_players') || !eventColumns.has('max_players')) {
  db.prepare(`
    UPDATE events SET min_players = 5, max_players = 7
    WHERE slug IN ('valorant', 'cs2', 'lol')
  `).run();
  db.prepare(`
    UPDATE events SET min_players = 1, max_players = 1
    WHERE slug = 'fortnite'
  `).run();
}

db.exec(`
CREATE INDEX IF NOT EXISTS idx_matches_event_date ON matches(event_id, date);
CREATE INDEX IF NOT EXISTS idx_registrations_event_created ON registrations(event_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_name_game_unique ON teams(lower(name), lower(game));
`);

const seed = db.transaction(() => {
  if (db.prepare('SELECT COUNT(*) AS total FROM events').get().total === 0) {
    const insertEvent = db.prepare(`
      INSERT INTO events
        (slug, game, title, date, time, prize, format, status, min_players, max_players, description, requirements, rules, schedule)
      VALUES
        (@slug, @game, @title, @date, @time, @prize, @format, @status, @min_players, @max_players, @description, @requirements, @rules, @schedule)
    `);
    for (const event of events) {
      insertEvent.run({
        ...event,
        requirements: JSON.stringify(event.requirements),
        rules: JSON.stringify(event.rules),
        schedule: JSON.stringify(event.schedule)
      });
    }
  }

  if (db.prepare('SELECT COUNT(*) AS total FROM teams').get().total === 0) {
    const insert = db.prepare('INSERT INTO teams (name, game, country, rank, initials) VALUES (?, ?, ?, ?, ?)');
    for (const team of teams) insert.run(...team);
  }

  if (db.prepare('SELECT COUNT(*) AS total FROM matches').get().total === 0) {
    const eventIds = Object.fromEntries(db.prepare('SELECT id, slug FROM events').all().map(event => [event.slug, event.id]));
    const insert = db.prepare('INSERT INTO matches (event_id, date, time, team_a, team_b, stage) VALUES (?, ?, ?, ?, ?, ?)');
    for (const [slug, date, time, teamA, teamB, stage] of matches) {
      insert.run(eventIds[slug], date, time, teamA, teamB, stage);
    }
  }
});

seed();

db.ready = Promise.resolve();
module.exports = db;
}
