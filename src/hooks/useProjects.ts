import { useState, useCallback } from "react";
import {
	listProjects,
	createProject,
	updateProject,
	deleteProject,
	type Project,
} from "../lib/projects/bridge";

export function useProjects() {
	const [projects, setProjects] = useState<Project[]>([]);
	const [loading, setLoading] = useState(false);

	const refresh = useCallback(async (filter?: { search?: string; limit?: number }) => {
		setLoading(true);
		try {
			const result = await listProjects(filter);
			setProjects(result);
		} finally {
			setLoading(false);
		}
	}, []);

	const create = useCallback(async (data: { name: string; description?: string }) => {
		const project = await createProject(data);
		setProjects((prev) => [project, ...prev]);
		return project;
	}, []);

	const update = useCallback(async (id: string, changes: Partial<Omit<Project, "id" | "createdAt">>) => {
		const updated = await updateProject(id, changes);
		setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
		return updated;
	}, []);

	const remove = useCallback(async (id: string) => {
		const deleted = await deleteProject(id);
		if (deleted) {
			setProjects((prev) => prev.filter((p) => p.id !== id));
		}
		return deleted;
	}, []);

	return { projects, loading, refresh, create, update, remove };
}
