import { useRef, useCallback, useEffect } from "react";
import type { AudioTrack, TimeSelection, WaveformPeaks } from "../../lib/splice/types";
import { TrackLane } from "./TrackLane";
import { drawTimescale, drawPlayhead, drawSelection } from "../../lib/splice/waveformRenderer";

interface TimelineProps {
	tracks: AudioTrack[];
	sampleRate: number;
	pixelsPerSecond: number;
	scrollOffset: number;
	currentPosition: number;
	selection: TimeSelection | null;
	selectedClipId: string | null;
	getPeaks: (sourceId: string) => WaveformPeaks | null;
	onClipSelect: (clipId: string) => void;
	onClipMove: (clipId: string, newTrackId: string, newOffsetSec: number) => void;
	onSetSelection: (selection: TimeSelection | null) => void;
	onSeek: (timeSec: number) => void;
	onScroll: (offset: number) => void;
	onZoom: (zoom: number) => void;
	zoom: number;
}

interface DragState {
	clipId: string;
	sourceTrackId: string;
	originalOffsetSec: number;
	startMouseX: number;
	startMouseY: number;
	active: boolean;
	element: HTMLElement | null;
}

interface SelectionDragState {
	trackId: string;
	startX: number;
	startTimeSec: number;
	active: boolean;
}

const RULER_HEIGHT = 32;
const TRACK_HEIGHT = 80;
const DRAG_THRESHOLD = 3;

