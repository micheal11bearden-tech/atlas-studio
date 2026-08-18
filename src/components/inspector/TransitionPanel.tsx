import { useState, useEffect, useRef } from "react";
import { InspectorSlider } from "../InspectorSlider";
import { TransitionPreview } from "../TransitionPreview";
import type { ClipTransition } from "../../lib/encoding/types";
import { DEFAULT_TRANSITION } from "../../lib/encoding/types";
import { TransitionDesigner } from "../transitions/TransitionDesigner";
import { createTransitionScene } from "../../lib/video/transitions/types";
import type { TransitionScene } from "../../lib/video/transitions/types";

const FRAME_W = 1920;
const FRAME_H = 1080;

function useClipFrame(
	src: string | undefined,
	mediaType: "video" | "image" | "audio" | undefined,
): HTMLCanvasElement | null {
	const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
	const srcRef = useRef(src);

	useEffect(() => {
		if (!src || !mediaType || mediaType === "audio") {
			setCanvas(null);
			return;
		}
		if (src === srcRef.current && canvas) return;
		srcRef.current = src;

		const c = document.createElement("canvas");
		c.width = FRAME_W;
		c.height = FRAME_H;
		const ctx = c.getContext("2d")!;

		if (mediaType === "image") {
			const img = new Image();
			img.crossOrigin = "anonymous";
			img.onload = () => {
				ctx.drawImage(img, 0, 0, FRAME_W, FRAME_H);
				setCanvas(c);
			};
			img.src = src;
		} else {
			const video = document.createElement("video");
			video.crossOrigin = "anonymous";
			video.muted = true;
			video.preload = "auto";
			video.onloadedmetadata = () => {
				video.currentTime = Math.min(0.5, video.duration / 2);
			};
			video.onseeked = () => {
				ctx.drawImage(video, 0, 0, FRAME_W, FRAME_H);
				setCanvas(c);
				video.src = "";
				video.load();
			};
			video.onerror = () => {
				ctx.fillStyle = "#1a1a2e";
				ctx.fillRect(0, 0, FRAME_W, FRAME_H);
				setCanvas(c);
			};
			video.src = src;
		}
	}, [src, mediaType]);

	return canvas;
}
import {
	ALL_CATEGORIES,
	CATEGORY_LABELS,
	getTransitionsByCategory,
	XFADE_MAP,
	type TransitionCategory,
	type TransitionMeta,
} from "../../lib/editor/transitions";
import {
	EASING_CATALOG,
	ALL_EASING_CATEGORIES,
	EASING_CATEGORY_LABELS,
	type EasingType,
} from "../../lib/editor/easings";
import { hasTransitionExpr } from "../../lib/editor/transitionExprs";

interface TransitionPanelProps {
	transition: ClipTransition;
	onChange: (transition: ClipTransition) => void;
	prevClipName: string;
	nextClipName: string;
	prevSrc?: string;
	nextSrc?: string;
	prevType?: "video" | "image" | "audio";
	nextType?: "video" | "image" | "audio";
	clipId?: string;
	customScene?: TransitionScene;
	onCustomSceneChange?: (scene: TransitionScene) => void;
}

const CATEGORY_ICONS: Record<TransitionCategory, string> = {
	cuts_fades: "◐",
	push_slide: "⇥",
	zoom_scale: "⊕",
	blur_motion: "≋",
	wipes: "◧",
	shape: "◎",
	stylized: "✦",
};

function TransitionCard({
	meta,
	active,
	onClick,
}: {
	meta: TransitionMeta;
	active: boolean;
	onClick: () => void;
}) {
	return (
		<button
			onClick={onClick}
			className={`shrink-0 w-20 rounded-lg border p-1.5 transition-all cursor-pointer ${
				active
					? "border-accent bg-accent/15"
					: "border-border bg-panel hover:border-accent/40"
			}`}
		>
			<div className="h-9 rounded bg-black/40 flex items-center justify-center mb-1">
				<div className="flex items-center gap-0.5">
					<div className={`w-3 h-5 rounded-sm ${active ? "bg-accent/60" : "bg-text-muted/30"}`} />
					<span className="text-[9px] text-text-muted">
						{CATEGORY_ICONS[meta.category]}
					</span>
					<div className={`w-3 h-5 rounded-sm ${active ? "bg-accent/40" : "bg-text-muted/20"}`} />
				</div>
			</div>
			<p className="text-[9px] font-medium text-text-primary truncate text-center">
				{meta.label}
			</p>
		</button>
	);
}

