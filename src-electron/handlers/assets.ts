import type { IpcMain } from "electron";
import type { AssetStore, Asset, AssetMetadata } from "../assets/assetStore";

export function register(ipcMain: IpcMain, assetStore: AssetStore): void {
	ipcMain.handle("assets_list", (
		_event,
		args?: { type?: string; subtype?: string; projectId?: string; search?: string; favoritesOnly?: boolean; limit?: number },
	) => {
		return assetStore.list(args);
	});

	ipcMain.handle("assets_get", (
		_event,
		args: { id: string },
	) => {
		return assetStore.get(args.id);
	});

	ipcMain.handle("assets_import", async (
		_event,
		args: {
			filePath: string;
			type: Asset["type"];
			subtype: string;
			name?: string;
			durationMs?: number;
			width?: number;
			height?: number;
			mimeType: string;
			metadata?: Partial<AssetMetadata>;
			projectId?: string;
			tags?: string[];
		},
	) => {
		return assetStore.import(args.filePath, args);
	});

	ipcMain.handle("assets_update", (
		_event,
		args: { id: string; changes: Partial<Pick<Asset, "name" | "tags" | "isFavorite" | "projectId" | "metadata">> },
	) => {
		return assetStore.update(args.id, args.changes);
	});

	ipcMain.handle("assets_delete", async (
		_event,
		args: { id: string },
	) => {
		return assetStore.delete(args.id);
	});
}
