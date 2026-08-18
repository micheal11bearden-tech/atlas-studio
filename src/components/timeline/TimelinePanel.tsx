import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import type { MediaItem } from "../MediaPool";
import type { Timeline, ClipTrim, ClipTransition, TimelineClipInstance } from "../../lib/encoding/types";
import { formatTimecode } from "../../lib/editor/timecode";
import { computeClipLayouts } from "./timelineLayout";
import { TimelineRuler } from "./TimelineRuler";
import { TimelinePlayhead } from "./TimelinePlayhead";
import { TimelineClipBlock } from "./TimelineClipBlock";
import { TimelineTransitionGap } from "./TimelineTransitionGap";

interface TimelinePanelProps {
	timelineClips: TimelineClipInstance[];
	timeline: Timeline;
	mediaItems: MediaItem[];
	clipDurations: Record<string, number>;
	clipTransitions: Record<string, ClipTransition>;
	selectedClipId: string | null;
	selectedTransitionId: string | null;
	onSelectClip: (id: string | null) => void;
	onSelectTransition: (id: string | null) => void;
	onTrimChange: (clipId: string, trim: ClipTrim) => void;
	onSplitClip: (clipId: string, splitAtSec: number) => void;
	onDuplicateClip: (clipId: string) => void;
	onRemoveClip: (clipId: string) => void;
	onMoveClip: (fromIndex: number, toIndex: number) => void;
	currentTimeMs: number;
	getTimeSec?: () => number;
	onSeek: (timeMs: number) => void;
	isPlaying: boolean;
	onPlayPause: () => void;
	razorMode: boolean;
	onRazorModeToggle: () => void;
}

const TRACK_HEIGHT = 80;
const RULER_HEIGHT = 24;
const MIN_ZOOM = 10;
const MAX_ZOOM = 500;
const DEFAULT_ZOOM = 100;

interface TrimDragState {
	clipId: string;
	edge: "left" | "right";
	startMouseX: number;
	originalTrim: ClipTrim;
	currentTrim: ClipTrim;
	maxDuration: number;
	speed: number;
}

