import { useRef, useEffect, useCallback, useState, useMemo } from "react";
import type { PianoNote } from "../../lib/audio/trackConfig";
import { usePianoRoll } from "../../hooks/usePianoRoll";
import { useScale } from "../../hooks/useScale";
import { ScaleSelector } from "./ScaleSelector";
import { ChordHelper } from "./ChordHelper";
import { ScaleDetector } from "./ScaleDetector";
import { VelocityLane } from "./VelocityLane";
import { SNAP_VALUES, type SnapValue, patternTicks as calcPatternTicks, snapTick } from "../../lib/audio/ticks";
import { trackColor } from "../../lib/beatlab/trackColors";
import {
	render,
	pixelToTick,
	pixelToMidi,
	pixelToScaleDegree,
	noteEdgeAt,
	PIANO_KEY_WIDTH,
	type RenderState,
} from "../../lib/beatlab/pianoRollRenderer";
import { TRACK_LABELS } from "../../lib/audio/drumSynth";
import { getSequencer } from "../../lib/audio/sequencerV2";

interface Props {
	trackId: string;
	trackIndex: number;
	trackName?: string;
	notes: PianoNote[];
	onNotesChange: (notes: PianoNote[]) => void;
	onNotesChangeSilent: (notes: PianoNote[]) => void;
	onPushSnapshot: () => void;
	onUndo: () => void;
	onRedo: () => void;
	onPreviewNote?: (note: number, velocity: number, duration: number) => void;
	stepCount: 16 | 32 | 64;
	currentStep: number;
	playing: boolean;
}

const DEFAULT_TICKS_PER_PIXEL = 2;
const DEFAULT_PX_PER_SEMITONE = 14;

