import fs from "node:fs";
import path from "node:path";
import fsp from "node:fs/promises";
import { app, dialog, shell, type BrowserWindow, type IpcMain } from "electron";
import { muxSegments, type MuxSegment, type MuxTransition } from "../export/muxer";
import type { EncodeSettings } from "../encoding/ffmpeg";

export function register(
	ipcMain: IpcMain,
	getMainWindow: () => BrowserWindow | null,
	getEncodeSettings: () => EncodeSettings,
): void {
	ipcMain.handle("get_app_local_data_dir", () => {
		return app.getPath("userData");
	});

	ipcMain.handle("reveal_in_explorer", (_event, args: { path: string }) => {
		shell.showItemInFolder(args.path);
	});

	ipcMain.handle("export_timeline", async (
		_event,
		args: {
			segments: MuxSegment[];
			transitions: MuxTransition[];
			outputPath: string;
			assFilePath?: string;
		},
	) => {
		for (const seg of args.segments) {
			if (!fs.existsSync(seg.path)) {
				throw new Error(`Segment file not found: ${seg.path}`);
			}
		}

		const output = args.outputPath;
		const parent = path.dirname(output);
		await fsp.mkdir(parent, { recursive: true });

		const abort = new AbortController();
		await muxSegments(args.segments, args.transitions, output, abort.signal, args.assFilePath, getEncodeSettings());

		const stat = await fsp.stat(output);
		if (stat.size < 1024) {
			throw new Error("Export output file too small");
		}

		if (args.assFilePath) {
			await fsp.unlink(args.assFilePath).catch(() => {});
		}

		return args.outputPath;
	});

	ipcMain.handle("show_open_dialog", async (
		_event,
		args: {
			filters?: { name: string; extensions: string[] }[];
			properties?: ("openFile" | "openDirectory" | "multiSelections")[];
		},
	) => {
		const win = getMainWindow();
		if (!win) return null;
		const result = await dialog.showOpenDialog(win, {
			properties: args?.properties ?? ["openFile", "multiSelections"],
			filters: args?.filters,
		});
		if (result.canceled) return null;
		return result.filePaths;
	});

	ipcMain.handle("show_save_dialog", async (
		_event,
		args: { defaultPath?: string; filters?: { name: string; extensions: string[] }[] },
	) => {
		const win = getMainWindow();
		if (!win) return null;
		const result = await dialog.showSaveDialog(win, {
			defaultPath: args?.defaultPath,
			filters: args?.filters,
		});
		if (result.canceled) return null;
		return result.filePath;
	});
}
