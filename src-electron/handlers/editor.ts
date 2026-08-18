import type { IpcMain } from "electron";
import type { EditorProjectStore } from "../editor/projectStore";

export function register(ipcMain: IpcMain, editorProjectStore: EditorProjectStore): void {
	ipcMain.handle("get_editor_projects", () => {
		return editorProjectStore.list();
	});

	ipcMain.handle("save_editor_project", (_event, args: { id: string; data: string }) => {
		editorProjectStore.save(args.id, args.data);
	});

	ipcMain.handle("load_editor_project", (_event, args: { id: string }) => {
		return editorProjectStore.load(args.id);
	});

	ipcMain.handle("delete_editor_project", (_event, args: { id: string }) => {
		return editorProjectStore.delete(args.id);
	});
}
