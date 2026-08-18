import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import {
	listProjects,
	getProject,
	createProject,
	updateProject,
	deleteProject,
	type Project,
} from "../lib/projects/bridge";

interface ProjectContextValue {
	currentProject: Project | null;
	recentProjects: Project[];
	loading: boolean;
	setCurrentProject: (project: Project | null) => void;
	openProject: (id: string) => Promise<void>;
	createAndOpen: (data: { name: string; description?: string }) => Promise<Project>;
	updateCurrent: (changes: Partial<Omit<Project, "id" | "createdAt">>) => Promise<void>;
	deleteAndClose: (id: string) => Promise<boolean>;
	refreshRecent: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
	const [currentProject, setCurrentProject] = useState<Project | null>(null);
	const [recentProjects, setRecentProjects] = useState<Project[]>([]);
	const [loading, setLoading] = useState(false);

	const refreshRecent = useCallback(async () => {
		const projects = await listProjects({ limit: 20 });
		setRecentProjects(projects);
	}, []);

	useEffect(() => {
		refreshRecent();
	}, [refreshRecent]);

	const openProject = useCallback(async (id: string) => {
		setLoading(true);
		try {
			const project = await getProject(id);
			setCurrentProject(project);
		} finally {
			setLoading(false);
		}
	}, []);

	const createAndOpen = useCallback(async (data: { name: string; description?: string }) => {
		const project = await createProject(data);
		setCurrentProject(project);
		setRecentProjects((prev) => [project, ...prev]);
		return project;
	}, []);

	const updateCurrent = useCallback(async (changes: Partial<Omit<Project, "id" | "createdAt">>) => {
		if (!currentProject) return;
		const updated = await updateProject(currentProject.id, changes);
		setCurrentProject(updated);
		setRecentProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
	}, [currentProject]);

	const deleteAndClose = useCallback(async (id: string) => {
		const deleted = await deleteProject(id);
		if (deleted) {
			if (currentProject?.id === id) setCurrentProject(null);
			setRecentProjects((prev) => prev.filter((p) => p.id !== id));
		}
		return deleted;
	}, [currentProject]);

	return (
		<ProjectContext.Provider value={{
			currentProject,
			recentProjects,
			loading,
			setCurrentProject,
			openProject,
			createAndOpen,
			updateCurrent,
			deleteAndClose,
			refreshRecent,
		}}>
			{children}
		</ProjectContext.Provider>
	);
}

export function useProjectContext(): ProjectContextValue {
	const ctx = useContext(ProjectContext);
	if (!ctx) throw new Error("useProjectContext must be used within ProjectProvider");
	return ctx;
}
