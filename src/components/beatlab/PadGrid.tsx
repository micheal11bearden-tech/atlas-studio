import { useState, useCallback } from "react";
import { TRACK_LABELS, KITS } from "../../lib/audio/drumSynth";
import { loadSample, getSample, clearSample } from "../../lib/audio/sampleBank";
import { trackColorAlpha } from "../../lib/beatlab/trackColors";

// ── Constants ──────────────────────────────────────────────

const ACCEPTED_AUDIO = new Set([
	"audio/wav",
	"audio/mpeg",
	"audio/mp3",
	"audio/ogg",
	"audio/flac",
	"audio/x-flac",
	"audio/aac",
	"audio/mp4",
	"audio/x-m4a",
]);

function isAudioFile(file: File): boolean {
	if (ACCEPTED_AUDIO.has(file.type)) return true;
	const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
	return ["wav", "mp3", "ogg", "flac", "m4a"].includes(ext);
}

// ── Props ──────────────────────────────────────────────────

interface Props {
	activePads: Set<number>;
	kitIndex: number;
	onHitPad: (track: number) => void;
	onKitChange: (kitIndex: number) => void;
	onSampleLoaded?: () => void;
}

// ── Component ──────────────────────────────────────────────

export function PadGrid({ activePads, kitIndex, onHitPad, onKitChange, onSampleLoaded }: Props) {
	// Track which pad slots have custom samples loaded
	const [sampleTracks, setSampleTracks] = useState<Set<number>>(() => new Set());
	// Track which pad is being dragged over
	const [dragOverTrack, setDragOverTrack] = useState<number | null>(null);

	const handleDragOver = useCallback((e: React.DragEvent, track: number) => {
		e.preventDefault();
		e.dataTransfer.dropEffect = "copy";
		setDragOverTrack(track);
	}, []);

	const handleDragLeave = useCallback(() => {
		setDragOverTrack(null);
	}, []);

	const handleDrop = useCallback(
		async (e: React.DragEvent, track: number) => {
			e.preventDefault();
			setDragOverTrack(null);
			const file = e.dataTransfer.files?.[0];
			if (!file || !isAudioFile(file)) return;
			try {
				await loadSample(track, file);
				setSampleTracks((prev) => new Set([...prev, track]));
				onSampleLoaded?.();
			} catch {
				// Silently ignore decode errors — invalid audio file
			}
		},
		[onSampleLoaded],
	);

	const handleClearSample = useCallback((e: React.MouseEvent, track: number) => {
		e.stopPropagation();
		clearSample(track);
		setSampleTracks((prev) => {
			const next = new Set(prev);
			next.delete(track);
			return next;
		});
	}, []);

	return (
		<div className="w-64 shrink-0 border-l border-border flex flex-col">
			{/* Kit selector */}
			<div className="px-3 pt-3 pb-2">
				<label className="text-[10px] text-text-muted uppercase tracking-wider font-semibold block mb-1.5">
					Drum Kit
				</label>
				<div className="flex flex-wrap gap-1">
					{KITS.map((kit, i) => (
						<button
							key={kit.name}
							onClick={() => onKitChange(i)}
							className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
								i === kitIndex
									? "bg-accent text-white"
									: "bg-card text-text-muted hover:text-text-primary border border-border"
							}`}
						>
							{kit.name}
						</button>
					))}
				</div>
			</div>

			{/* Pad grid */}
			<div className="flex-1 p-3 flex items-center justify-center">
				<div className="grid grid-cols-4 gap-1.5 w-full">
					{TRACK_LABELS.map((label, i) => {
						const hasCustSample = sampleTracks.has(i);
						const sampleName = hasCustSample ? getSample(i)?.name ?? label : null;
						const isDragTarget = dragOverTrack === i;

						return (
							<button
								key={label}
								onPointerDown={() => onHitPad(i)}
								onDragOver={(e) => handleDragOver(e, i)}
								onDragLeave={handleDragLeave}
								onDrop={(e) => handleDrop(e, i)}
								className={`relative aspect-square rounded-lg border-2 flex flex-col items-center justify-center transition-all duration-75 active:scale-95 cursor-pointer select-none ${
									activePads.has(i) ? "scale-95 brightness-150" : ""
								} ${isDragTarget ? "brightness-150 scale-105" : ""}`}
								style={{
									backgroundColor: trackColorAlpha(i, 0.15),
									borderColor: trackColorAlpha(i, 0.35),
								}}
								title={hasCustSample ? `Sample: ${sampleName}\nDrop audio to replace` : `Drop audio file to load sample`}
							>
								{/* Clear sample button */}
								{hasCustSample && (
									<button
										onPointerDown={(e) => e.stopPropagation()}
										onClick={(e) => handleClearSample(e, i)}
										className="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold z-10 transition-opacity opacity-60 hover:opacity-100"
										style={{
											background: "rgba(0,0,0,0.55)",
											color: "#f87171",
										}}
										title="Clear sample"
									>
										×
									</button>
								)}

								{hasCustSample ? (
									<>
										<span
											className="text-[7px] font-semibold text-center leading-tight px-0.5 truncate w-full text-center"
											style={{ color: "var(--color-brand)" }}
										>
											{(sampleName ?? "").replace(/\.[^.]+$/, "").slice(0, 8)}
										</span>
										<span className="text-[7px] text-text-muted mt-0.5 leading-none">
											smpl
										</span>
									</>
								) : (
									<>
										<span className="text-[9px] font-bold text-text-primary/80 uppercase tracking-wider leading-none">
											{label}
										</span>
										<span className="text-[8px] text-text-muted mt-0.5 leading-none">
											{String.fromCharCode(65 + Math.floor(i / 4))}{(i % 4) + 1}
										</span>
									</>
								)}

								{/* Drag-over overlay */}
								{isDragTarget && (
									<div
										className="absolute inset-0 rounded-lg flex items-center justify-center pointer-events-none"
										style={{ background: "rgba(0,120,212,0.25)", border: "2px solid var(--color-accent)" }}
									>
										<span className="text-[8px] font-bold" style={{ color: "var(--color-accent-soft)" }}>
											drop
										</span>
									</div>
								)}
							</button>
						);
					})}
				</div>
			</div>

			{/* Keyboard + drop hint */}
			<div className="px-3 pb-3">
				<p className="text-[9px] text-text-muted/60 text-center">
					Keys: Q-R, A-F, Z-V, 1-4 · Drop audio to load
				</p>
			</div>
		</div>
	);
}
