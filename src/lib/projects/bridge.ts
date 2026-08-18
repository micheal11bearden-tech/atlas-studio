import { isElectron } from "../encoding/rustBridge";

export interface Project {
	id: string;
	name: string;
	description: string;
	thumbnailPath: string | null;
	tags: string[];
	beatlabStatePath: string | null;
	videoStatePath: string | null;
	imagelabStatePath: string | null;
	soundlabStatePath: string | null;
	createdAt: string;
	updatedAt: string;
}

export async function listProjects(filter?: { search?: string; limit?: number }): Promise<Project[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("projects_list", filter) as Promise<Project[]>;
}

export async function getProject(id: string): Promise<Project | null> {
	if (!isElectron()) return null;
	return window.atlas.invoke("projects_get", { id }) as Promise<Project | null>;
}

export async function createProject(data: { name: string; description?: string }): Promise<Project> {
	if (!isElectron()) throw new Error("Projects require the desktop app");
	return window.atlas.invoke("projects_create", data) as Promise<Project>;
}

export async function updateProject(
	id: string,
	changes: Partial<Omit<Project, "id" | "createdAt">>,
): Promise<Project> {
	if (!isElectron()) throw new Error("Projects require the desktop app");
	return window.atlas.invoke("projects_update", { id, changes }) as Promise<Project>;
}

export async function deleteProject(id: string): Promise<boolean> {
	if (!isElectron()) return false;
	return window.atlas.invoke("projects_delete", { id }) as Promise<boolean>;
}
