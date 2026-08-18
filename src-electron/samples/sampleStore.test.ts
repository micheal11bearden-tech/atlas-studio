import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import path from "node:path";
import fsp from "node:fs/promises";
import os from "node:os";
import { SampleStore, type SampleCategory } from "./sampleStore";

const SCHEMA = `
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
CREATE INDEX IF NOT EXISTS idx_sample_library_category ON sample_library(category);
`;

let db: Database.Database;
let store: SampleStore;
let tmpDir: string;
let sampleFile: string;

beforeEach(async () => {
	db = new Database(":memory:");
	db.exec(SCHEMA);
	tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "atlas-sample-test-"));
	const storageDir = path.join(tmpDir, "samples");
	store = new SampleStore(db, storageDir);

	sampleFile = path.join(tmpDir, "kick-808.wav");
	await fsp.writeFile(sampleFile, Buffer.alloc(1024, 0));
});

afterEach(async () => {
	db.close();
	await fsp.rm(tmpDir, { recursive: true, force: true });
});

describe("SampleStore", () => {
	it("imports a sample and returns metadata", async () => {
		const sample = await store.importSample(sampleFile, {
			durationMs: 500,
			fileSize: 1024,
			bpm: null,
			key: null,
		}, {
			name: "Kick 808",
			category: "kick",
		});

		expect(sample.id).toBeTruthy();
		expect(sample.name).toBe("Kick 808");
		expect(sample.category).toBe("kick");
		expect(sample.durationMs).toBe(500);
		expect(sample.fileSize).toBe(1024);
		expect(sample.isUser).toBe(true);
		expect(sample.isBuiltin).toBe(false);
	});

	it("lists samples with category filter", async () => {
		await store.importSample(sampleFile, { durationMs: 500, fileSize: 1024, bpm: null, key: null }, { category: "kick" });

		const snareFile = path.join(tmpDir, "snare-01.wav");
		await fsp.writeFile(snareFile, Buffer.alloc(512, 0));
		await store.importSample(snareFile, { durationMs: 300, fileSize: 512, bpm: null, key: null }, { category: "snare" });

		const kicks = store.list({ category: "kick" });
		expect(kicks).toHaveLength(1);
		expect(kicks[0].category).toBe("kick");

		const all = store.list();
		expect(all).toHaveLength(2);
	});

	it("searches samples by name", async () => {
		await store.importSample(sampleFile, { durationMs: 500, fileSize: 1024, bpm: null, key: null }, { name: "Kick 808" });

		const results = store.search("808");
		expect(results).toHaveLength(1);
		expect(results[0].name).toBe("Kick 808");

		const noResults = store.search("snare");
		expect(noResults).toHaveLength(0);
	});

	it("gets a sample by id", async () => {
		const sample = await store.importSample(sampleFile, { durationMs: 500, fileSize: 1024, bpm: null, key: null });

		const found = store.get(sample.id);
		expect(found).not.toBeNull();
		expect(found!.id).toBe(sample.id);
	});

	it("returns null for nonexistent id", () => {
		expect(store.get("nonexistent")).toBeNull();
	});

	it("deletes a sample", async () => {
		const sample = await store.importSample(sampleFile, { durationMs: 500, fileSize: 1024, bpm: null, key: null });

		const deleted = await store.delete(sample.id);
		expect(deleted).toBe(true);
		expect(store.get(sample.id)).toBeNull();
	});

	it("returns categories with counts", async () => {
		await store.importSample(sampleFile, { durationMs: 500, fileSize: 1024, bpm: null, key: null }, { category: "kick" });
		const f2 = path.join(tmpDir, "kick2.wav");
		await fsp.writeFile(f2, Buffer.alloc(512, 0));
		await store.importSample(f2, { durationMs: 300, fileSize: 512, bpm: null, key: null }, { category: "kick" });

		const cats = store.categories();
		expect(cats).toHaveLength(1);
		expect(cats[0].category).toBe("kick");
		expect(cats[0].count).toBe(2);
	});

	it("infers category from filename", async () => {
		const hatFile = path.join(tmpDir, "open-hat-01.wav");
		await fsp.writeFile(hatFile, Buffer.alloc(256, 0));
		const sample = await store.importSample(hatFile, { durationMs: 200, fileSize: 256, bpm: null, key: null });
		expect(sample.category).toBe("hihat");
	});

	it("stores BPM and key when provided", async () => {
		const sample = await store.importSample(sampleFile, {
			durationMs: 4000,
			fileSize: 1024,
			bpm: 140,
			key: "C#m",
		}, { category: "loop" });

		const found = store.get(sample.id)!;
		expect(found.bpm).toBe(140);
		expect(found.key).toBe("C#m");
	});
});
