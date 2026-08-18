import { isElectron } from "../encoding/rustBridge";

export interface Track {
	id: string;
	name: string;
	prompt: string;
	mood: string;
	durationSeconds: number;
	bpm: number;
	fileName: string;
	filePath: string;
	fileSize: number;
	createdAt: number;
}

export interface GenerateRequest {
	name: string;
	prompt: string;
	mood: string;
	durationSeconds: number;
	bpm: number;
}

export function generateMusic(request: GenerateRequest): Promise<Track> {
	if (!isElectron()) return Promise.reject(new Error("Music generation requires the desktop app"));
	return window.atlas.invoke("generate_music", request) as Promise<Track>;
}

export function getMusicLibrary(): Promise<Track[]> {
	if (!isElectron()) return Promise.resolve([]);
	return window.atlas.invoke("get_music_library") as Promise<Track[]>;
}

export function deleteTrack(id: string): Promise<boolean> {
	if (!isElectron()) return Promise.resolve(false);
	return window.atlas.invoke("delete_track", { id }) as Promise<boolean>;
}

export function getTrackPath(id: string): Promise<string | null> {
	if (!isElectron()) return Promise.resolve(null);
	return window.atlas.invoke("get_track_path", { id }) as Promise<string | null>;
}

export interface ImportResult {
	count: number;
	tracks: { name: string; id: string }[];
}

export function importMusicFiles(filePaths: string[]): Promise<ImportResult> {
	if (!isElectron()) return Promise.resolve({ count: 0, tracks: [] });
	return window.atlas.invoke("import_music_files", { filePaths }) as Promise<ImportResult>;
}

export function importMusicFolder(folderPath: string): Promise<ImportResult> {
	if (!isElectron()) return Promise.resolve({ count: 0, tracks: [] });
	return window.atlas.invoke("import_music_folder", { folderPath }) as Promise<ImportResult>;
}

export function trackAssetUrl(filePath: string): string {
	return `atlas-asset://media?path=${encodeURIComponent(filePath)}`;
}