export function TransitionPanel({
	transition,
	onChange,
	prevClipName,
	nextClipName,
	prevSrc,
	nextSrc,
	prevType,
	nextType,
	clipId: _clipId,
	customScene: externalCustomScene,
	onCustomSceneChange,
}: TransitionPanelProps) {
	const [activeCategory, setActiveCategory] = useState<TransitionCategory>("cuts_fades");
	const [showDesigner, setShowDesigner] = useState(false);
	const [localScene, setLocalScene] = useState<TransitionScene>(() =>
		externalCustomScene ?? createTransitionScene(),
	);

	// Sync local scene when external scene changes (e.g. opening a different clip's transition)
	useEffect(() => {
		if (externalCustomScene) {
			setLocalScene(externalCustomScene);
		}
	}, [externalCustomScene]);

	const clipACanvas = useClipFrame(prevSrc, prevType);
	const clipBCanvas = useClipFrame(nextSrc, nextType);

	const categoryTransitions = getTransitionsByCategory(activeCategory);
	const hasTransition = transition.type !== "none";

	const xfadeName = hasTransition ? XFADE_MAP[transition.type] : undefined;
	const supportsEasing = xfadeName ? hasTransitionExpr(xfadeName) : false;

	return (
		<div className="bg-card rounded-lg p-3">
			<div className="flex items-center justify-between mb-3">
				<p className="text-xs font-semibold text-text-secondary">Transition</p>
				{hasTransition && (
					<button
						onClick={() => onChange({ ...DEFAULT_TRANSITION })}
						className="text-[10px] text-red-400/80 hover:text-red-400 transition-colors"
					>
						Remove
					</button>
				)}
			</div>

			{/* Clip context */}
			<div className="flex items-center gap-1.5 mb-3 px-1">
				<span className="text-[10px] text-text-muted truncate max-w-[80px]">{prevClipName}</span>
				<span className="text-[10px] text-accent">→</span>
				<span className="text-[10px] text-text-muted truncate max-w-[80px]">{nextClipName}</span>
			</div>

			{/* Transition preview */}
			{hasTransition && (
				<div className="mb-3">
					<TransitionPreview
						transitionType={transition.type}
						easing={transition.easing}
						durationMs={transition.durationMs}
						prevSrc={prevSrc}
						nextSrc={nextSrc}
						prevType={prevType}
						nextType={nextType}
					/>
				</div>
			)}

			{/* Category tabs */}
			<div className="flex gap-0.5 overflow-x-auto pb-1.5 mb-2 -mx-1 px-1">
				{ALL_CATEGORIES.map((cat) => (
					<button
						key={cat}
						onClick={() => setActiveCategory(cat)}
						className={`shrink-0 px-2 py-1 rounded text-[10px] font-medium transition-colors ${
							activeCategory === cat
								? "bg-accent text-white"
								: "bg-panel text-text-muted hover:text-text-primary"
						}`}
					>
						{CATEGORY_LABELS[cat]}
					</button>
				))}
			</div>

			{/* Transition gallery */}
			<div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 mb-3">
				{categoryTransitions.map((meta) => (
					<TransitionCard
						key={meta.type}
						meta={meta}
						active={transition.type === meta.type}
						onClick={() =>
							onChange({
								type: meta.type,
								durationMs: transition.durationMs || 500,
								easing: transition.easing,
							})
						}
					/>
				))}
			</div>

			{/* Easing */}
			{hasTransition && supportsEasing && (
				<div className="mb-3">
					<p className="text-[11px] text-text-muted mb-1.5">Easing</p>
					<select
						value={transition.easing ?? ""}
						onChange={(e) =>
							onChange({
								...transition,
								easing: (e.target.value || undefined) as EasingType | undefined,
							})
						}
						className="w-full bg-panel border border-border rounded px-2 py-1.5 text-[11px] text-text-primary appearance-none cursor-pointer"
					>
						<option value="">None (linear)</option>
						{ALL_EASING_CATEGORIES.map((cat) => (
							<optgroup key={cat} label={EASING_CATEGORY_LABELS[cat]}>
								{EASING_CATALOG.filter((e) => e.category === cat).map((e) => (
									<option key={e.type} value={e.type}>
										{e.label}
									</option>
								))}
							</optgroup>
						))}
					</select>
					{transition.easing && (
						<p className="text-[9px] text-text-tertiary mt-1">
							Eased overlap is pre-rendered for speed
						</p>
					)}
				</div>
			)}

			{/* Duration */}
			{hasTransition && (
				<InspectorSlider
					label="Duration"
					value={transition.durationMs}
					min={100}
					max={3000}
					step={50}
					defaultValue={500}
					formatValue={(v) => `${(v / 1000).toFixed(1)}s`}
					onChange={(v) => onChange({ ...transition, durationMs: v })}
				/>
			)}

			{/* Custom transition designer */}
			<button
				onClick={() => setShowDesigner(true)}
				className="w-full py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs rounded font-medium mt-2"
			>
				Design Custom Transition
			</button>

			{showDesigner && (
				<div className="fixed inset-0 bg-zinc-950" style={{ zIndex: 10000 }}>
					<TransitionDesigner
						scene={localScene}
						onSceneChange={(scene) => {
							setLocalScene(scene);
							onCustomSceneChange?.(scene);
							onChange({
								type: "custom",
								durationMs: scene.durationMs,
							});
						}}
						onClose={() => setShowDesigner(false)}
						clipA={clipACanvas ?? undefined}
						clipB={clipBCanvas ?? undefined}
					/>
				</div>
			)}
		</div>
	);
}
