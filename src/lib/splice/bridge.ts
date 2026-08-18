import { isElectron } from "../encoding/rustBridge";
import type { SpliceProjectMeta } from "./types";

export async function readAudioFile(filePath: string): Promise<ArrayBuffer> {
	if (!isElectron()) throw new Error("File I/O requires the desktop app");
	const buffer = await window.atlas.invoke("read_audio_file", { path: filePath });
	return buffer as ArrayBuffer;
}

export async function saveAudioFile(filePath: string, data: ArrayBuffer): Promise<void> {
	if (!isElectron()) throw new Error("File I/O requires the desktop app");
	await window.atlas.invoke("save_audio_file", { path: filePath, data });
}

export async function showOpenAudioDialog(): Promise<string[] | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("show_open_dialog", {
		filters: [{ name: "Audio Files", extensions: ["wav", "mp3", "ogg", "flac", "aac", "m4a", "webm"] }],
	}) as Promise<string[] | null>;
}

export async function showSaveAudioDialog(defaultName?: string): Promise<string | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("show_save_dialog", {
		defaultPath: defaultName,
		filters: [{ name: "WAV Audio", extensions: ["wav"] }],
	}) as Promise<string | null>;
}

export async function getSpliceProjects(): Promise<SpliceProjectMeta[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("get_splice_projects") as Promise<SpliceProjectMeta[]>;
}

export async function saveSpliceProject(id: string, data: string): Promise<void> {
	if (!isElectron()) return;
	await window.atlas.invoke("save_splice_project", { id, data });
}

export async function loadSpliceProject(id: string): Promise<string | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("load_splice_project", { id }) as Promise<string | null>;
}
