import { isElectron } from "../encoding/rustBridge";

export async function saveImageLabProject(id: string, data: string): Promise<void> {
	if (!isElectron()) return;
	await window.atlas.invoke("imagelab_save", { id, data });
}

export async function loadImageLabProject(id: string): Promise<string | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("imagelab_load", { id }) as Promise<string | null>;
}

export async function listImageLabProjects(): Promise<string[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("imagelab_list") as Promise<string[]>;
}

export async function deleteImageLabProject(id: string): Promise<boolean> {
	if (!isElectron()) return false;
	return window.atlas.invoke("imagelab_delete", { id }) as Promise<boolean>;
}

export async function exportImageToFile(dataUrl: string): Promise<string | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("imagelab_export_file", { dataUrl }) as Promise<string | null>;
}