export function TimelinePanel({
	timelineClips,
	timeline,
	mediaItems,
	clipDurations,
	clipTransitions,
	selectedClipId,
	selectedTransitionId,
	onSelectClip,
	onSelectTransition,
	onTrimChange,
	onSplitClip,
	onDuplicateClip,
	onRemoveClip,
	onMoveClip,
	currentTimeMs,
	getTimeSec,
	onSeek,
	isPlaying,
	onPlayPause,
	razorMode,
	onRazorModeToggle,
}: TimelinePanelProps) {
	const [zoom, setZoom] = useState(DEFAULT_ZOOM);
	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const [scrollLeft, setScrollLeft] = useState(0);
	const [containerWidth, setContainerWidth] = useState(800);
	const [trimDrag, setTrimDrag] = useState<TrimDragState | null>(null);
	const [moveDrag, setMoveDrag] = useState<{ clipId: string; fromIndex: number } | null>(null);

	const layouts = useMemo(
		() => computeClipLayouts(timelineClips, timeline, mediaItems, zoom),
		[timelineClips, timeline, mediaItems, zoom],
	);

	const totalWidthPx = Math.max(timeline.durationSeconds * zoom + 100, containerWidth);

	useEffect(() => {
		const el = scrollContainerRef.current;
		if (!el) return;
		const obs = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (entry) setContainerWidth(entry.contentRect.width);
		});
		obs.observe(el);
		return () => obs.disconnect();
	}, []);

	useEffect(() => {
		const el = scrollContainerRef.current;
		if (!el) return;
		const handler = () => setScrollLeft(el.scrollLeft);
		el.addEventListener("scroll", handler, { passive: true });
		return () => el.removeEventListener("scroll", handler);
	}, []);

	const handleWheel = useCallback((e: React.WheelEvent) => {
		if (!e.ctrlKey) return;
		e.preventDefault();
		const el = scrollContainerRef.current;
		if (!el) return;

		const rect = el.getBoundingClientRect();
		const mouseX = e.clientX - rect.left;
		const timeBefore = (mouseX + el.scrollLeft) / zoom;

		const delta = e.deltaY > 0 ? -10 : 10;
		const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + delta));
		setZoom(newZoom);

		requestAnimationFrame(() => {
			el.scrollLeft = timeBefore * newZoom - mouseX;
		});
	}, [zoom]);

	const handleTrimDragStart = useCallback((clipId: string, edge: "left" | "right", startX: number) => {
		const clip = timelineClips.find((c) => c.id === clipId);
		if (!clip) return;
		const maxDur = clipDurations[clip.mediaItemId] ?? clip.trim.outPoint;
		setTrimDrag({
			clipId,
			edge,
			startMouseX: startX,
			originalTrim: { ...clip.trim },
			currentTrim: { ...clip.trim },
			maxDuration: maxDur,
			speed: clip.effects.speed,
		});
	}, [timelineClips, clipDurations]);

	useEffect(() => {
		if (!trimDrag) return;

		const onMove = (e: MouseEvent) => {
			const deltaPx = e.clientX - trimDrag.startMouseX;
			const deltaSec = (deltaPx / zoom) * trimDrag.speed;
			const minFrame = 1 / 30;

			let newTrim: ClipTrim;
			if (trimDrag.edge === "left") {
				const newIn = Math.max(0, Math.min(
					trimDrag.originalTrim.inPoint + deltaSec,
					trimDrag.originalTrim.outPoint - minFrame,
				));
				newTrim = { inPoint: newIn, outPoint: trimDrag.originalTrim.outPoint };
			} else {
				const newOut = Math.max(
					trimDrag.originalTrim.inPoint + minFrame,
					Math.min(trimDrag.originalTrim.outPoint + deltaSec, trimDrag.maxDuration),
				);
				newTrim = { inPoint: trimDrag.originalTrim.inPoint, outPoint: newOut };
			}
			setTrimDrag((prev) => prev ? { ...prev, currentTrim: newTrim } : null);
		};

		const onUp = () => {
			onTrimChange(trimDrag.clipId, trimDrag.currentTrim);
			setTrimDrag(null);
		};

		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onUp);
		return () => {
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onUp);
		};
	}, [trimDrag, zoom, onTrimChange]);

	const handleMoveDragStart = useCallback((clipId: string, fromIndex: number, _startX: number) => {
		setMoveDrag({ clipId, fromIndex });
	}, []);

	const handleMoveDrop = useCallback((toIndex: number) => {
		if (moveDrag && moveDrag.fromIndex !== toIndex) {
			onMoveClip(moveDrag.fromIndex, toIndex);
		}
		setMoveDrag(null);
	}, [moveDrag, onMoveClip]);

	const totalDurationMs = timeline.durationSeconds * 1000;

	return (
		<div className="border-t border-border bg-panel-elevated/30 flex flex-col" style={{ height: 220 }}>
			{/* Toolbar */}
			<div className="flex items-center justify-between px-4 py-1.5 shrink-0 border-b border-border/50 gap-2 min-h-[36px]">
				<div className="flex items-center gap-2 shrink-0">
					<p className="text-[10px] uppercase tracking-widest text-slate-hint font-semibold">Timeline</p>
					<button
						onClick={onRazorModeToggle}
						className={`w-7 h-7 rounded text-xs flex items-center justify-center transition-colors ${
							razorMode
								? "bg-accent text-white"
								: "bg-card hover:bg-border"
						}`}
						title={razorMode ? "Razor mode (active)" : "Razor tool"}
					>
						✂
					</button>
				</div>

				<div className="flex items-center gap-2 shrink-0">
					{/* Zoom */}
					<div className="flex items-center gap-1">
						<button
							onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 10))}
							className="w-5 h-5 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
						>
							−
						</button>
						<input
							type="range"
							min={MIN_ZOOM}
							max={MAX_ZOOM}
							value={zoom}
							onChange={(e) => setZoom(Number(e.target.value))}
							className="w-14 h-1 accent-accent"
						/>
						<button
							onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 10))}
							className="w-5 h-5 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
						>
							+
						</button>
					</div>

					{/* Timecode display */}
					<span className="text-[10px] text-text-primary font-mono bg-panel px-1.5 py-0.5 rounded border border-border text-center">
						{formatTimecode(currentTimeMs, 30)}
					</span>

					{/* Transport */}
					<div className="flex gap-0.5">
						<button
							onClick={() => onSeek(0)}
							className="w-6 h-6 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
							title="Go to start"
						>
							⏮
						</button>
						<button
							onClick={() => onSeek(Math.max(0, currentTimeMs - 5000))}
							className="w-6 h-6 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
							title="Back 5s"
						>
							⏪
						</button>
						<button
							onClick={onPlayPause}
							className="w-6 h-6 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
							title={isPlaying ? "Pause" : "Play"}
						>
							{isPlaying ? "⏸" : "▶"}
						</button>
						<button
							onClick={() => onSeek(Math.min(totalDurationMs, currentTimeMs + 5000))}
							className="w-6 h-6 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
							title="Forward 5s"
						>
							⏩
						</button>
						<button
							onClick={() => onSeek(totalDurationMs)}
							className="w-6 h-6 rounded bg-card hover:bg-border text-[10px] flex items-center justify-center transition-colors"
							title="Go to end"
						>
							⏭
						</button>
					</div>
				</div>
			</div>

			{/* Scrollable timeline area */}
			{timelineClips.length > 0 ? (
				<div
					ref={scrollContainerRef}
					className="flex-1 overflow-x-auto overflow-y-hidden relative"
					onWheel={handleWheel}
				>
					<div className="relative" style={{ width: totalWidthPx, height: "100%" }}>
						{/* Ruler */}
						<TimelineRuler
							widthPx={totalWidthPx}
							zoom={zoom}
							scrollLeft={scrollLeft}
							onSeek={onSeek}
						/>

						{/* Clip track */}
						<div className="relative" style={{ height: TRACK_HEIGHT }}>
							{layouts.map((layout, idx) => {
								const clip = timelineClips.find((c) => c.id === layout.clipInstanceId);
								if (!clip) return null;

								const preview = trimDrag?.clipId === clip.id
									? trimDrag.currentTrim
									: null;

								return (
									<TimelineClipBlock
										key={clip.id}
										clip={clip}
										layout={layout}
										trackHeight={TRACK_HEIGHT}
										isSelected={selectedClipId === clip.id}
										razorMode={razorMode}
										zoom={zoom}
										index={idx}
										trimPreview={preview}
										onSelect={() => onSelectClip(clip.id)}
										onSplitClip={onSplitClip}
										onDuplicateClip={onDuplicateClip}
										onRemoveClip={onRemoveClip}
										onTrimDragStart={handleTrimDragStart}
										onMoveDragStart={handleMoveDragStart}
									/>
								);
							})}

							{/* Transition gaps */}
							{layouts.map((layout, idx) => {
								if (idx === 0) return null;
								const clip = timelineClips.find((c) => c.id === layout.clipInstanceId);
								if (!clip) return null;

								return (
									<TimelineTransitionGap
										key={`tr-${clip.id}`}
										leftPx={layout.leftPx}
										heightPx={TRACK_HEIGHT}
										transition={clipTransitions[clip.id]}
										isSelected={selectedTransitionId === clip.id}
										onSelect={() => onSelectTransition(clip.id)}
									/>
								);
							})}

							{/* Drop zones for reordering */}
							{moveDrag && layouts.map((layout, idx) => {
								const clip = timelineClips.find((c) => c.id === layout.clipInstanceId);
								if (!clip || clip.id === moveDrag.clipId) return null;
								return (
									<div
										key={`drop-${clip.id}`}
										className="absolute top-0 bottom-0 opacity-0 hover:opacity-100 z-20"
										style={{
											left: layout.leftPx - 4,
											width: 8,
											height: TRACK_HEIGHT,
										}}
										onMouseUp={() => handleMoveDrop(idx)}
									>
										<div className="w-0.5 h-full bg-accent mx-auto" />
									</div>
								);
							})}
						</div>

						{/* Playhead overlay */}
						<TimelinePlayhead
							widthPx={totalWidthPx}
							heightPx={RULER_HEIGHT + TRACK_HEIGHT}
							currentTimeSec={currentTimeMs / 1000}
							zoom={zoom}
							scrollLeft={scrollLeft}
							getTimeSec={getTimeSec}
							isPlaying={isPlaying}
						/>
					</div>
				</div>
			) : (
				<div className="flex-1 flex items-center justify-center">
					<p className="text-xs text-text-muted">Add clips to start editing</p>
				</div>
			)}
		</div>
	);
}
