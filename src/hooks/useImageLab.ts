import { useState, useRef, useCallback } from "react";
import {
	createProject,
	CANVAS_PRESETS,
	type ImageLabProject,
	type CanvasConfig,
	type CanvasElement,
	type CanvasPreset,
} from "../lib/imagelab/types";

const MAX_UNDO = 50;

export type ToolMode = "select" | "text" | "shape" | "image";

interface Snapshot {
	elements: CanvasElement[];
	selectedElementId: string | null;
}

function cloneElements(elements: CanvasElement[]): CanvasElement[] {
	return elements.map((el) => ({ ...el }));
}

export function useImageLab() {
	const [project, setProject] = useState<ImageLabProject>(() => createProject("Untitled"));
	const [toolMode, setToolMode] = useState<ToolMode>("select");
	const [zoom, setZoom] = useState(1);
	const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

	const undoStack = useRef<Snapshot[]>([]);
	const redoStack = useRef<Snapshot[]>([]);

	const canUndo = undoStack.current.length > 0;
	const canRedo = redoStack.current.length > 0;

	const pushUndo = useCallback(() => {
		undoStack.current.push({
			elements: cloneElements(project.elements),
			selectedElementId: project.selectedElementId,
		});
		if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
		redoStack.current = [];
	}, [project.elements, project.selectedElementId]);

	const undo = useCallback(() => {
		const snap = undoStack.current.pop();
		if (!snap) return;
		redoStack.current.push({
			elements: cloneElements(project.elements),
			selectedElementId: project.selectedElementId,
		});
		setProject((prev) => ({
			...prev,
			elements: snap.elements,
			selectedElementId: snap.selectedElementId,
		}));
	}, [project.elements, project.selectedElementId]);

	const redo = useCallback(() => {
		const snap = redoStack.current.pop();
		if (!snap) return;
		undoStack.current.push({
			elements: cloneElements(project.elements),
			selectedElementId: project.selectedElementId,
		});
		setProject((prev) => ({
			...prev,
			elements: snap.elements,
			selectedElementId: snap.selectedElementId,
		}));
	}, [project.elements, project.selectedElementId]);

	// ── Element CRUD ──────────────────────────────────────────

	const addElement = useCallback((element: CanvasElement) => {
		pushUndo();
		setProject((prev) => ({
			...prev,
			elements: [...prev.elements, element],
			selectedElementId: element.id,
		}));
	}, [pushUndo]);

	const updateElement = useCallback((id: string, changes: Partial<CanvasElement>) => {
		pushUndo();
		setProject((prev) => ({
			...prev,
			elements: prev.elements.map((el) =>
				el.id === id ? ({ ...el, ...changes } as CanvasElement) : el,
			),
		}));
	}, [pushUndo]);

	const deleteElement = useCallback((id: string) => {
		pushUndo();
		setProject((prev) => ({
			...prev,
			elements: prev.elements.filter((el) => el.id !== id),
			selectedElementId: prev.selectedElementId === id ? null : prev.selectedElementId,
		}));
	}, [pushUndo]);

	const duplicateElement = useCallback((id: string) => {
		pushUndo();
		setProject((prev) => {
			const source = prev.elements.find((el) => el.id === id);
			if (!source) return prev;
			const clone: CanvasElement = {
				...source,
				id: `${source.id}-dup-${Date.now()}`,
				x: source.x + 20,
				y: source.y + 20,
			};
			return {
				...prev,
				elements: [...prev.elements, clone],
				selectedElementId: clone.id,
			};
		});
	}, [pushUndo]);

	const selectElement = useCallback((id: string | null) => {
		setProject((prev) => ({
			...prev,
			selectedElementId: id,
		}));
	}, []);

	const moveElement = useCallback((id: string, x: number, y: number) => {
		setProject((prev) => ({
			...prev,
			elements: prev.elements.map((el) =>
				el.id === id ? { ...el, x, y } : el,
			),
		}));
	}, []);

	const resizeElement = useCallback((id: string, width: number, height: number) => {
		setProject((prev) => ({
			...prev,
			elements: prev.elements.map((el) =>
				el.id === id ? { ...el, width, height } : el,
			),
		}));
	}, []);

	// ── Canvas config ─────────────────────────────────────────

	const setCanvasConfig = useCallback((config: Partial<CanvasConfig>) => {
		setProject((prev) => ({
			...prev,
			canvas: { ...prev.canvas, ...config },
		}));
	}, []);

	const setCanvasPreset = useCallback((preset: CanvasPreset) => {
		const dims = CANVAS_PRESETS[preset];
		setProject((prev) => ({
			...prev,
			canvas: { ...prev.canvas, ...dims },
		}));
	}, []);

	// ── Layer ordering ────────────────────────────────────────

	const bringToFront = useCallback((id: string) => {
		pushUndo();
		setProject((prev) => {
			const maxZ = Math.max(...prev.elements.map((el) => el.zIndex), 0);
			return {
				...prev,
				elements: prev.elements.map((el) =>
					el.id === id ? { ...el, zIndex: maxZ + 1 } : el,
				),
			};
		});
	}, [pushUndo]);

	const sendToBack = useCallback((id: string) => {
		pushUndo();
		setProject((prev) => {
			const minZ = Math.min(...prev.elements.map((el) => el.zIndex), 0);
			return {
				...prev,
				elements: prev.elements.map((el) =>
					el.id === id ? { ...el, zIndex: minZ - 1 } : el,
				),
			};
		});
	}, [pushUndo]);

	const bringForward = useCallback((id: string) => {
		pushUndo();
		setProject((prev) => {
			const el = prev.elements.find((e) => e.id === id);
			if (!el) return prev;
			const above = prev.elements
				.filter((e) => e.zIndex > el.zIndex)
				.sort((a, b) => a.zIndex - b.zIndex);
			if (above.length === 0) return prev;
			const nextZ = above[0].zIndex;
			return {
				...prev,
				elements: prev.elements.map((e) => {
					if (e.id === id) return { ...e, zIndex: nextZ };
					if (e.id === above[0].id) return { ...e, zIndex: el.zIndex };
					return e;
				}),
			};
		});
	}, [pushUndo]);

	const sendBackward = useCallback((id: string) => {
		pushUndo();
		setProject((prev) => {
			const el = prev.elements.find((e) => e.id === id);
			if (!el) return prev;
			const below = prev.elements
				.filter((e) => e.zIndex < el.zIndex)
				.sort((a, b) => b.zIndex - a.zIndex);
			if (below.length === 0) return prev;
			const prevZ = below[0].zIndex;
			return {
				...prev,
				elements: prev.elements.map((e) => {
					if (e.id === id) return { ...e, zIndex: prevZ };
					if (e.id === below[0].id) return { ...e, zIndex: el.zIndex };
					return e;
				}),
			};
		});
	}, [pushUndo]);

	// ── Project management ────────────────────────────────────

	const loadProject = useCallback((proj: ImageLabProject) => {
		undoStack.current = [];
		redoStack.current = [];
		setProject(proj);
	}, []);

	const newProject = useCallback((name: string, preset?: CanvasPreset) => {
		undoStack.current = [];
		redoStack.current = [];
		setProject(createProject(name, preset));
	}, []);

	return {
		project,
		selectedElementId: project.selectedElementId,
		toolMode,
		zoom,
		panOffset,
		canUndo,
		canRedo,

		setToolMode,
		setZoom,
		setPanOffset,

		undo,
		redo,

		addElement,
		updateElement,
		deleteElement,
		duplicateElement,
		selectElement,
		moveElement,
		resizeElement,

		setCanvasConfig,
		setCanvasPreset,

		bringToFront,
		sendToBack,
		bringForward,
		sendBackward,

		loadProject,
		newProject,
	};
}
