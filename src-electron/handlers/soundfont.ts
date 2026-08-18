import type { IpcMain } from "electron";
import path from "node:path";
import fs from "node:fs/promises";

export function register(ipcMain: IpcMain, resourcesPath: string): void {
	ipcMain.handle("soundfont_load_bundled", async () => {
		const sfPath = path.join(resourcesPath, "samples", "soundfonts", "default.sf2");
		try {
			const data = await fs.readFile(sfPath);
			return data.buffer;
		} catch (err) {
			console.error("Failed to load bundled SoundFont:", err);
			return null;
		}
	});

	ipcMain.handle("soundfont_load_file", async (
		_event,
		args: { filePath: string },
	) => {
		try {
			const data = await fs.readFile(args.filePath);
			return data.buffer;
		} catch (err) {
			console.error("Failed to load SoundFont file:", err);
			return null;
		}
	});

	ipcMain.handle("soundfont_list_bundled", async () => {
		const sfDir = path.join(resourcesPath, "samples", "soundfonts");
		try {
			const files = await fs.readdir(sfDir);
			return files.filter((f) => f.endsWith(".sf2"));
		} catch {
			return [];
		}
	});
}
