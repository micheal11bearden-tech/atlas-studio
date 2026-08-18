import type { IpcMain } from "electron";
import type { ProjectStore, Project } from "../projects/projectStore";

export function register(ipcMain: IpcMain, projectStore: ProjectStore): void {
	ipcMain.handle("projects_list", (
		_event,
		args?: { search?: string; limit?: number },
	) => {
		return projectStore.list(args);
	});

	ipcMain.handle("projects_get", (
		_event,
		args: { id: string },
	) => {
		return projectStore.get(args.id);
	});

	ipcMain.handle("projects_create", (
		_event,
		args: { name: string; description?: string },
	) => {
		return projectStore.create(args);
	});

	ipcMain.handle("projects_update", (
		_event,
		args: { id: string; changes: Partial<Omit<Project, "id" | "createdAt">> },
	) => {
		return projectStore.update(args.id, args.changes);
	});

	ipcMain.handle("projects_delete", (
		_event,
		args: { id: string },
	) => {
		return projectStore.delete(args.id);
	});
}
