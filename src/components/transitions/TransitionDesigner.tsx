import { useState, useCallback, useEffect, useRef } from "react";
import type { TransitionScene } from "../../lib/video/transitions/types";
import { removeNode } from "../../lib/video/transitions/sceneGraph";
import { serializeTransition, deserializeTransition } from "../../lib/video/transitions/library";
import { useHistory } from "../../hooks/useHistory";
import { TransitionCanvas } from "./TransitionCanvas";
import { TransitionLayerPanel } from "./TransitionLayerPanel";
import { TransitionTimeline } from "./TransitionTimeline";
import { TransitionToolbar } from "./TransitionToolbar";
import { TransitionEdgePanel } from "./TransitionEdgePanel";
import { TransitionParticlePanel } from "./TransitionParticlePanel";
import { Transition3DPanel } from "./Transition3DPanel";
import { TransitionAiPanel } from "./TransitionAiPanel";
import { TransitionPresetBrowser } from "./TransitionPresetBrowser";
import { TransitionBehaviorPanel } from "./TransitionBehaviorPanel";
import { TransitionNodeGraph } from "./TransitionNodeGraph";
import { TransitionMarketplace } from "./TransitionMarketplace";

interface TransitionDesignerProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	onClose: () => void;
	clipA?: CanvasImageSource;
	clipB?: CanvasImageSource;
}

type DrawTool = "select" | "pen" | "freehand" | "rectangle" | "circle" | "star" | "polygon" | "text";
type InspectorTab = "edge" | "particle" | "3d" | "behaviors" | "ai" | "presets";

const LIBRARY_KEY = "atlas-transition-library";

interface SavedLibrary {
	entries: { name: string; json: string; savedAt: string }[];
}

function loadLibrary(): SavedLibrary {
	try {
		const raw = localStorage.getItem(LIBRARY_KEY);
		if (raw) return JSON.parse(raw);
	} catch { /* ignore */ }
	return { entries: [] };
}

function saveToLibrary(scene: TransitionScene): void {
	const lib = loadLibrary();
	const existing = lib.entries.findIndex((e) => e.name === scene.name);
	const entry = {
		name: scene.name,
		json: serializeTransition(scene),
		savedAt: new Date().toISOString(),
	};
	if (existing >= 0) {
		lib.entries[existing] = entry;
	} else {
		lib.entries.push(entry);
	}
	localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
}

