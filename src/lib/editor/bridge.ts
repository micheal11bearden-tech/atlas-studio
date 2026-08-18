import { isElectron } from "../encoding/rustBridge";

export interface EditorProjectMeta {
	id: string;
	name: string;
	clipCount: number;
	updatedAt: number;
}

export async function getEditorProjects(): Promise<EditorProjectMeta[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("get_editor_projects") as Promise<EditorProjectMeta[]>;
}

export async function saveEditorProject(id: string, data: string): Promise<void> {
	if (!isElectron()) return;
	await window.atlas.invoke("save_editor_project", { id, data });
}

export async function loadEditorProject(id: string): Promise<string | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("load_editor_project", { id }) as Promise<string | null>;
}

export async function deleteEditorProject(id: string): Promise<boolean> {
	if (!isElectron()) return false;
	return window.atlas.invoke("delete_editor_project", { id }) as Promise<boolean>;
}
