import type { IpcMain } from "electron";
import type { RecordingsStore } from "../videospot/recordings";

export function register(ipcMain: IpcMain, recordingsStore: RecordingsStore): void {
	ipcMain.handle("save_recording", async (
		_event,
		args: { name: string; data: number[]; durationMs: number },
	) => {
		const buf = Buffer.from(args.data);
		return recordingsStore.save(args.name, buf, args.durationMs);
	});

	ipcMain.handle("list_recordings", () => {
		return recordingsStore.list();
	});

	ipcMain.handle("delete_recording", (_event, args: { id: string }) => {
		return recordingsStore.remove(args.id);
	});

	ipcMain.handle("get_recording_path", (_event, args: { id: string }) => {
		return recordingsStore.getPath(args.id);
	});
}
