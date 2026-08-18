import path from "node:path";
import fsp from "node:fs/promises";
import { app, type BrowserWindow, type IpcMain } from "electron";
import type { SettingsStore } from "../settings/store";
import { transcribeVideo } from "../captions/transcribe";
import { parseSrt, parseVtt, toSrt, toVtt } from "../captions/subtitleParser";
import { generateAssFile, type CaptionStyle } from "../captions/assGenerator";
import type { CaptionEntry } from "../captions/subtitleParser";

export function register(
	ipcMain: IpcMain,
	appSettings: SettingsStore,
	getMainWindow: () => BrowserWindow | null,
): void {
	ipcMain.handle("transcribe_video", async (
		_event,
		args: { videoPath: string },
	) => {
		const abort = new AbortController();
		return transcribeVideo(
			args.videoPath,
			appSettings,
			(progress) => {
				getMainWindow()?.webContents.send("transcription-progress", progress);
			},
			abort.signal,
		);
	});

	ipcMain.handle("import_subtitles", async (
		_event,
		args: { path: string },
	) => {
		const content = await fsp.readFile(args.path, "utf-8");
		const ext = path.extname(args.path).toLowerCase();
		if (ext === ".srt") return parseSrt(content);
		if (ext === ".vtt") return parseVtt(content);
		throw new Error(`Unsupported subtitle format: ${ext}`);
	});

	ipcMain.handle("export_subtitles", async (
		_event,
		args: { entries: CaptionEntry[]; outputPath: string },
	) => {
		const ext = path.extname(args.outputPath).toLowerCase();
		let content: string;
		if (ext === ".srt") content = toSrt(args.entries);
		else if (ext === ".vtt") content = toVtt(args.entries);
		else throw new Error(`Unsupported subtitle format: ${ext}`);
		await fsp.writeFile(args.outputPath, content, "utf-8");
		return args.outputPath;
	});

	ipcMain.handle("generate_ass_file", async (
		_event,
		args: {
			entries: CaptionEntry[];
			style: CaptionStyle;
			videoWidth: number;
			videoHeight: number;
		},
	) => {
		const assContent = generateAssFile(args.entries, args.style, args.videoWidth, args.videoHeight);
		const tempPath = path.join(app.getPath("temp"), `atlas-captions-${Date.now()}.ass`);
		await fsp.writeFile(tempPath, assContent, "utf-8");
		return tempPath;
	});
}
