import { useState, useRef, useCallback } from "react";
import type { ClipTrim } from "../../lib/encoding/types";
import { formatTimecode, parseTimecode, stepFrame, formatDuration } from "../../lib/editor/timecode";

interface TrimPanelProps {
	trim: ClipTrim;
	maxDuration: number;
	fps?: number;
	onChange: (trim: ClipTrim) => void;
	onSeek?: (timeSec: number) => void;
}

export function TrimPanel({ trim, maxDuration, fps = 30, onChange, onSeek }: TrimPanelProps) {
	const duration = trim.outPoint - trim.inPoint;
	const inMs = trim.inPoint * 1000;
	const outMs = trim.outPoint * 1000;

	const [editingIn, setEditingIn] = useState(false);
	const [editingOut, setEditingOut] = useState(false);
	const [inText, setInText] = useState("");
	const [outText, setOutText] = useState("");
	const scrubberRef = useRef<HTMLDivElement>(null);

	const commitIn = useCallback((tc: string) => {
		const ms = parseTimecode(tc, fps);
		const sec = Math.max(0, Math.min(ms / 1000, trim.outPoint - (1 / fps)));
		onChange({ ...trim, inPoint: sec });
		setEditingIn(false);
	}, [trim, fps, onChange]);

	const commitOut = useCallback((tc: string) => {
		const ms = parseTimecode(tc, fps);
		const sec = Math.max(trim.inPoint + (1 / fps), Math.min(ms / 1000, maxDuration));
		onChange({ ...trim, outPoint: sec });
		setEditingOut(false);
	}, [trim, fps, maxDuration, onChange]);

	const stepIn = useCallback((dir: 1 | -1) => {
		const newMs = stepFrame(inMs, fps, dir);
		const newSec = Math.max(0, Math.min(newMs / 1000, trim.outPoint - (1 / fps)));
		onChange({ ...trim, inPoint: newSec });
		onSeek?.(newSec);
	}, [inMs, fps, trim, onChange, onSeek]);

	const stepOut = useCallback((dir: 1 | -1) => {
		const newMs = stepFrame(outMs, fps, dir);
		const newSec = Math.max(trim.inPoint + (1 / fps), Math.min(newMs / 1000, maxDuration));
		onChange({ ...trim, outPoint: newSec });
		onSeek?.(newSec);
	}, [outMs, fps, trim, maxDuration, onChange, onSeek]);

	const handleScrubberMouse = useCallback((e: React.MouseEvent, handle: "in" | "out") => {
		const el = scrubberRef.current;
		if (!el) return;
		e.preventDefault();

		const onMove = (ev: MouseEvent) => {
			const rect = el.getBoundingClientRect();
			const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
			const sec = ratio * maxDuration;

			if (handle === "in") {
				const clamped = Math.max(0, Math.min(sec, trim.outPoint - (1 / fps)));
				onChange({ ...trim, inPoint: clamped });
				onSeek?.(clamped);
			} else {
				const clamped = Math.max(trim.inPoint + (1 / fps), Math.min(sec, maxDuration));
				onChange({ ...trim, outPoint: clamped });
				onSeek?.(clamped);
			}
		};

		const onUp = () => {
			window.removeEventListener("mousemove", onMove);
			window.removeEventListener("mouseup", onUp);
		};

		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onUp);
	}, [maxDuration, trim, fps, onChange, onSeek]);

	const inPct = maxDuration > 0 ? (trim.inPoint / maxDuration) * 100 : 0;
	const outPct = maxDuration > 0 ? (trim.outPoint / maxDuration) * 100 : 100;

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Trim</p>

			{/* Visual scrubber */}
			<div
				ref={scrubberRef}
				className="relative h-6 bg-panel rounded mb-3 cursor-crosshair"
			>
				{/* Inactive regions */}
				<div
					className="absolute inset-y-0 left-0 bg-black/30 rounded-l"
					style={{ width: `${inPct}%` }}
				/>
				<div
					className="absolute inset-y-0 right-0 bg-black/30 rounded-r"
					style={{ width: `${100 - outPct}%` }}
				/>
				{/* Active region */}
				<div
					className="absolute inset-y-0 bg-accent/20 border-y border-accent/40"
					style={{ left: `${inPct}%`, width: `${outPct - inPct}%` }}
				/>
				{/* In handle */}
				<div
					className="absolute top-0 bottom-0 w-1.5 bg-accent rounded-l cursor-ew-resize hover:bg-accent-soft transition-colors"
					style={{ left: `calc(${inPct}% - 3px)` }}
					onMouseDown={(e) => handleScrubberMouse(e, "in")}
				/>
				{/* Out handle */}
				<div
					className="absolute top-0 bottom-0 w-1.5 bg-accent rounded-r cursor-ew-resize hover:bg-accent-soft transition-colors"
					style={{ left: `calc(${outPct}% - 3px)` }}
					onMouseDown={(e) => handleScrubberMouse(e, "out")}
				/>
			</div>

			{/* In Point */}
			<div className="flex justify-between items-center mb-2">
				<span className="text-[11px] text-text-muted">In</span>
				<div className="flex items-center gap-1">
					<button
						onClick={() => stepIn(-1)}
						className="w-5 h-5 rounded bg-panel hover:bg-border text-[10px] text-text-muted hover:text-text-primary flex items-center justify-center transition-colors"
						title="Previous frame"
					>
						◀
					</button>
					{editingIn ? (
						<input
							type="text"
							autoFocus
							value={inText}
							onChange={(e) => setInText(e.target.value)}
							onBlur={() => commitIn(inText)}
							onKeyDown={(e) => {
								if (e.key === "Enter") commitIn(inText);
								if (e.key === "Escape") setEditingIn(false);
							}}
							className="w-24 bg-panel text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-accent font-mono text-center"
						/>
					) : (
						<button
							onClick={() => { setInText(formatTimecode(inMs, fps)); setEditingIn(true); }}
							className="w-24 bg-panel text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono text-center hover:border-accent/50 transition-colors"
						>
							{formatTimecode(inMs, fps)}
						</button>
					)}
					<button
						onClick={() => stepIn(1)}
						className="w-5 h-5 rounded bg-panel hover:bg-border text-[10px] text-text-muted hover:text-text-primary flex items-center justify-center transition-colors"
						title="Next frame"
					>
						▶
					</button>
				</div>
			</div>

			{/* Out Point */}
			<div className="flex justify-between items-center mb-2">
				<span className="text-[11px] text-text-muted">Out</span>
				<div className="flex items-center gap-1">
					<button
						onClick={() => stepOut(-1)}
						className="w-5 h-5 rounded bg-panel hover:bg-border text-[10px] text-text-muted hover:text-text-primary flex items-center justify-center transition-colors"
						title="Previous frame"
					>
						◀
					</button>
					{editingOut ? (
						<input
							type="text"
							autoFocus
							value={outText}
							onChange={(e) => setOutText(e.target.value)}
							onBlur={() => commitOut(outText)}
							onKeyDown={(e) => {
								if (e.key === "Enter") commitOut(outText);
								if (e.key === "Escape") setEditingOut(false);
							}}
							className="w-24 bg-panel text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-accent font-mono text-center"
						/>
					) : (
						<button
							onClick={() => { setOutText(formatTimecode(outMs, fps)); setEditingOut(true); }}
							className="w-24 bg-panel text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono text-center hover:border-accent/50 transition-colors"
						>
							{formatTimecode(outMs, fps)}
						</button>
					)}
					<button
						onClick={() => stepOut(1)}
						className="w-5 h-5 rounded bg-panel hover:bg-border text-[10px] text-text-muted hover:text-text-primary flex items-center justify-center transition-colors"
						title="Next frame"
					>
						▶
					</button>
				</div>
			</div>

			{/* Duration */}
			<div className="flex justify-between items-center pt-2 border-t border-border/50">
				<span className="text-[11px] text-text-muted">Duration</span>
				<div className="flex items-center gap-2">
					<span className="text-[10px] text-text-primary font-mono">
						{formatTimecode(duration * 1000, fps)}
					</span>
					<span className="text-[10px] text-text-tertiary font-mono">
						({formatDuration(duration * 1000)})
					</span>
				</div>
			</div>
		</div>
	);
}