export function TransitionDesigner({
	scene,
	onSceneChange,
	onClose,
	clipA,
	clipB,
}: TransitionDesignerProps) {
	const {
		state: internalScene,
		setState: setInternalScene,
		undo,
		redo,
		canUndo,
		canRedo,
	} = useHistory<TransitionScene>(scene);

	const handleSceneChange = useCallback((next: TransitionScene) => {
		setInternalScene(next);
		onSceneChange(next);
	}, [setInternalScene, onSceneChange]);

	const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
	const [activeTool, setActiveTool] = useState<DrawTool>("select");
	const [inspectorTab, setInspectorTab] = useState<InspectorTab>("edge");
	const [previewTimeMs, setPreviewTimeMs] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);
	const [playbackMode, setPlaybackMode] = useState<"loop" | "ping-pong" | "once">("loop");
	const playbackDirectionRef = useRef<1 | -1>(1);
	const [showLoadModal, setShowLoadModal] = useState(false);
	const [viewMode, setViewMode] = useState<"layers" | "nodes">("layers");
	const [showMarketplace, setShowMarketplace] = useState(false);

	const prevTimeRef = useRef<number>(0);

	useEffect(() => {
		if (!isPlaying) return;
		let rafId: number;
		const tick = (timestamp: number) => {
			if (prevTimeRef.current === 0) prevTimeRef.current = timestamp;
			const delta = timestamp - prevTimeRef.current;
			prevTimeRef.current = timestamp;
			setPreviewTimeMs((prev) => {
				const next = prev + delta * playbackDirectionRef.current;
				if (playbackMode === "loop") {
					return next >= internalScene.durationMs ? 0 : next < 0 ? internalScene.durationMs : next;
				} else if (playbackMode === "ping-pong") {
					if (next >= internalScene.durationMs) {
						playbackDirectionRef.current = -1;
						return internalScene.durationMs;
					} else if (next <= 0) {
						playbackDirectionRef.current = 1;
						return 0;
					}
					return next;
				} else {
					if (next >= internalScene.durationMs) {
						setIsPlaying(false);
						return internalScene.durationMs;
					}
					return next;
				}
			});
			rafId = requestAnimationFrame(tick);
		};
		prevTimeRef.current = 0;
		playbackDirectionRef.current = 1;
		rafId = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(rafId);
	}, [isPlaying, internalScene.durationMs, playbackMode]);

	useEffect(() => {
		onSceneChange(internalScene);
	}, [internalScene]);

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

			if (e.ctrlKey || e.metaKey) {
				if (e.key === "z") {
					e.preventDefault();
					undo();
				} else if (e.key === "y") {
					e.preventDefault();
					redo();
				}
				return;
			}

			switch (e.key) {
				case "v": case "V": setActiveTool("select"); break;
				case "p": case "P": setActiveTool("pen"); break;
				case "f": case "F": setActiveTool("freehand"); break;
				case "r": case "R": setActiveTool("rectangle"); break;
				case "c": case "C": setActiveTool("circle"); break;
				case "s": case "S": setActiveTool("star"); break;
				case "o": case "O": setActiveTool("polygon"); break;
				case "t": case "T": setActiveTool("text"); break;
				case " ":
					e.preventDefault();
					setIsPlaying((prev) => !prev);
					break;
				case "Delete":
				case "Backspace":
					if (selectedNodeId) {
						handleSceneChange(removeNode(internalScene, selectedNodeId));
						setSelectedNodeId(null);
					}
					break;
				case "Escape":
					onClose();
					break;
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [undo, redo, selectedNodeId, internalScene, handleSceneChange, onClose]);

	const handleNodeSelect = useCallback((nodeId: string | null) => {
		setSelectedNodeId(nodeId);
	}, []);

	const handleRevealChange = useCallback((reveal: TransitionScene["reveal"]) => {
		handleSceneChange({ ...internalScene, reveal });
	}, [internalScene, handleSceneChange]);

	const handleSave = useCallback(() => {
		saveToLibrary(internalScene);
	}, [internalScene]);

	const handleLoad = useCallback(() => {
		setShowLoadModal(true);
	}, []);

	const handleLoadEntry = useCallback((json: string) => {
		try {
			const loaded = deserializeTransition(json);
			handleSceneChange(loaded);
			setShowLoadModal(false);
		} catch (err) {
			console.error("Failed to load transition:", err);
		}
	}, [handleSceneChange]);

	const handleDeleteEntry = useCallback((name: string) => {
		const lib = loadLibrary();
		lib.entries = lib.entries.filter((e) => e.name !== name);
		localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
	}, []);

	return (
		<div className="flex flex-col h-full bg-zinc-950 text-zinc-200">
			<TransitionToolbar
				activeTool={activeTool}
				onToolChange={setActiveTool}
				onClose={onClose}
				sceneName={internalScene.name}
				onUndo={undo}
				onRedo={redo}
				canUndo={canUndo}
				canRedo={canRedo}
				reveal={internalScene.reveal}
				onRevealChange={handleRevealChange}
				onSave={handleSave}
				onLoad={handleLoad}
				onMarketplace={() => setShowMarketplace(true)}
			/>

			<div className="flex flex-1 min-h-0">
				<div className="flex flex-col border-r border-zinc-800">
					<div className="flex border-b border-zinc-800">
						<button
							onClick={() => setViewMode("layers")}
							className={`px-3 py-1.5 text-[10px] uppercase tracking-wider ${viewMode === "layers" ? "text-white bg-zinc-800" : "text-zinc-500 hover:text-zinc-300"}`}
						>
							Layers
						</button>
						<button
							onClick={() => setViewMode("nodes")}
							className={`px-3 py-1.5 text-[10px] uppercase tracking-wider ${viewMode === "nodes" ? "text-white bg-zinc-800" : "text-zinc-500 hover:text-zinc-300"}`}
						>
							Nodes
						</button>
					</div>
					{viewMode === "layers" ? (
						<TransitionLayerPanel
							scene={internalScene}
							selectedNodeId={selectedNodeId}
							onSelectNode={handleNodeSelect}
							onSceneChange={handleSceneChange}
						/>
					) : (
						<div className="w-64 h-full">
							<TransitionNodeGraph
								scene={internalScene}
								selectedNodeId={selectedNodeId}
								onSelectNode={handleNodeSelect}
								onSceneChange={handleSceneChange}
							/>
						</div>
					)}
				</div>

				<div className="flex-1 flex flex-col min-w-0">
					<TransitionCanvas
						scene={internalScene}
						onSceneChange={handleSceneChange}
						activeTool={activeTool}
						selectedNodeId={selectedNodeId}
						onSelectNode={handleNodeSelect}
						timeMs={previewTimeMs}
						clipA={clipA ?? null}
						clipB={clipB ?? null}
					/>
				</div>

				<div className="w-72 border-l border-zinc-800 flex flex-col">
					<div className="flex border-b border-zinc-800">
						{(["edge", "particle", "3d", "behaviors", "ai", "presets"] as const).map((tab) => (
							<button
								key={tab}
								onClick={() => setInspectorTab(tab)}
								className={`flex-1 px-2 py-2 text-xs uppercase tracking-wider ${
									inspectorTab === tab
										? "text-white border-b-2 border-blue-500"
										: "text-zinc-500 hover:text-zinc-300"
								}`}
							>
								{tab === "3d" ? "3D" : tab === "ai" ? "AI" : tab === "behaviors" ? "Bhvr" : tab}
							</button>
						))}
					</div>
					<div className="flex-1 overflow-y-auto p-3">
						{inspectorTab === "edge" && (
							<TransitionEdgePanel
								scene={internalScene}
								selectedNodeId={selectedNodeId}
								onSceneChange={handleSceneChange}
							/>
						)}
						{inspectorTab === "particle" && (
							<TransitionParticlePanel
								scene={internalScene}
								selectedNodeId={selectedNodeId}
								onSceneChange={handleSceneChange}
							/>
						)}
						{inspectorTab === "3d" && (
							<Transition3DPanel
								scene={internalScene}
								selectedNodeId={selectedNodeId}
								onSceneChange={handleSceneChange}
							/>
						)}
						{inspectorTab === "behaviors" && (
							<TransitionBehaviorPanel
								scene={internalScene}
								selectedNodeId={selectedNodeId}
								onSceneChange={handleSceneChange}
							/>
						)}
						{inspectorTab === "ai" && (
							<TransitionAiPanel
								scene={internalScene}
								onSceneChange={handleSceneChange}
							/>
						)}
						{inspectorTab === "presets" && (
							<TransitionPresetBrowser
								onApply={handleSceneChange}
								durationMs={internalScene.durationMs}
							/>
						)}
					</div>
				</div>
			</div>

			<TransitionTimeline
				scene={internalScene}
				onSceneChange={handleSceneChange}
				selectedNodeId={selectedNodeId}
				timeMs={previewTimeMs}
				onTimeChange={setPreviewTimeMs}
				isPlaying={isPlaying}
				onPlayPauseToggle={() => setIsPlaying(!isPlaying)}
				playbackMode={playbackMode}
				onPlaybackModeChange={setPlaybackMode}
			/>

			{/* Load modal */}
			{showLoadModal && (
				<div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
					<div className="bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl w-[480px] max-h-[400px] flex flex-col">
						<div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
							<span className="text-sm font-medium">Load Transition</span>
							<button
								onClick={() => setShowLoadModal(false)}
								className="text-zinc-500 hover:text-zinc-300 text-sm"
							>
								Close
							</button>
						</div>
						<div className="flex-1 overflow-y-auto p-4">
							{(() => {
								const lib = loadLibrary();
								if (lib.entries.length === 0) {
									return (
										<p className="text-zinc-500 text-sm text-center py-8">
											No saved transitions yet. Create and save one first.
										</p>
									);
								}
								return lib.entries.map((entry) => (
									<div
										key={entry.name}
										className="flex items-center gap-3 px-3 py-2 hover:bg-zinc-800 rounded cursor-pointer group"
										onClick={() => handleLoadEntry(entry.json)}
									>
										<div className="flex-1">
											<span className="text-sm text-zinc-200">{entry.name}</span>
											<span className="text-xs text-zinc-500 ml-2">
												{new Date(entry.savedAt).toLocaleDateString()}
											</span>
										</div>
										<button
											onClick={(e) => {
												e.stopPropagation();
												handleDeleteEntry(entry.name);
											}}
											className="text-xs text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100"
										>
											Delete
										</button>
									</div>
								));
							})()}
						</div>
					</div>
				</div>
			)}

			{showMarketplace && (
				<TransitionMarketplace
					scene={internalScene}
					onApply={(s) => {
						handleSceneChange(s);
						setShowMarketplace(false);
					}}
					onClose={() => setShowMarketplace(false)}
				/>
			)}
		</div>
	);
}
