import path from "node:path";
import Database from "better-sqlite3";
import { app } from "electron";

let db: Database.Database | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS projects (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	description TEXT DEFAULT '',
	thumbnail_path TEXT,
	tags TEXT DEFAULT '[]',
	beatlab_state_path TEXT,
	video_state_path TEXT,
	imagelab_state_path TEXT,
	soundlab_state_path TEXT,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
	id TEXT PRIMARY KEY,
	type TEXT NOT NULL,
	subtype TEXT NOT NULL,
	name TEXT NOT NULL,
	file_path TEXT NOT NULL,
	file_size INTEGER NOT NULL,
	duration_ms INTEGER,
	width INTEGER,
	height INTEGER,
	mime_type TEXT NOT NULL,
	metadata_json TEXT DEFAULT '{}',
	project_id TEXT,
	tags TEXT DEFAULT '[]',
	is_favorite INTEGER DEFAULT 0,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL,
	FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS credits (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	action TEXT NOT NULL,
	amount REAL NOT NULL,
	balance_after REAL NOT NULL,
	description TEXT NOT NULL,
	module TEXT,
	ai_action TEXT,
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_balance (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	balance REAL NOT NULL DEFAULT 0,
	tier TEXT DEFAULT 'free',
	tier_started_at TEXT,
	updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
	key TEXT PRIMARY KEY,
	value TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sample_library (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	file_path TEXT NOT NULL,
	category TEXT NOT NULL,
	tags TEXT DEFAULT '[]',
	bpm REAL,
	key TEXT,
	duration_ms INTEGER NOT NULL,
	file_size INTEGER NOT NULL,
	is_builtin INTEGER DEFAULT 0,
	is_user INTEGER DEFAULT 0,
	pack_name TEXT,
	created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type);
CREATE INDEX IF NOT EXISTS idx_assets_project_id ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_assets_subtype ON assets(subtype);
CREATE INDEX IF NOT EXISTS idx_credits_created_at ON credits(created_at);
CREATE INDEX IF NOT EXISTS idx_sample_library_category ON sample_library(category);
`;

export function getDb(): Database.Database {
	if (db) return db;
	const dbPath = path.join(app.getPath("userData"), "atlas-studio.db");
	db = new Database(dbPath);
	db.pragma("journal_mode = WAL");
	db.pragma("foreign_keys = ON");
	db.exec(SCHEMA);
	initCreditBalance(db);
	return db;
}

function initCreditBalance(database: Database.Database): void {
	const row = database.prepare("SELECT id FROM credit_balance WHERE id = 1").get();
	if (!row) {
		const now = new Date().toISOString();
		database.prepare(
			"INSERT INTO credit_balance (id, balance, tier, updated_at) VALUES (1, 10, 'free', ?)",
		).run(now);
		database.prepare(
			"INSERT INTO credits (action, amount, balance_after, description, created_at) VALUES ('subscription_grant', 10, 10, 'Free tier welcome credits', ?)",
		).run(now);
	}
}

export function createTestDb(): Database.Database {
	const testDb = new Database(":memory:");
	testDb.pragma("foreign_keys = ON");
	testDb.exec(SCHEMA);
	initCreditBalance(testDb);
	return testDb;
}

export function closeDb(): void {
	if (db) {
		db.close();
		db = null;
	}
}
