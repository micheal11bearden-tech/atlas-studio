import { isElectron } from "../encoding/rustBridge";
import type { CaptionEntry, CaptionStyle, TranscriptionProgress } from "./types";

export function transcribeVideo(videoPath: string): Promise<CaptionEntry[]> {
	if (!isElectron()) return Promise.reject(new Error("Transcription requires the desktop app"));
	return window.atlas.invoke("transcribe_video", { videoPath }) as Promise<CaptionEntry[]>;
}

export function importSubtitles(filePath: string): Promise<CaptionEntry[]> {
	if (!isElectron()) return Promise.reject(new Error("Import requires the desktop app"));
	return window.atlas.invoke("import_subtitles", { path: filePath }) as Promise<CaptionEntry[]>;
}

export function exportSubtitles(entries: CaptionEntry[], outputPath: string): Promise<string> {
	if (!isElectron()) return Promise.reject(new Error("Export requires the desktop app"));
	return window.atlas.invoke("export_subtitles", { entries, outputPath }) as Promise<string>;
}

export function generateAssFile(
	entries: CaptionEntry[],
	style: CaptionStyle,
	videoWidth: number,
	videoHeight: number,
): Promise<string> {
	if (!isElectron()) return Promise.reject(new Error("ASS generation requires the desktop app"));
	return window.atlas.invoke("generate_ass_file", {
		entries,
		style,
		videoWidth,
		videoHeight,
	}) as Promise<string>;
}

export function onTranscriptionProgress(
	callback: (progress: TranscriptionProgress) => void,
): () => void {
	if (!isElectron()) return () => {};
	const handler = (data: unknown) => callback(data as TranscriptionProgress);
	window.atlas.on("transcription-progress", handler);
	return () => window.atlas.removeListener("transcription-progress", handler);
}
