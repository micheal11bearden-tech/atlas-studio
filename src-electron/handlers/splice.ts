import type { IpcMain } from "electron";
import { readAudioFile, saveAudioFile, SpliceProjectStore } from "../splice/fileIO";

export function register(ipcMain: IpcMain, spliceProjectStore: SpliceProjectStore): void {
	ipcMain.handle("read_audio_file", (_event, args: { path: string }) => {
		return readAudioFile(args.path);
	});

	ipcMain.handle("save_audio_file", (_event, args: { path: string; data: Buffer }) => {
		saveAudioFile(args.path, args.data);
	});

	ipcMain.handle("get_splice_projects", () => {
		return spliceProjectStore.list();
	});

	ipcMain.handle("save_splice_project", (_event, args: { id: string; data: string }) => {
		spliceProjectStore.save(args.id, args.data);
	});

	ipcMain.handle("load_splice_project", (_event, args: { id: string }) => {
		return spliceProjectStore.load(args.id);
	});
}
