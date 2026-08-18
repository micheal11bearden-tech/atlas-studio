import { isElectron } from "../encoding/rustBridge";

export interface RecordingMeta {
	id: string;
	name: string;
	filename: string;
	durationMs: number;
	sizeBytes: number;
	createdAt: number;
}

export async function saveRecording(
	name: string,
	blob: Blob,
	durationMs: number,
): Promise<RecordingMeta> {
	if (!isElectron()) throw new Error("Recordings require Electron");
	const buffer = await blob.arrayBuffer();
	const data = Array.from(new Uint8Array(buffer));
	return window.atlas.invoke("save_recording", { name, data, durationMs }) as Promise<RecordingMeta>;
}

export function listRecordings(): Promise<RecordingMeta[]> {
	if (!isElectron()) return Promise.resolve([]);
	return window.atlas.invoke("list_recordings") as Promise<RecordingMeta[]>;
}

export function deleteRecording(id: string): Promise<boolean> {
	if (!isElectron()) return Promise.resolve(false);
	return window.atlas.invoke("delete_recording", { id }) as Promise<boolean>;
}

export async function getRecordingUrl(id: string): Promise<string | null> {
	if (!isElectron()) return null;
	const filePath = await window.atlas.invoke("get_recording_path", { id }) as string | null;
	if (!filePath) return null;
	return `atlas-asset://media?path=${encodeURIComponent(filePath)}`;
}
