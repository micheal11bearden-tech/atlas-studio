import { useEffect, useCallback, useState } from "react";
import { useImageLab } from "../hooks/useImageLab";
import { Canvas } from "../components/imagelab/Canvas";
import { LayerPanel } from "../components/imagelab/LayerPanel";
import { Inspector } from "../components/imagelab/Inspector";
import { ToolBar } from "../components/imagelab/ToolBar";
import { TemplateGallery } from "../components/imagelab/TemplateGallery";
import { ExportPanel } from "../components/imagelab/ExportPanel";
import { exportProject } from "../lib/imagelab/renderer";
import { exportImageToFile } from "../lib/imagelab/bridge";
import { sendAiRequest } from "../lib/ai/bridge";
import {
	buildGenerateImageRequest,
	buildSuggestTextRequest,
	parseGenerateImageResponse,
	parseSuggestTextResponse,
} from "../lib/imagelab/aiActions";
import {
	createImageElement,
	createShapeElement,
	createTextElement,
} from "../lib/imagelab/types";
import type { ImageLabTemplate, CanvasElement, ExportOptions } from "../lib/imagelab/types";
import { isElectron } from "../lib/encoding/rustBridge";

export function ImageLabScreen() {
	const {
		project,
		selectedElementId,
		toolMode,
		zoom,
		panOffset,

		setToolMode,
		setZoom,

		undo,
		redo,

		addElement,
		updateElement,
		deleteElement,
		duplicateElement,
		selectElement,
		moveElement,
		resizeElement,

		loadProject,
	} = useImageLab();

	const [showTemplates, setShowTemplates] = useState(false);
	const [showExport, setShowExport] = useState(false);

	const selectedElement = project.elements.find((el) => el.id === selectedElementId) ?? null;

	// ── Keyboard Shortcuts ────────────────────────────────────

	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			const el = document.activeElement;
			const tag = el?.tagName.toLowerCase();
			if (tag === "input" || tag === "textarea" || (el as HTMLElement)?.isContentEditable) return;

			if (e.ctrlKey || e.metaKey) {
				switch (e.key.toLowerCase()) {
					case "z":
						e.preventDefault();
						undo();
						return;
					case "y":
						e.preventDefault();
						redo();
						return;
					case "d":
						e.preventDefault();
						if (selectedElementId) duplicateElement(selectedElementId);
						return;
				}
			}

			if (e.key === "Delete" || e.key === "Backspace") {
				if (selectedElementId) {
					e.preventDefault();
					deleteElement(selectedElementId);
				}
			}
		}

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [undo, redo, duplicateElement, deleteElement, selectedElementId]);

	// ── Template selection ────────────────────────────────────

	const handleSelectTemplate = useCallback((template: ImageLabTemplate) => {
		loadProject({
			id: project.id,
			name: project.name,
			canvas: template.canvas,
			elements: template.elements,
			selectedElementId: null,
		});
		setShowTemplates(false);
	}, [loadProject, project.id, project.name]);

	// ── Layer reorder (toggle lock) ──────────────────────────

	const handleToggleLock = useCallback((id: string) => {
		const el = project.elements.find((e) => e.id === id);
		if (el) updateElement(id, { locked: !el.locked } as Partial<CanvasElement>);
	}, [project.elements, updateElement]);

	const handleReorder = useCallback((id: string, newZIndex: number) => {
		updateElement(id, { zIndex: newZIndex } as Partial<CanvasElement>);
	}, [updateElement]);

	// ── Export ────────────────────────────────────────────────

	const handleExport = useCallback(async (options: ExportOptions & { filename: string }) => {
		const dataUrl = await exportProject(project, {
			format: options.format,
			quality: options.quality,
		});

		if (isElectron()) {
			await exportImageToFile(dataUrl);
		} else {
			const link = document.createElement("a");
			link.download = `${options.filename}.${options.format}`;
			link.href = dataUrl;
			link.click();
		}

		setShowExport(false);
	}, [project]);

	// ── AI Handlers ──────────────────────────────────────────

	const handleAiGenerate = useCallback(async () => {
		const prompt = window.prompt("Describe the image to generate:");
		if (!prompt) return;

		const request = buildGenerateImageRequest(prompt, project.canvas.width, project.canvas.height);
		const response = await sendAiRequest(request);
		if (response.success && response.data) {
			const result = parseGenerateImageResponse(response.data);
			if (result.imageUrl) {
				addElement(createImageElement(result.imageUrl, {
					width: project.canvas.width,
					height: project.canvas.height,
					x: 0,
					y: 0,
				}));
			}
		}
	}, [project.canvas.width, project.canvas.height, addElement]);

	const handleAiGenerateText = useCallback(async () => {
		const prompt = window.prompt("Describe the text you need:");
		if (!prompt) return;

		const existingTexts = project.elements
			.filter((el) => el.type === "text")
			.map((el) => (el as { text: string }).text);

		const request = buildSuggestTextRequest(prompt, "general", existingTexts);
		const response = await sendAiRequest(request);
		if (response.success && response.data) {
			const result = parseSuggestTextResponse(response.data);
			if (result.headline) {
				addElement(createTextElement({ text: result.headline }));
			}
		}
	}, [project.elements, addElement]);

	// ── ToolBar actions ──────────────────────────────────────

	const handleAddShape = useCallback((shape: "rectangle" | "circle" | "line" | "arrow" | "star") => {
		const centerX = project.canvas.width / 2 - 100;
		const centerY = project.canvas.height / 2 - 100;
		addElement(createShapeElement({ shape, x: centerX, y: centerY }));
	}, [project.canvas.width, project.canvas.height, addElement]);

	const handleAddImage = useCallback(() => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = "image/*";
		input.onchange = () => {
			const file = input.files?.[0];
			if (!file) return;
			const reader = new FileReader();
			reader.onload = () => {
				const src = reader.result as string;
				addElement(createImageElement(src, {
					x: 50,
					y: 50,
					width: Math.min(400, project.canvas.width - 100),
					height: Math.min(300, project.canvas.height - 100),
				}));
			};
			reader.readAsDataURL(file);
		};
		input.click();
	}, [project.canvas.width, project.canvas.height, addElement]);

	// ── Zoom with scroll ─────────────────────────────────────

	useEffect(() => {
		function handleWheel(e: WheelEvent) {
			if (e.ctrlKey || e.metaKey) {
				e.preventDefault();
				const delta = e.deltaY > 0 ? -0.1 : 0.1;
				setZoom((z: number) => Math.max(0.25, Math.min(4, z + delta)));
			}
		}
		window.addEventListener("wheel", handleWheel, { passive: false });
		return () => window.removeEventListener("wheel", handleWheel);
	}, [setZoom]);

	return (
		<div className="flex flex-col h-full w-full overflow-hidden" style={{ backgroundColor: "var(--color-panel, #1e1e1e)" }}>
			{/* Toolbar + Export button */}
			<div className="flex items-center">
				<div className="flex-1">
					<ToolBar
						toolMode={toolMode}
						onToolModeChange={setToolMode}
						onAddShape={handleAddShape}
						onAddImage={handleAddImage}
						onAiGenerate={handleAiGenerate}
						onAiGenerateText={handleAiGenerateText}
					/>
				</div>
				<div className="flex items-center gap-2 px-3 py-1.5 bg-[#1a1a1a] border-b border-[#2a2a2a]">
					<button
						onClick={() => setShowTemplates((v) => !v)}
						className="px-3 py-1.5 rounded text-xs font-medium bg-white/10 hover:bg-white/15 text-white transition-colors"
					>
						Templates
					</button>
					<button
						onClick={() => setShowExport(true)}
						className="px-3 py-1.5 rounded text-xs font-medium bg-[#0078d4] text-white hover:bg-[#006cbd] transition-colors"
					>
						Export
					</button>
				</div>
			</div>

			{/* Main area */}
			<div className="flex flex-1 min-h-0 overflow-hidden">
				{/* Layer Panel */}
				<div className="w-56 flex-shrink-0 overflow-hidden" style={{ borderRight: "1px solid var(--color-border, #3e3e3e)" }}>
					<LayerPanel
						elements={project.elements}
						selectedElementId={selectedElementId}
						onSelectElement={selectElement}
						onReorder={handleReorder}
						onToggleLock={handleToggleLock}
						onDelete={deleteElement}
					/>
				</div>

				{/* Canvas */}
				<div className="flex-1 min-w-0 overflow-hidden">
					{showTemplates ? (
						<TemplateGallery
							onSelectTemplate={handleSelectTemplate}
							onClose={() => setShowTemplates(false)}
						/>
					) : (
						<Canvas
							project={project}
							selectedElementId={selectedElementId}
							zoom={zoom}
							panOffset={panOffset}
							toolMode={toolMode}
							onSelectElement={selectElement}
							onMoveElement={moveElement}
							onResizeElement={resizeElement}
							onUpdateElement={updateElement}
							onAddElement={addElement}
						/>
					)}
				</div>

				{/* Inspector */}
				<div className="w-64 flex-shrink-0 overflow-hidden" style={{ borderLeft: "1px solid var(--color-border, #3e3e3e)" }}>
					<Inspector
						element={selectedElement}
						onUpdate={updateElement}
					/>
				</div>
			</div>

			{/* Export panel modal */}
			{showExport && (
				<ExportPanel
					project={project}
					onExport={handleExport}
					onClose={() => setShowExport(false)}
				/>
			)}
		</div>
	);
}
