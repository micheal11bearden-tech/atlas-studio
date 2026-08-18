import { dialog, type IpcMain, type BrowserWindow } from "electron";
import path from "node:path";
import fs from "node:fs";
import type { ImageLabStore } from "../imagelab/imageStore";

export function register(
	ipcMain: IpcMain,
	store: ImageLabStore,
	getMainWindow: () => BrowserWindow | null,
): void {
	ipcMain.handle("imagelab_save", (_event, args: { id: string; data: string }) => {
		store.save(args.id, args.data);
	});

	ipcMain.handle("imagelab_load", (_event, args: { id: string }) => {
		return store.load(args.id);
	});

	ipcMain.handle("imagelab_list", () => {
		return store.list();
	});

	ipcMain.handle("imagelab_delete", (_event, args: { id: string }) => {
		return store.delete(args.id);
	});

	ipcMain.handle("imagelab_export_file", async (_event, args: { dataUrl: string }) => {
		const win = getMainWindow();
		if (!win) return null;

		const result = await dialog.showSaveDialog(win, {
			defaultPath: "export.png",
			filters: [
				{ name: "PNG Image", extensions: ["png"] },
				{ name: "JPEG Image", extensions: ["jpg", "jpeg"] },
				{ name: "WebP Image", extensions: ["webp"] },
			],
		});

		if (result.canceled || !result.filePath) return null;

		const base64 = args.dataUrl.replace(/^data:image\/\w+;base64,/, "");
		const buffer = Buffer.from(base64, "base64");
		fs.writeFileSync(result.filePath, buffer);

		return result.filePath;
	});
}
