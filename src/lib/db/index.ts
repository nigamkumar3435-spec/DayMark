import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  appliedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  passwordHash TEXT,
  googleId TEXT UNIQUE,
  avatarUrl TEXT,
  dailyTaskLimit INTEGER NOT NULL DEFAULT 3 CHECK (dailyTaskLimit BETWEEN 1 AND 10),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  isDemo INTEGER NOT NULL DEFAULT 0 CHECK (isDemo IN (0, 1)),
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  tokenHash TEXT NOT NULL UNIQUE,
  expiresAt TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(userId);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expiresAt);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  scheduledDate TEXT NOT NULL CHECK (scheduledDate GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  isTopPriority INTEGER NOT NULL DEFAULT 0 CHECK (isTopPriority IN (0, 1)),
  category TEXT NOT NULL DEFAULT 'work' CHECK (category IN ('work', 'personal', 'study', 'health', 'errand')),
  estimatedMins INTEGER CHECK (estimatedMins IS NULL OR (estimatedMins BETWEEN 1 AND 1440)),
  isCompleted INTEGER NOT NULL DEFAULT 0 CHECK (isCompleted IN (0, 1)),
  completedAt TEXT,
  sortOrder INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_date_order ON tasks(userId, scheduledDate, sortOrder, createdAt);
CREATE INDEX IF NOT EXISTS idx_tasks_user_completed_date ON tasks(userId, isCompleted, scheduledDate);

CREATE TABLE IF NOT EXISTS inbox_items (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  content TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'note' CHECK (type IN ('note', 'link', 'idea')),
  isArchived INTEGER NOT NULL DEFAULT 0 CHECK (isArchived IN (0, 1)),
  createdAt TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_inbox_user_archived ON inbox_items(userId, isArchived, createdAt);

CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  title TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#059669',
  targetDaysPerWeek INTEGER NOT NULL DEFAULT 7 CHECK (targetDaysPerWeek BETWEEN 1 AND 7),
  isArchived INTEGER NOT NULL DEFAULT 0 CHECK (isArchived IN (0, 1)),
  createdAt TEXT NOT NULL,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_habits_user_archived ON habits(userId, isArchived, createdAt);

CREATE TABLE IF NOT EXISTS habit_logs (
  id TEXT PRIMARY KEY,
  habitId TEXT NOT NULL,
  userId TEXT NOT NULL,
  loggedDate TEXT NOT NULL CHECK (loggedDate GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  createdAt TEXT NOT NULL,
  UNIQUE (habitId, loggedDate),
  FOREIGN KEY (habitId) REFERENCES habits(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_habit_logs_user_date ON habit_logs(userId, loggedDate);
CREATE INDEX IF NOT EXISTS idx_habit_logs_habit_date ON habit_logs(habitId, loggedDate);

CREATE TABLE IF NOT EXISTS daily_reviews (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  reviewDate TEXT NOT NULL CHECK (reviewDate GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  mood TEXT NOT NULL CHECK (mood IN ('great', 'good', 'okay', 'tired', 'stressed')),
  wins TEXT NOT NULL DEFAULT '',
  blockers TEXT NOT NULL DEFAULT '',
  tomorrowNote TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL,
  UNIQUE (userId, reviewDate),
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reviews_user_date ON daily_reviews(userId, reviewDate);
`;

declare global {
  var __daymarkDb: DatabaseSync | undefined;
  var __daymarkDbPath: string | undefined;
}

export function getDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    if (configured === ":memory:") return configured;
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
  }
  const dataDir = process.env.DATA_DIR?.trim();
  if (dataDir) {
    return path.join(/*turbopackIgnore: true*/ dataDir, "daymark.db");
  }
  return path.join(process.cwd(), "data", "daymark.db");
}

function initializeDatabase(db: DatabaseSync): void {
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA_SQL);

  const existingMigration = db
    .prepare("SELECT version FROM schema_migrations WHERE version = 1")
    .get() as { version: number } | undefined;

  if (!existingMigration) {
    db.prepare(
      "INSERT INTO schema_migrations (version, appliedAt) VALUES (1, ?)"
    ).run(new Date().toISOString());
  }
}

export function getDb(): DatabaseSync {
  const dbPath = getDatabasePath();

  if (globalThis.__daymarkDb && globalThis.__daymarkDbPath === dbPath) {
    return globalThis.__daymarkDb;
  }

  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  initializeDatabase(db);

  globalThis.__daymarkDb = db;
  globalThis.__daymarkDbPath = dbPath;
  return db;
}

export function closeDbForTests(): void {
  if (globalThis.__daymarkDb) {
    try {
      globalThis.__daymarkDb.close();
    } catch {
      // ignore if already closed
    }
    globalThis.__daymarkDb = undefined;
    globalThis.__daymarkDbPath = undefined;
  }
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback failure
    }
    throw error;
  }
}

export function newId(): string {
  return crypto.randomUUID();
}