export function Timeline({
	tracks, sampleRate, pixelsPerSecond, scrollOffset,
	currentPosition, selection, selectedClipId,
	getPeaks, onClipSelect, onClipMove, onSetSelection,
	onSeek, onScroll, onZoom, zoom,
}: TimelineProps) {
	const rulerRef = useRef<HTMLCanvasElement>(null);
	const playheadRef = useRef<HTMLCanvasElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<DragState | null>(null);
	const selDragRef = useRef<SelectionDragState | null>(null);

	const totalHeight = tracks.length * TRACK_HEIGHT;

	const drawRuler = useCallback(() => {
		const canvas = rulerRef.current;
		if (!canvas) return;
		const rect = canvas.parentElement?.getBoundingClientRect();
		if (!rect) return;

		const dpr = window.devicePixelRatio || 1;
		const w = rect.width;
		canvas.width = w * dpr;
		canvas.height = RULER_HEIGHT * dpr;
		canvas.style.width = `${w}px`;
		canvas.style.height = `${RULER_HEIGHT}px`;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		ctx.scale(dpr, dpr);
		drawTimescale(ctx, w, RULER_HEIGHT, pixelsPerSecond, scrollOffset);
	}, [pixelsPerSecond, scrollOffset]);

	const drawPlayheadOverlay = useCallback(() => {
		const canvas = playheadRef.current;
		if (!canvas) return;
		const rect = canvas.parentElement?.getBoundingClientRect();
		if (!rect) return;

		const dpr = window.devicePixelRatio || 1;
		const w = rect.width;
		const h = totalHeight + RULER_HEIGHT;
		canvas.width = w * dpr;
		canvas.height = h * dpr;
		canvas.style.width = `${w}px`;
		canvas.style.height = `${h}px`;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		ctx.scale(dpr, dpr);
		ctx.clearRect(0, 0, w, h);

		drawPlayhead(ctx, currentPosition, pixelsPerSecond, h, scrollOffset);

		if (selection) {
			drawSelection(ctx, selection, pixelsPerSecond, h, scrollOffset);
		}
	}, [currentPosition, pixelsPerSecond, scrollOffset, totalHeight, selection]);

	useEffect(() => { drawRuler(); }, [drawRuler]);
	useEffect(() => { drawPlayheadOverlay(); }, [drawPlayheadOverlay]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const observer = new ResizeObserver(() => {
			drawRuler();
			drawPlayheadOverlay();
		});
		observer.observe(container);
		return () => observer.disconnect();
	}, [drawRuler, drawPlayheadOverlay]);

	const handleWheel = useCallback((e: React.WheelEvent) => {
		if (e.ctrlKey || e.metaKey) {
			e.preventDefault();
			const delta = e.deltaY > 0 ? -10 : 10;
			onZoom(Math.max(20, Math.min(500, zoom + delta)));
		} else {
			const delta = e.deltaX !== 0 ? e.deltaX : e.deltaY;
			onScroll(Math.max(0, scrollOffset + delta / pixelsPerSecond));
		}
	}, [zoom, scrollOffset, pixelsPerSecond, onZoom, onScroll]);

	const handleRulerClick = useCallback((e: React.MouseEvent) => {
		const rect = e.currentTarget.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const timeSec = scrollOffset + x / pixelsPerSecond;
		onSeek(Math.max(0, timeSec));
	}, [scrollOffset, pixelsPerSecond, onSeek]);

	// ── Clip Drag-and-Drop ─────────────────────────────────────

	const handleClipDragStart = useCallback((clipId: string, trackId: string, e: React.MouseEvent) => {
		const track = tracks.find((t) => t.id === trackId);
		const clip = track?.clips.find((c) => c.id === clipId);
		if (!clip) return;

		dragRef.current = {
			clipId,
			sourceTrackId: trackId,
			originalOffsetSec: clip.offsetSec,
			startMouseX: e.clientX,
			startMouseY: e.clientY,
			active: false,
			element: e.target as HTMLElement,
		};

		function onMouseMove(ev: MouseEvent) {
			const drag = dragRef.current;
			if (!drag) return;

			const dx = ev.clientX - drag.startMouseX;
			const dy = ev.clientY - drag.startMouseY;

			if (!drag.active && Math.abs(dx) + Math.abs(dy) < DRAG_THRESHOLD) return;
			drag.active = true;

			if (drag.element) {
				drag.element.style.transform = `translate(${dx}px, ${dy}px)`;
				drag.element.style.zIndex = "50";
				drag.element.style.opacity = "0.8";
			}
		}

		function onMouseUp(ev: MouseEvent) {
			document.removeEventListener("mousemove", onMouseMove);
			document.removeEventListener("mouseup", onMouseUp);

			const drag = dragRef.current;
			dragRef.current = null;
			if (!drag) return;

			if (drag.element) {
				drag.element.style.transform = "";
				drag.element.style.zIndex = "";
				drag.element.style.opacity = "";
			}

			if (!drag.active) {
				onClipSelect(drag.clipId);
				return;
			}

			const dx = ev.clientX - drag.startMouseX;
			const deltaSec = dx / pixelsPerSecond;
			const newOffsetSec = Math.max(0, drag.originalOffsetSec + deltaSec);

			let newTrackId = drag.sourceTrackId;
			const elements = document.elementsFromPoint(ev.clientX, ev.clientY);
			for (const el of elements) {
				const tid = (el as HTMLElement).dataset?.trackId;
				if (tid) { newTrackId = tid; break; }
			}

			onClipMove(drag.clipId, newTrackId, newOffsetSec);
		}

		document.addEventListener("mousemove", onMouseMove);
		document.addEventListener("mouseup", onMouseUp);
	}, [tracks, pixelsPerSecond, onClipSelect, onClipMove]);

	// ── Selection Drag ─────────────────────────────────────────

	const handleSelectionDragStart = useCallback((trackId: string, e: React.MouseEvent) => {
		const rect = e.currentTarget.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const startTimeSec = scrollOffset + x / pixelsPerSecond;

		selDragRef.current = {
			trackId,
			startX: e.clientX,
			startTimeSec,
			active: false,
		};

		function onMouseMove(ev: MouseEvent) {
			const sel = selDragRef.current;
			if (!sel) return;

			const dx = ev.clientX - sel.startX;
			if (!sel.active && Math.abs(dx) < DRAG_THRESHOLD) return;
			sel.active = true;

			const container = containerRef.current;
			if (!container) return;
			const rect = container.getBoundingClientRect();
			const currentX = ev.clientX - rect.left;
			const currentTimeSec = scrollOffset + currentX / pixelsPerSecond;

			onSetSelection({
				trackId: sel.trackId,
				startSec: Math.min(sel.startTimeSec, currentTimeSec),
				endSec: Math.max(sel.startTimeSec, currentTimeSec),
			});
		}

		function onMouseUp(_ev: MouseEvent) {
			document.removeEventListener("mousemove", onMouseMove);
			document.removeEventListener("mouseup", onMouseUp);

			const sel = selDragRef.current;
			selDragRef.current = null;
			if (!sel) return;

			if (!sel.active) {
				const timeSec = sel.startTimeSec;
				onSeek(Math.max(0, timeSec));
				onSetSelection(null);
			}
		}

		document.addEventListener("mousemove", onMouseMove);
		document.addEventListener("mouseup", onMouseUp);
	}, [scrollOffset, pixelsPerSecond, onSetSelection, onSeek]);

	return (
		<div
			ref={containerRef}
			className="flex-1 overflow-hidden relative"
			onWheel={handleWheel}
		>
			{/* Ruler */}
			<div className="relative" style={{ height: `${RULER_HEIGHT}px` }}>
				<canvas
					ref={rulerRef}
					className="w-full cursor-pointer"
					onClick={handleRulerClick}
				/>
			</div>

			{/* Track lanes */}
			<div className="overflow-y-auto" style={{ maxHeight: `calc(100% - ${RULER_HEIGHT}px)` }}>
				{tracks.map((track) => (
					<TrackLane
						key={track.id}
						track={track}
						sampleRate={sampleRate}
						pixelsPerSecond={pixelsPerSecond}
						selectedClipId={selectedClipId}
						getPeaks={getPeaks}
						onDragStart={handleClipDragStart}
						onSelectionDragStart={handleSelectionDragStart}
					/>
				))}
				{tracks.length === 0 && (
					<div className="flex items-center justify-center h-40 text-text-muted text-sm">
						Import audio files to begin editing
					</div>
				)}
			</div>

			{/* Playhead overlay */}
			<canvas
				ref={playheadRef}
				className="absolute top-0 left-0 pointer-events-none"
			/>
		</div>
	);
}
