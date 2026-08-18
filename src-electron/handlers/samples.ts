import type { IpcMain } from "electron";
import type { SampleStore, SampleCategory, SampleFilter } from "../samples/sampleStore";
import { analyzeSample } from "../samples/sampleAnalyzer";

export function register(ipcMain: IpcMain, sampleStore: SampleStore): void {
	ipcMain.handle("samples_list", (
		_event,
		args?: SampleFilter,
	) => {
		return sampleStore.list(args);
	});

	ipcMain.handle("samples_search", (
		_event,
		args: { query: string },
	) => {
		return sampleStore.search(args.query);
	});

	ipcMain.handle("samples_get", (
		_event,
		args: { id: string },
	) => {
		return sampleStore.get(args.id);
	});

	ipcMain.handle("samples_import", async (
		_event,
		args: {
			filePath: string;
			name?: string;
			category?: SampleCategory;
			tags?: string[];
			packName?: string;
		},
	) => {
		const analysis = await analyzeSample(args.filePath);
		return sampleStore.importSample(args.filePath, analysis, {
			name: args.name,
			category: args.category,
			tags: args.tags,
			packName: args.packName,
		});
	});

	ipcMain.handle("samples_analyze", async (
		_event,
		args: { filePath: string },
	) => {
		return analyzeSample(args.filePath);
	});

	ipcMain.handle("samples_delete", async (
		_event,
		args: { id: string },
	) => {
		return sampleStore.delete(args.id);
	});

	ipcMain.handle("samples_categories", () => {
		return sampleStore.categories();
	});
}
