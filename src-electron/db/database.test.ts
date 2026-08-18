// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";

function createTestDb(): Database.Database {
	const db = new Database(":memory:");
	db.pragma("foreign_keys = ON");

	db.exec(`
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
	`);

	const now = new Date().toISOString();
	db.prepare(
		"INSERT INTO credit_balance (id, balance, tier, updated_at) VALUES (1, 10, 'free', ?)",
	).run(now);

	return db;
}

describe("database schema", () => {
	let db: Database.Database;

	beforeEach(() => {
		db = createTestDb();
	});

	afterEach(() => {
		db.close();
	});

	it("creates all 6 tables", () => {
		const tables = db.prepare(
			"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
		).all() as { name: string }[];

		const names = tables.map((t) => t.name);
		expect(names).toContain("projects");
		expect(names).toContain("assets");
		expect(names).toContain("credits");
		expect(names).toContain("credit_balance");
		expect(names).toContain("settings");
		expect(names).toContain("sample_library");
	});

	it("initializes credit_balance with 10 free credits", () => {
		const row = db.prepare("SELECT balance, tier FROM credit_balance WHERE id = 1").get() as {
			balance: number;
			tier: string;
		};
		expect(row.balance).toBe(10);
		expect(row.tier).toBe("free");
	});

	it("can insert and query a project", () => {
		const now = new Date().toISOString();
		db.prepare(
			"INSERT INTO projects (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
		).run("proj-1", "Test Project", now, now);

		const project = db.prepare("SELECT * FROM projects WHERE id = ?").get("proj-1") as {
			id: string;
			name: string;
		};
		expect(project.name).toBe("Test Project");
	});

	it("can insert and query an asset", () => {
		const now = new Date().toISOString();
		db.prepare(`
			INSERT INTO assets (id, type, subtype, name, file_path, file_size, mime_type, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		`).run("asset-1", "audio", "beat", "My Beat", "/path/to/beat.wav", 1024, "audio/wav", now, now);

		const asset = db.prepare("SELECT * FROM assets WHERE id = ?").get("asset-1") as {
			id: string;
			name: string;
			type: string;
		};
		expect(asset.name).toBe("My Beat");
		expect(asset.type).toBe("audio");
	});

	it("enforces foreign key on assets.project_id", () => {
		const now = new Date().toISOString();
		expect(() => {
			db.prepare(`
				INSERT INTO assets (id, type, subtype, name, file_path, file_size, mime_type, project_id, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			`).run("asset-1", "audio", "beat", "Beat", "/beat.wav", 1024, "audio/wav", "nonexistent", now, now);
		}).toThrow();
	});

	it("sets project_id to null when project is deleted", () => {
		const now = new Date().toISOString();
		db.prepare("INSERT INTO projects (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(
			"proj-1", "Project", now, now,
		);
		db.prepare(`
			INSERT INTO assets (id, type, subtype, name, file_path, file_size, mime_type, project_id, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		`).run("asset-1", "audio", "beat", "Beat", "/beat.wav", 1024, "audio/wav", "proj-1", now, now);

		db.prepare("DELETE FROM projects WHERE id = ?").run("proj-1");

		const asset = db.prepare("SELECT project_id FROM assets WHERE id = ?").get("asset-1") as {
			project_id: string | null;
		};
		expect(asset.project_id).toBeNull();
	});

	it("can record credit transactions", () => {
		const now = new Date().toISOString();
		db.prepare(`
			INSERT INTO credits (action, amount, balance_after, description, module, ai_action, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?)
		`).run("ai_consume", -2, 8, "Generated beat pattern", "beat-lab", "generate_pattern", now);

		db.prepare("UPDATE credit_balance SET balance = 8, updated_at = ? WHERE id = 1").run(now);

		const balance = db.prepare("SELECT balance FROM credit_balance WHERE id = 1").get() as { balance: number };
		expect(balance.balance).toBe(8);

		const ledger = db.prepare("SELECT * FROM credits ORDER BY id DESC LIMIT 1").get() as {
			action: string;
			amount: number;
		};
		expect(ledger.action).toBe("ai_consume");
		expect(ledger.amount).toBe(-2);
	});
});
