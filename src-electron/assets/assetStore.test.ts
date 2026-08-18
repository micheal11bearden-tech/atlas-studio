// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import Database from "better-sqlite3";
import { AssetStore } from "./assetStore";

const SCHEMA = `
CREATE TABLE projects (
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

CREATE TABLE assets (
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
`;

describe("AssetStore", () => {
	let db: Database.Database;
	let store: AssetStore;
	let tmpDir: string;
	let testFilePath: string;

	beforeEach(async () => {
		db = new Database(":memory:");
		db.pragma("foreign_keys = ON");
		db.exec(SCHEMA);
		tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "atlas-test-"));
		const assetsDir = path.join(tmpDir, "assets");
		store = new AssetStore(db, assetsDir);

		testFilePath = path.join(tmpDir, "test.wav");
		await fsp.writeFile(testFilePath, "fake audio data");
	});

	afterEach(async () => {
		db.close();
		await fsp.rm(tmpDir, { recursive: true, force: true });
	});

	it("imports an asset and copies the file", async () => {
		const asset = await store.import(testFilePath, {
			type: "audio",
			subtype: "beat",
			mimeType: "audio/wav",
		});

		expect(asset.type).toBe("audio");
		expect(asset.subtype).toBe("beat");
		expect(asset.name).toBe("test");
		expect(fs.existsSync(asset.filePath)).toBe(true);
	});

	it("lists assets with type filter", async () => {
		await store.import(testFilePath, { type: "audio", subtype: "beat", mimeType: "audio/wav" });
		await store.import(testFilePath, { type: "audio", subtype: "sfx", mimeType: "audio/wav" });

		const all = store.list();
		expect(all.length).toBe(2);

		const filtered = store.list({ subtype: "beat" });
		expect(filtered.length).toBe(1);
		expect(filtered[0].subtype).toBe("beat");
	});

	it("updates asset metadata", async () => {
		const asset = await store.import(testFilePath, { type: "audio", subtype: "beat", mimeType: "audio/wav" });
		const updated = store.update(asset.id, { name: "Renamed", isFavorite: true, tags: ["trap"] });

		expect(updated.name).toBe("Renamed");
		expect(updated.isFavorite).toBe(true);
		expect(updated.tags).toEqual(["trap"]);
	});

	it("deletes asset and removes file", async () => {
		const asset = await store.import(testFilePath, { type: "audio", subtype: "beat", mimeType: "audio/wav" });
		const filePath = asset.filePath;
		expect(fs.existsSync(filePath)).toBe(true);

		const deleted = await store.delete(asset.id);
		expect(deleted).toBe(true);
		expect(fs.existsSync(filePath)).toBe(false);
		expect(store.get(asset.id)).toBeNull();
	});

	it("filters favorites only", async () => {
		const a1 = await store.import(testFilePath, { type: "audio", subtype: "beat", mimeType: "audio/wav" });
		await store.import(testFilePath, { type: "audio", subtype: "sfx", mimeType: "audio/wav" });
		store.update(a1.id, { isFavorite: true });

		const favs = store.list({ favoritesOnly: true });
		expect(favs.length).toBe(1);
		expect(favs[0].id).toBe(a1.id);
	});

	it("searches assets by name", async () => {
		await store.import(testFilePath, { type: "audio", subtype: "beat", name: "Trap Beat", mimeType: "audio/wav" });
		await store.import(testFilePath, { type: "audio", subtype: "sfx", name: "Laser Sound", mimeType: "audio/wav" });

		const results = store.list({ search: "Trap" });
		expect(results.length).toBe(1);
		expect(results[0].name).toBe("Trap Beat");
	});
});
