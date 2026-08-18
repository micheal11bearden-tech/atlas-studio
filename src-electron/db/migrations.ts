import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import type Database from "better-sqlite3";
import { v4 as uuid } from "uuid";

const MARKER_FILE = "migration-v1.json";

export async function migrateFromJsonStores(
	db: Database.Database,
	userDataDir: string,
): Promise<{ migrated: boolean; counts: Record<string, number> }> {
	const markerPath = path.join(userDataDir, MARKER_FILE);
	if (fs.existsSync(markerPath)) {
		return { migrated: false, counts: {} };
	}

	const counts: Record<string, number> = {};
	const now = new Date().toISOString();

	counts.editorProjects = await migrateEditorProjects(db, userDataDir, now);
	counts.spliceProjects = await migrateSpliceProjects(db, userDataDir, now);
	counts.musicTracks = await migrateMusicLibrary(db, userDataDir, now);
	counts.recordings = await migrateRecordings(db, userDataDir, now);
	counts.settings = await migrateSettings(db, userDataDir, now);

	await fsp.writeFile(markerPath, JSON.stringify({
		migratedAt: now,
		counts,
	}), "utf-8");

	return { migrated: true, counts };
}

async function migrateEditorProjects(
	db: Database.Database,
	userDataDir: string,
	now: string,
): Promise<number> {
	const dir = path.join(userDataDir, "editor-projects");
	if (!fs.existsSync(dir)) return 0;

	const files = await fsp.readdir(dir);
	const jsonFiles = files.filter((f) => f.endsWith(".json"));
	let count = 0;

	const insert = db.prepare(`
		INSERT OR IGNORE INTO projects (id, name, description, video_state_path, created_at, updated_at)
		VALUES (?, ?, '', ?, ?, ?)
	`);

	for (const file of jsonFiles) {
		const id = path.basename(file, ".json");
		const filePath = path.join(dir, file);
		insert.run(id, `Video Project ${id.slice(0, 8)}`, filePath, now, now);
		count++;
	}

	await renameMigrated(dir);
	return count;
}

async function migrateSpliceProjects(
	db: Database.Database,
	userDataDir: string,
	now: string,
): Promise<number> {
	const dir = path.join(userDataDir, "splice-projects");
	if (!fs.existsSync(dir)) return 0;

	const files = await fsp.readdir(dir);
	const jsonFiles = files.filter((f) => f.endsWith(".json"));
	let count = 0;

	const insert = db.prepare(`
		INSERT OR IGNORE INTO projects (id, name, description, soundlab_state_path, created_at, updated_at)
		VALUES (?, ?, '', ?, ?, ?)
	`);

	for (const file of jsonFiles) {
		const id = path.basename(file, ".json");
		const filePath = path.join(dir, file);
		insert.run(id, `Audio Project ${id.slice(0, 8)}`, filePath, now, now);
		count++;
	}

	await renameMigrated(dir);
	return count;
}

async function migrateMusicLibrary(
	db: Database.Database,
	userDataDir: string,
	now: string,
): Promise<number> {
	const dir = path.join(userDataDir, "music-library");
	if (!fs.existsSync(dir)) return 0;

	const indexPath = path.join(dir, "library.json");
	if (!fs.existsSync(indexPath)) return 0;

	let tracks: { id: string; name: string; filename: string; durationSeconds?: number }[] = [];
	try {
		const raw = await fsp.readFile(indexPath, "utf-8");
		tracks = JSON.parse(raw);
	} catch {
		return 0;
	}

	const insert = db.prepare(`
		INSERT OR IGNORE INTO assets (id, type, subtype, name, file_path, file_size, duration_ms, mime_type, metadata_json, created_at, updated_at)
		VALUES (?, 'audio', 'music', ?, ?, 0, ?, 'audio/mpeg', '{}', ?, ?)
	`);

	let count = 0;
	for (const track of tracks) {
		const filePath = path.join(dir, track.filename);
		if (!fs.existsSync(filePath)) continue;
		const durationMs = (track.durationSeconds ?? 0) * 1000;
		insert.run(track.id, track.name, filePath, durationMs, now, now);
		count++;
	}

	return count;
}

async function migrateRecordings(
	db: Database.Database,
	userDataDir: string,
	now: string,
): Promise<number> {
	const dir = path.join(userDataDir, "recordings");
	if (!fs.existsSync(dir)) return 0;

	const indexPath = path.join(dir, "recordings.json");
	if (!fs.existsSync(indexPath)) return 0;

	let recordings: { id: string; name: string; filename: string; durationMs?: number }[] = [];
	try {
		const raw = await fsp.readFile(indexPath, "utf-8");
		recordings = JSON.parse(raw);
	} catch {
		return 0;
	}

	const insert = db.prepare(`
		INSERT OR IGNORE INTO assets (id, type, subtype, name, file_path, file_size, duration_ms, mime_type, metadata_json, created_at, updated_at)
		VALUES (?, 'video', 'recording', ?, ?, 0, ?, 'video/webm', '{}', ?, ?)
	`);

	let count = 0;
	for (const rec of recordings) {
		const filePath = path.join(dir, rec.filename);
		if (!fs.existsSync(filePath)) continue;
		insert.run(rec.id, rec.name, filePath, rec.durationMs ?? 0, now, now);
		count++;
	}

	return count;
}

async function migrateSettings(
	db: Database.Database,
	userDataDir: string,
	now: string,
): Promise<number> {
	const settingsPath = path.join(userDataDir, "settings", "app-settings.json");
	if (!fs.existsSync(settingsPath)) return 0;

	let settings: Record<string, unknown> = {};
	try {
		const raw = await fsp.readFile(settingsPath, "utf-8");
		settings = JSON.parse(raw);
	} catch {
		return 0;
	}

	const insert = db.prepare(`
		INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)
	`);

	let count = 0;
	for (const [key, value] of Object.entries(settings)) {
		insert.run(key, JSON.stringify(value), now);
		count++;
	}

	return count;
}

async function renameMigrated(dir: string): Promise<void> {
	const target = dir + ".migrated";
	if (!fs.existsSync(target)) {
		await fsp.rename(dir, target);
	}
}