export function PianoRoll({
	trackId: _trackId, trackIndex, trackName, notes, onNotesChange, onNotesChangeSilent, onPreviewNote,
	onPushSnapshot, onUndo, onRedo, stepCount, currentStep, playing,
}: Props) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
	const [scrollX, setScrollX] = useState(0);
	const [scrollY, setScrollY] = useState(DEFAULT_PX_PER_SEMITONE * 60);
	const [ticksPerPixel, setTicksPerPixel] = useState(DEFAULT_TICKS_PER_PIXEL);
	const [pixelsPerSemitone, setPixelsPerSemitone] = useState(DEFAULT_PX_PER_SEMITONE);
	const [showChordHelper, setShowChordHelper] = useState(false);
	const [showDetector, setShowDetector] = useState(false);
	const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
	const [scaleLock, setScaleLock] = useState(true);
	const [scaleViewMode, setScaleViewMode] = useState<"full" | "scale-only">("full");
	const [pressedKey, setPressedKey] = useState(-1);
	const lastKeyRef = useRef(-1);
	const animatingRef = useRef(false);
	const interactingRef = useRef(false);

	const scale = useScale();
	const pr = usePianoRoll(notes, onNotesChange, {
		scaleLock: scaleLock && !!scale.scale,
		scaleRoot: scale.root,
		scaleName: scale.scale,
	});
	const ptTicks = calcPatternTicks(stepCount);

	const playheadTick = playing && currentStep >= 0
		? currentStep * (ptTicks / stepCount)
		: -1;

	const effectiveScaleViewMode = useMemo(
		() => (scaleLock && scale.scale) ? scaleViewMode : "full" as const,
		[scaleLock, scale.scale, scaleViewMode],
	);

	// ── Chord insertion ───────────────────────────────────
	const insertionTick = useMemo(() => {
		if (playing && currentStep >= 0) return currentStep * (ptTicks / stepCount);
		const maxEnd = notes.length > 0 ? Math.max(...notes.map((n) => n.start + n.duration)) : 0;
		return maxEnd;
	}, [playing, currentStep, notes, ptTicks, stepCount]);

	const handleInsertChord = useCallback((midiNotes: number[], durationTicks: number) => {
		onPushSnapshot();
		const newNotes = midiNotes.map((midi) => ({
			id: crypto.randomUUID(),
			pitch: midi,
			start: insertionTick,
			duration: durationTicks,
			velocity: 90,
		}));
		onNotesChange([...notes, ...newNotes]);
	}, [insertionTick, notes, onNotesChange, onPushSnapshot]);

	const handleInsertProgression = useCallback((chords: number[][], durationPerChord: number) => {
		onPushSnapshot();
		const newNotes: typeof notes = [];
		let tick = insertionTick;
		for (const chord of chords) {
			for (const midi of chord) {
				newNotes.push({
					id: crypto.randomUUID(),
					pitch: midi,
					start: tick,
					duration: durationPerChord,
					velocity: 85,
				});
			}
			tick += durationPerChord;
		}
		onNotesChange([...notes, ...newNotes]);
	}, [insertionTick, notes, onNotesChange, onPushSnapshot]);

	const handleApplyDetectedScale = useCallback((root: number, scaleName: Parameters<typeof scale.setScale>[0]) => {
		scale.setRoot(root);
		scale.setScale(scaleName);
	}, [scale]);

	// ── Canvas size sync ──────────────────────────────────
	useEffect(() => {
		const canvas = canvasRef.current;
		const container = containerRef.current;
		if (!canvas || !container) return;

		const syncSize = () => {
			const w = container.clientWidth;
			const h = container.clientHeight;
			canvas.width = w;
			canvas.height = h;
			setCanvasSize({ w, h });
		};
		const obs = new ResizeObserver(syncSize);
		obs.observe(container);
		syncSize();
		return () => obs.disconnect();
	}, []);

	// ── Canvas render — single frame ─────────────────────
	const renderOnce = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas || canvasSize.w === 0 || canvasSize.h === 0) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const seq = getSequencer();
		const continuousTick = (playing && seq) ? seq.getCurrentTickContinuous() : -1;

		const state: RenderState = {
			notes,
			selectedIds: pr.selectedIds,
			trackIndex,
			scrollX,
			scrollY,
			ticksPerPixel,
			pixelsPerSemitone,
			scaleNotes: scale.scaleNotes,
			playheadTick: continuousTick >= 0 ? continuousTick : playheadTick,
			patternTicks: ptTicks,
			marquee,
			scaleViewMode: effectiveScaleViewMode,
			pressedKey,
		};

		render(ctx, canvasSize.w, canvasSize.h, state);
	}, [
		notes, pr.selectedIds, trackIndex, scrollX, scrollY,
		ticksPerPixel, pixelsPerSemitone, scale.scaleNotes,
		playing, ptTicks, marquee, effectiveScaleViewMode, canvasSize,
		playheadTick, pressedKey,
	]);

	// ── Animation loop (only when playing or interacting) ─
	useEffect(() => {
		animatingRef.current = playing || interactingRef.current;

		if (!animatingRef.current) {
			renderOnce();
			return;
		}

		let animId: number;
		function loop() {
			renderOnce();
			if (animatingRef.current) {
				animId = requestAnimationFrame(loop);
			}
		}
		loop();
		return () => cancelAnimationFrame(animId);
	}, [playing, renderOnce]);

	// ── Mouse interactions ─────────────────────────────────
	const dragState = useRef<{
		type: "none" | "draw" | "move" | "resize-right" | "resize-left" | "marquee" | "pan" | "key-preview";
		startX: number;
		startY: number;
		noteId?: string;
		origStart?: number;
		origDuration?: number;
	}>({ type: "none", startX: 0, startY: 0 });

	const handlePointerDown = useCallback((e: React.PointerEvent) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;

		interactingRef.current = true;
		animatingRef.current = true;

		// Middle click = pan
		if (e.button === 1) {
			dragState.current = { type: "pan", startX: e.clientX, startY: e.clientY };
			canvas.setPointerCapture(e.pointerId);
			return;
		}

		if (px < PIANO_KEY_WIDTH) {
			const midi = (effectiveScaleViewMode === "scale-only" && scale.scaleNotes)
				? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
				: pixelToMidi(py, scrollY, pixelsPerSemitone);
			onPreviewNote?.(midi, 0.7, 0.3);
			setPressedKey(midi);
			lastKeyRef.current = midi;
			dragState.current = { type: "key-preview", startX: px, startY: py };
			canvas.setPointerCapture(e.pointerId);
			return;
		}

		const tick = pixelToTick(px, scrollX, ticksPerPixel);
		const midi = (effectiveScaleViewMode === "scale-only" && scale.scaleNotes)
			? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
			: pixelToMidi(py, scrollY, pixelsPerSemitone);

		if (pr.editMode === "draw") {
			const existing = pr.noteAt(snapTick(tick, pr.snap), midi);
			if (existing) {
				onPushSnapshot();
				pr.deleteNotes(new Set([existing.id]));
			} else {
				onPushSnapshot();
				const snapped = snapTick(tick, pr.snap);
				const defaultDuration = pr.snap === "none" ? 120 : snapTick(120, pr.snap);
				const pitch = midi;
				const noteId = pr.addNote(pitch, snapped, defaultDuration);
				dragState.current = { type: "draw", startX: px, startY: py, noteId, origStart: snapped };
				onPreviewNote?.(pitch, 0.7, 0.2);
			}
		} else {
			// Select mode
			const hit = noteEdgeAt(px, py, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone,
				(scaleLock && scale.scale) ? scale.scaleNotes : null,
				effectiveScaleViewMode);
			if (hit) {
				if (hit.edge === "body") {
					pr.toggleSelect(hit.note.id, e.shiftKey);
					onPushSnapshot();
					dragState.current = {
						type: "move",
						startX: px,
						startY: py,
						noteId: hit.note.id,
					};
				} else {
					pr.toggleSelect(hit.note.id, false);
					onPushSnapshot();
					dragState.current = {
						type: hit.edge === "right" ? "resize-right" : "resize-left",
						startX: px,
						startY: py,
						noteId: hit.note.id,
						origStart: hit.note.start,
						origDuration: hit.note.duration,
					};
				}
			} else {
				// Start marquee selection
				pr.clearSelection();
				dragState.current = { type: "marquee", startX: px, startY: py };
				setMarquee({ x1: px, y1: py, x2: px, y2: py });
			}
		}
		canvas.setPointerCapture(e.pointerId);
	}, [pr, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scale, scale.scaleNotes, onPushSnapshot, onPreviewNote, scaleLock, effectiveScaleViewMode]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const px = e.clientX - rect.left;
		const py = e.clientY - rect.top;
		const ds = dragState.current;

		if (ds.type === "pan") {
			const dx = e.clientX - ds.startX;
			const dy = e.clientY - ds.startY;
			setScrollX((s) => Math.max(0, s - dx));
			setScrollY((s) => Math.max(0, s - dy));
			ds.startX = e.clientX;
			ds.startY = e.clientY;
			return;
		}

		if (ds.type === "key-preview") {
			const midi = (effectiveScaleViewMode === "scale-only" && scale.scaleNotes)
				? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
				: pixelToMidi(py, scrollY, pixelsPerSemitone);
			if (midi !== lastKeyRef.current && midi >= 0 && midi <= 127) {
				onPreviewNote?.(midi, 0.5, 0.2);
				lastKeyRef.current = midi;
				setPressedKey(midi);
			}
			return;
		}

		if (ds.type === "draw" && ds.noteId && ds.origStart !== undefined) {
			const currentTick = pixelToTick(px, scrollX, ticksPerPixel);
			const rawDuration = currentTick - ds.origStart;
			const minDur = pr.snap === "none" ? 60 : snapTick(120, pr.snap);
			const snappedDuration = pr.snap === "none"
				? Math.max(minDur, rawDuration)
				: Math.max(minDur, snapTick(rawDuration, pr.snap));
			onNotesChangeSilent(
				notes.map((n) => n.id === ds.noteId ? { ...n, duration: snappedDuration } : n)
			);
			return;
		}

		if (ds.type === "marquee") {
			setMarquee({ x1: ds.startX, y1: ds.startY, x2: px, y2: py });
			const t1 = pixelToTick(ds.startX, scrollX, ticksPerPixel);
			const t2 = pixelToTick(px, scrollX, ticksPerPixel);
			const m1 = (effectiveScaleViewMode === "scale-only" && scale.scaleNotes)
				? pixelToScaleDegree(ds.startY, scrollY, pixelsPerSemitone, scale.scaleNotes)
				: pixelToMidi(ds.startY, scrollY, pixelsPerSemitone);
			const m2 = (effectiveScaleViewMode === "scale-only" && scale.scaleNotes)
				? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
				: pixelToMidi(py, scrollY, pixelsPerSemitone);
			pr.selectInRect(t1, t2, m1, m2);
			return;
		}

		if (ds.type === "move" && pr.selectedIds.size > 0) {
			const deltaPx = px - ds.startX;
			const deltaPy = py - ds.startY;
			const deltaTick = Math.round(deltaPx * ticksPerPixel);
			const deltaPitch = -Math.round(deltaPy / pixelsPerSemitone);
			if (deltaTick !== 0 || deltaPitch !== 0) {
				const snappedDelta = pr.snap === "none" ? deltaTick : snapTick(deltaTick, pr.snap);
				onNotesChangeSilent(
					notes.map((n) =>
						pr.selectedIds.has(n.id)
							? {
								...n,
								pitch: Math.max(0, Math.min(127, n.pitch + deltaPitch)),
								start: Math.max(0, n.start + snappedDelta),
							}
							: n,
					)
				);
				ds.startX = px;
				ds.startY = py;
			}
			return;
		}

		if ((ds.type === "resize-right" || ds.type === "resize-left") && ds.noteId) {
			const deltaPx = px - ds.startX;
			const deltaTick = Math.round(deltaPx * ticksPerPixel);
			const minDur = pr.snap === "none" ? 1 : 60;
			if (ds.type === "resize-right") {
				const newDuration = Math.max(minDur, (ds.origDuration ?? 120) + deltaTick);
				onNotesChangeSilent(
					notes.map((n) => n.id === ds.noteId ? { ...n, duration: newDuration } : n)
				);
			} else {
				const newStart = Math.max(0, (ds.origStart ?? 0) + deltaTick);
				const newDuration = Math.max(minDur, (ds.origDuration ?? 120) - deltaTick);
				onNotesChangeSilent(
					notes.map((n) => n.id === ds.noteId ? { ...n, start: newStart, duration: newDuration } : n)
				);
			}
			return;
		}

		// Note preview on hover
		if (px > PIANO_KEY_WIDTH) handleHoverPreview(py);

		// Update cursor
		if (pr.editMode === "select" && px > PIANO_KEY_WIDTH) {
			const hit = noteEdgeAt(px, py, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone,
				(scaleLock && scale.scale) ? scale.scaleNotes : null,
				effectiveScaleViewMode);
			if (hit?.edge === "left" || hit?.edge === "right") {
				canvas.style.cursor = "ew-resize";
			} else if (hit?.edge === "body") {
				canvas.style.cursor = "grab";
			} else {
				canvas.style.cursor = "crosshair";
			}
		}
	}, [pr, notes, scrollX, scrollY, ticksPerPixel, pixelsPerSemitone, scale.scaleNotes, onNotesChangeSilent, onPreviewNote, scaleLock, scale.scale, effectiveScaleViewMode]);

	const handlePointerUp = useCallback(() => {
		if (dragState.current.type === "key-preview") {
			setPressedKey(-1);
			lastKeyRef.current = -1;
		}
		dragState.current = { type: "none", startX: 0, startY: 0 };
		setMarquee(null);
		interactingRef.current = false;
		animatingRef.current = playing;
	}, [playing]);

	// ── Scroll / Zoom ─────────────────────────────────────
	const handleWheel = useCallback((e: React.WheelEvent) => {
		if (e.ctrlKey) {
			e.preventDefault();
			if (e.shiftKey) {
				setPixelsPerSemitone((v) => Math.max(6, Math.min(30, v - Math.sign(e.deltaY))));
			} else {
				setTicksPerPixel((v) => Math.max(0.5, Math.min(10, v + Math.sign(e.deltaY) * 0.25)));
			}
		} else {
			setScrollX((s) => Math.max(0, s + e.deltaX));
			setScrollY((s) => Math.max(0, s + e.deltaY));
		}
	}, []);

	// ── Keyboard shortcuts ────────────────────────────────
	const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
		const ctrl = e.ctrlKey || e.metaKey;
		switch (e.key) {
			case "b":
			case "B":
				if (!ctrl) pr.setEditMode(pr.editMode === "draw" ? "select" : "draw");
				break;
			case "a":
				if (ctrl) { e.preventDefault(); pr.selectAll(); }
				break;
			case "c":
				if (ctrl) pr.copySelected();
				break;
			case "x":
				if (ctrl) { onPushSnapshot(); pr.cutSelected(); }
				break;
			case "v":
				if (ctrl) { onPushSnapshot(); pr.paste(playheadTick >= 0 ? playheadTick : 0); }
				break;
			case "d":
				if (ctrl) { e.preventDefault(); onPushSnapshot(); pr.duplicateSelected(); }
				break;
			case "Delete":
			case "Backspace":
				onPushSnapshot();
				pr.deleteSelected();
				break;
			case "z":
				if (ctrl && !e.shiftKey) onUndo();
				if (ctrl && e.shiftKey) onRedo();
				break;
			case "y":
				if (ctrl) onRedo();
				break;
			case "ArrowUp":
				onPushSnapshot();
				if (ctrl) pr.moveNotes(pr.selectedIds, 12, 0);
				else pr.moveNotes(pr.selectedIds, 1, 0);
				e.preventDefault();
				break;
			case "ArrowDown":
				onPushSnapshot();
				if (ctrl) pr.moveNotes(pr.selectedIds, -12, 0);
				else pr.moveNotes(pr.selectedIds, -1, 0);
				e.preventDefault();
				break;
			case "ArrowLeft":
				onPushSnapshot();
				pr.moveNotes(pr.selectedIds, 0, -(pr.snap === "none" ? 120 : snapTick(120, pr.snap)));
				e.preventDefault();
				break;
			case "ArrowRight":
				onPushSnapshot();
				pr.moveNotes(pr.selectedIds, 0, pr.snap === "none" ? 120 : snapTick(120, pr.snap));
				e.preventDefault();
				break;
		}
	}, [pr, playheadTick, onPushSnapshot, onUndo, onRedo]);

	// ── Note preview on hover (draw mode) ─────────────────
	const lastPreviewRef = useRef<number>(-1);
	const handleHoverPreview = useCallback((py: number) => {
		if (pr.editMode !== "draw") return;
		const rawMidi = (effectiveScaleViewMode === "scale-only" && scale.scaleNotes)
			? pixelToScaleDegree(py, scrollY, pixelsPerSemitone, scale.scaleNotes)
			: pixelToMidi(py, scrollY, pixelsPerSemitone);
		const midi = (scale.scale && scaleLock) ? scale.snapToScale(rawMidi) : rawMidi;
		if (midi === lastPreviewRef.current || midi < 0 || midi > 127) return;
		lastPreviewRef.current = midi;
		onPreviewNote?.(midi, 0.5, 0.15);
	}, [pr.editMode, scrollY, pixelsPerSemitone, onPreviewNote, scale, scaleLock, effectiveScaleViewMode]);

	// ── Context menu ──────────────────────────────────────
	const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
	const handleContextMenu = useCallback((e: React.MouseEvent) => {
		e.preventDefault();
		if (pr.editMode === "select") {
			setContextMenu({ x: e.clientX, y: e.clientY });
		}
	}, [pr.editMode]);

	return (
		<div className="flex flex-col h-full" tabIndex={0} onKeyDown={handleKeyDown}>
			{/* Toolbar */}
			<div className="flex items-center gap-3 px-3 py-1 bg-card/30 border-b border-border/50">
				{/* Track indicator */}
				<div className="flex items-center gap-1.5">
					<span
						className="w-2 h-2 rounded-full"
						style={{ backgroundColor: trackColor(trackIndex) }}
					/>
					<span className="text-[10px] font-semibold text-text-primary">
						{trackName ?? TRACK_LABELS[trackIndex]}
					</span>
				</div>

				<div className="w-px h-4 bg-border" />

				{/* Edit mode */}
				<div className="flex items-center gap-1">
					<button
						onClick={() => pr.setEditMode("draw")}
						className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
							pr.editMode === "draw"
								? "bg-brand/20 text-brand"
								: "text-text-muted hover:text-text-primary"
						}`}
					>
						Draw
					</button>
					<button
						onClick={() => pr.setEditMode("select")}
						className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
							pr.editMode === "select"
								? "bg-brand/20 text-brand"
								: "text-text-muted hover:text-text-primary"
						}`}
					>
						Select
					</button>
				</div>

				<div className="w-px h-4 bg-border" />

				{/* Snap */}
				<div className="flex items-center gap-1">
					<span className="text-[9px] text-text-muted">Snap</span>
					<select
						value={pr.snap}
						onChange={(e) => pr.setSnap(e.target.value as SnapValue)}
						className="bg-panel border border-border rounded px-1 py-0.5 text-[9px] text-text-primary outline-none"
					>
						{SNAP_VALUES.map((v) => (
							<option key={v} value={v}>{v}</option>
						))}
					</select>
				</div>

				<div className="w-px h-4 bg-border" />

				{/* Scale */}
				<ScaleSelector
					root={scale.root}
					scale={scale.scale}
					scaleNames={scale.scaleNames}
					onSetRoot={scale.setRoot}
					onSetScale={scale.setScale}
				/>

				<div className="w-px h-4 bg-border" />

				{/* Chord helper toggle */}
				<button
					onClick={() => setShowChordHelper(!showChordHelper)}
					className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
						showChordHelper
							? "bg-accent/20 text-accent-soft"
							: "text-text-muted hover:text-text-primary"
					}`}
				>
					Chords
				</button>

				{/* Scale detector toggle */}
				<button
					onClick={() => setShowDetector(!showDetector)}
					className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
						showDetector
							? "bg-green-500/20 text-green-400"
							: "text-text-muted hover:text-text-primary"
					}`}
					title="Detect scale from notes"
				>
					Detect
				</button>

				{/* Scale lock */}
				{scale.scale && (
					<>
						<div className="w-px h-4 bg-border" />
						<button
							onClick={() => setScaleLock(!scaleLock)}
							className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
								scaleLock
									? "bg-green-500/20 text-green-400"
									: "text-text-muted hover:text-text-primary"
							}`}
							title={scaleLock ? "Scale Lock ON — notes snap to scale" : "Scale Lock OFF — free placement"}
						>
							{scaleLock ? "Lock" : "Free"}
						</button>

						{scaleLock && (
							<div className="flex items-center gap-0.5">
								<button
									onClick={() => setScaleViewMode("full")}
									className={`px-1.5 py-0.5 rounded text-[8px] font-semibold transition-colors ${
										scaleViewMode === "full"
											? "bg-accent/20 text-accent-soft"
											: "text-text-muted hover:text-text-primary"
									}`}
								>
									Full
								</button>
								<button
									onClick={() => setScaleViewMode("scale-only")}
									className={`px-1.5 py-0.5 rounded text-[8px] font-semibold transition-colors ${
										scaleViewMode === "scale-only"
											? "bg-accent/20 text-accent-soft"
											: "text-text-muted hover:text-text-primary"
									}`}
								>
									Scale
								</button>
							</div>
						)}

						<button
							onClick={() => { onPushSnapshot(); pr.snapAllToScale(); }}
							className="px-2 py-0.5 rounded text-[9px] font-medium text-text-muted hover:text-orange-400 transition-colors"
							title="Snap all notes to current scale"
						>
							Snap All
						</button>
					</>
				)}

				{/* Velocity lane toggle */}
				<button
					onClick={() => pr.setShowVelocity(!pr.showVelocity)}
					className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
						pr.showVelocity
							? "bg-accent/20 text-accent-soft"
							: "text-text-muted hover:text-text-primary"
					}`}
				>
					Vel
				</button>
			</div>

			{/* Chord helper bar */}
			{showChordHelper && scale.chords.length > 0 && (
				<ChordHelper
					chords={scale.chords}
					trackIndex={trackIndex}
					scaleRoot={scale.root}
					scaleName={scale.scale}
					onInsertChord={handleInsertChord}
					onInsertProgression={handleInsertProgression}
				/>
			)}

			{/* Scale detector bar */}
			{showDetector && (
				<ScaleDetector
					notes={notes}
					onApply={handleApplyDetectedScale}
				/>
			)}

			{/* Canvas */}
			<div ref={containerRef} className="flex-1 min-h-0 relative">
				<canvas
					ref={canvasRef}
					className="absolute inset-0"
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={handlePointerUp}
					onWheel={handleWheel}
					onContextMenu={handleContextMenu}
					style={{ cursor: pr.editMode === "draw" ? "crosshair" : "default" }}
				/>
			</div>

			{/* Context menu overlay */}
			{contextMenu && (
				<div
					className="fixed inset-0 z-50"
					onClick={() => setContextMenu(null)}
				>
					<div
						className="absolute bg-panel-elevated border border-border rounded shadow-lg py-1 min-w-[120px]"
						style={{ left: contextMenu.x, top: contextMenu.y }}
					>
						{[
							{ label: "Cut", action: () => { onPushSnapshot(); pr.cutSelected(); }, shortcut: "Ctrl+X" },
							{ label: "Copy", action: () => pr.copySelected(), shortcut: "Ctrl+C" },
							{ label: "Paste", action: () => { onPushSnapshot(); pr.paste(playheadTick >= 0 ? playheadTick : 0); }, shortcut: "Ctrl+V" },
							{ label: "Duplicate", action: () => { onPushSnapshot(); pr.duplicateSelected(); }, shortcut: "Ctrl+D" },
							{ label: "Select All", action: () => pr.selectAll(), shortcut: "Ctrl+A" },
							{ label: "Delete", action: () => { onPushSnapshot(); pr.deleteSelected(); }, shortcut: "Del" },
						].map((item) => (
							<button
								key={item.label}
								onClick={(e) => { e.stopPropagation(); item.action(); setContextMenu(null); }}
								className="w-full flex items-center justify-between px-3 py-1 text-[10px] text-text-secondary hover:text-text-primary hover:bg-card transition-colors"
							>
								<span>{item.label}</span>
								<span className="text-text-muted text-[8px] ml-4">{item.shortcut}</span>
							</button>
						))}
						{pr.selectedIds.size === 1 && (
							<>
								<div className="h-px bg-border mx-1 my-0.5" />
								<button
									onClick={(e) => {
										e.stopPropagation();
										onPushSnapshot();
										const id = [...pr.selectedIds][0];
										pr.toggleGlide(id);
										setContextMenu(null);
									}}
									className="w-full px-3 py-1 text-[10px] text-text-secondary hover:text-text-primary hover:bg-card transition-colors text-left"
								>
									Toggle Glide
								</button>
							</>
						)}
					</div>
				</div>
			)}

			{/* Velocity lane */}
			{pr.showVelocity && (
				<VelocityLane
					notes={notes}
					trackIndex={trackIndex}
					scrollX={scrollX}
					ticksPerPixel={ticksPerPixel}
					patternTicks={ptTicks}
					onSetVelocity={pr.setNoteVelocity}
					onPushUndo={onPushSnapshot}
				/>
			)}
		</div>
	);
}
