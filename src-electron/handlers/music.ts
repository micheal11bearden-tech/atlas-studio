import path from "node:path";
import fsp from "node:fs/promises";
import fs from "node:fs";
import type { IpcMain } from "electron";
import type { MusicLibrary } from "../music/library";
import type { SettingsStore } from "../settings/store";
import { generateMusic, type GenerateRequest } from "../music/generate";
import { probeAudioDuration } from "../encoding/ffmpeg";

export function register(
	ipcMain: IpcMain,
	musicLibrary: MusicLibrary,
	appSettings: SettingsStore,
): void {
	ipcMain.handle("generate_music", async (
		_event,
		args: GenerateRequest & { name: string },
	) => {
		const audioData = await generateMusic(args, appSettings);
		return musicLibrary.add({
			name: args.name,
			prompt: args.prompt,
			mood: args.mood,
			durationSeconds: args.durationSeconds,
			bpm: args.bpm,
		}, audioData);
	});

	ipcMain.handle("get_music_library", () => {
		return musicLibrary.list();
	});

	ipcMain.handle("delete_track", (_event, args: { id: string }) => {
		return musicLibrary.remove(args.id);
	});

	ipcMain.handle("get_track_path", (_event, args: { id: string }) => {
		return musicLibrary.trackPath(args.id);
	});

	ipcMain.handle("import_music_files", async (
		_event,
		args: { filePaths: string[] },
	) => {
		const imported: { name: string; id: string }[] = [];
		for (const filePath of args.filePaths) {
			try {
				const audioData = await fsp.readFile(filePath);
				const durationSeconds = await probeAudioDuration(filePath);
				const name = path.basename(filePath, path.extname(filePath));
				const track = musicLibrary.add({
					name,
					prompt: "",
					mood: "",
					durationSeconds: Math.round(durationSeconds),
					bpm: 0,
				}, Buffer.from(audioData));
				imported.push({ name: track.name, id: track.id });
			} catch {
				// skip files that fail to probe/read
			}
		}
		return { count: imported.length, tracks: imported };
	});

	ipcMain.handle("import_music_folder", async (
		_event,
		args: { folderPath: string },
	) => {
		const folderPath = args.folderPath;
		const audioExts = new Set([".mp3", ".wav", ".ogg", ".flac", ".m4a", ".aac"]);
		const entries = await fsp.readdir(folderPath);
		const audioFiles = entries.filter((f) => audioExts.has(path.extname(f).toLowerCase()));

		let metaMap = new Map<string, string>();
		const libJsonPath = path.join(folderPath, "library.json");
		if (fs.existsSync(libJsonPath)) {
			try {
				const raw = await fsp.readFile(libJsonPath, "utf-8");
				const items = JSON.parse(raw) as { filename?: string; path?: string; display_name?: string }[];
				for (const item of items) {
					const key = item.filename || item.path || "";
					if (key && item.display_name) {
						metaMap.set(key, item.display_name);
					}
				}
			} catch {
				// ignore bad library.json
			}
		}

		const imported: { name: string; id: string }[] = [];
		for (const file of audioFiles) {
			try {
				const fullPath = path.join(folderPath, file);
				const audioData = await fsp.readFile(fullPath);
				const durationSeconds = await probeAudioDuration(fullPath);
				const displayName = metaMap.get(file)
					|| path.basename(file, path.extname(file));
				const track = musicLibrary.add({
					name: displayName,
					prompt: "",
					mood: "",
					durationSeconds: Math.round(durationSeconds),
					bpm: 0,
				}, Buffer.from(audioData));
				imported.push({ name: track.name, id: track.id });
			} catch {
				// skip files that fail
			}
		}
		return { count: imported.length, tracks: imported };
	});
}
