import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { BUILT_IN_PRESETS, buildPresetScene, getPresetsByCategory } from "../../lib/video/transitions/presets";
import { renderTransitionFrame } from "../../lib/video/transitions/renderer";
import type { TransitionScene } from "../../lib/video/transitions/types";

interface TransitionPresetBrowserProps {
	onApply: (scene: TransitionScene) => void;
	durationMs: number;
}

const CATEGORIES = [
	{ id: "all", label: "All" },
	{ id: "reveal", label: "Reveal" },
	{ id: "directional", label: "Directional" },
	{ id: "dynamic", label: "Dynamic" },
	{ id: "3d", label: "3D" },
	{ id: "stylized", label: "Stylized" },
];

const THUMB_W = 120;
const THUMB_H = 68;
const thumbnailCache = new Map<string, string>();

function renderThumbnail(presetId: string, durationMs: number): string | null {
	if (thumbnailCache.has(presetId)) return thumbnailCache.get(presetId)!;

	const scene = buildPresetScene(presetId, durationMs);
	if (!scene) return null;

	try {
		const canvas = new OffscreenCanvas(THUMB_W, THUMB_H);
		const ctx = canvas.getContext("2d") as unknown as CanvasRenderingContext2D;
		if (!ctx) return null;

		// Render at t=durationMs*0.5 for a mid-transition preview
		ctx.fillStyle = "#18181b";
		ctx.fillRect(0, 0, THUMB_W, THUMB_H);
		renderTransitionFrame(ctx, scene, durationMs * 0.5, null, null);

		// Draw onto a real canvas to get dataURL
		const realCanvas = document.createElement("canvas");
		realCanvas.width = THUMB_W;
		realCanvas.height = THUMB_H;
		const realCtx = realCanvas.getContext("2d");
		if (!realCtx) return null;
		realCtx.drawImage(canvas as any, 0, 0);
		const url = realCanvas.toDataURL("image/png");
		thumbnailCache.set(presetId, url);
		return url;
	} catch {
		return null;
	}
}

function PresetThumbnail({ presetId, durationMs }: { presetId: string; durationMs: number }) {
	const [src, setSrc] = useState<string | null>(null);
	const [isHovering, setIsHovering] = useState(false);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const rafRef = useRef<number>(0);
	const startTimeRef = useRef<number>(0);
	const sceneRef = useRef<TransitionScene | null>(null);
	const rendered = useRef(false);

	useEffect(() => {
		if (rendered.current) return;
		rendered.current = true;
		const url = renderThumbnail(presetId, durationMs);
		if (url) setSrc(url);
	}, [presetId, durationMs]);

	useEffect(() => {
		if (!isHovering) {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
			return;
		}

		if (!sceneRef.current) {
			sceneRef.current = buildPresetScene(presetId, durationMs) ?? null;
		}
		const scene = sceneRef.current;
		if (!scene) return;

		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		startTimeRef.current = 0;

		const tick = (timestamp: number) => {
			if (startTimeRef.current === 0) startTimeRef.current = timestamp;
			const elapsed = timestamp - startTimeRef.current;
			const timeMs = elapsed % durationMs;

			ctx.clearRect(0, 0, THUMB_W, THUMB_H);
			ctx.fillStyle = "#18181b";
			ctx.fillRect(0, 0, THUMB_W, THUMB_H);
			renderTransitionFrame(ctx, scene, timeMs, null, null);

			rafRef.current = requestAnimationFrame(tick);
		};

		rafRef.current = requestAnimationFrame(tick);

		return () => {
			if (rafRef.current) cancelAnimationFrame(rafRef.current);
		};
	}, [isHovering, presetId, durationMs]);

	if (!src) {
		return (
			<div className="w-full aspect-video bg-zinc-900 rounded flex items-center justify-center">
				<svg viewBox="0 0 16 16" className="w-4 h-4 text-zinc-700" fill="none" stroke="currentColor" strokeWidth="1.5">
					<rect x="2" y="2" width="12" height="12" rx="2" />
					<path d="M5 11L8 7L11 11" />
				</svg>
			</div>
		);
	}

	return (
		<div
			className="relative w-full aspect-video"
			onMouseEnter={() => setIsHovering(true)}
			onMouseLeave={() => setIsHovering(false)}
		>
			<img
				src={src}
				alt=""
				className={`w-full h-full bg-zinc-900 rounded object-cover ${isHovering ? "invisible" : ""}`}
			/>
			<canvas
				ref={canvasRef}
				width={THUMB_W}
				height={THUMB_H}
				className={`absolute inset-0 w-full h-full rounded ${isHovering ? "" : "invisible"}`}
			/>
			{isHovering && (
				<div className="absolute bottom-0.5 right-0.5 bg-black/70 rounded px-1 text-[8px] text-zinc-400">
					▶
				</div>
			)}
		</div>
	);
}

export function TransitionPresetBrowser({
	onApply,
	durationMs,
}: TransitionPresetBrowserProps) {
	const [selectedCategory, setSelectedCategory] = useState("all");
	const [searchQuery, setSearchQuery] = useState("");

	const filtered = useMemo(() => {
		let presets = selectedCategory === "all"
			? BUILT_IN_PRESETS
			: getPresetsByCategory(selectedCategory);

		if (searchQuery) {
			const q = searchQuery.toLowerCase();
			presets = presets.filter((p) => p.label.toLowerCase().includes(q));
		}

		return presets;
	}, [selectedCategory, searchQuery]);

	const handleApply = useCallback((presetId: string) => {
		const scene = buildPresetScene(presetId, durationMs);
		if (scene) onApply(scene);
	}, [durationMs, onApply]);

	return (
		<div className="flex flex-col h-full">
			<div className="px-3 py-2 border-b border-zinc-800">
				<input
					type="text"
					placeholder="Search presets..."
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600"
				/>
			</div>

			<div className="flex gap-1 px-3 py-2 border-b border-zinc-800 overflow-x-auto">
				{CATEGORIES.map((cat) => (
					<button
						key={cat.id}
						onClick={() => setSelectedCategory(cat.id)}
						className={`px-2.5 py-1 text-xs rounded whitespace-nowrap ${
							selectedCategory === cat.id
								? "bg-blue-600 text-white"
								: "bg-zinc-800 text-zinc-400 hover:text-white"
						}`}
					>
						{cat.label}
					</button>
				))}
			</div>

			<div className="flex-1 overflow-y-auto p-3">
				<div className="grid grid-cols-2 gap-2">
					{filtered.map((preset) => (
						<button
							key={preset.id}
							onClick={() => handleApply(preset.id)}
							className="flex flex-col items-center gap-1 p-2 bg-zinc-800/50 hover:bg-zinc-800 rounded-lg text-center group"
						>
							<PresetThumbnail presetId={preset.id} durationMs={durationMs} />
							<span className="text-[10px] text-zinc-400 group-hover:text-zinc-200 truncate w-full">
								{preset.label}
							</span>
						</button>
					))}
				</div>
				{filtered.length === 0 && (
					<p className="text-xs text-zinc-600 text-center py-8">No presets found.</p>
				)}
			</div>
		</div>
	);
}
