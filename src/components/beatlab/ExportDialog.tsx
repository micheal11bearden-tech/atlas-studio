import { useState, useCallback, useMemo } from "react";
import { renderToWavV2 } from "../../lib/audio/offlineRender";
import { exportMidiV2 } from "../../lib/audio/midiExport";
import type { TrackState, TrackPatternData } from "../../lib/audio/trackConfig";

// ── Props ──────────────────────────────────────────────────

interface Props {
	bpm: number;
	swing: number;
	tracks: TrackState[];
	getTrackPattern: (trackId: string) => TrackPatternData;
	stepCount: number;
	masterVolume: number;
	onClose: () => void;
}

// ── Component ──────────────────────────────────────────────

export function ExportDialog({
	bpm,
	swing,
	tracks,
	getTrackPattern,
	stepCount,
	masterVolume,
	onClose,
}: Props) {
	const [bars, setBars] = useState(4);
	const [format, setFormat] = useState<"wav" | "midi">("wav");
	const [progress, setProgress] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);

	const baseStep = 60 / bpm / 4;
	const durationSec = bars * stepCount * baseStep;
	const durationStr =
		durationSec >= 60
			? `${Math.floor(durationSec / 60)}m ${(durationSec % 60).toFixed(1)}s`
			: `${durationSec.toFixed(1)}s`;

	const patterns = useMemo(
		() => tracks.map((t) => getTrackPattern(t.config.id)),
		[tracks, getTrackPattern],
	);

	const handleExport = useCallback(async () => {
		setError(null);

		if (format === "midi") {
			try {
				const midiTracks = tracks.map((t, i) => ({
					name: t.config.name,
					mode: t.config.mode,
					pattern: patterns[i],
				}));

				const midiData = exportMidiV2({
					bpm,
					steps: stepCount as 16 | 32 | 64,
					tracks: midiTracks,
					bars,
				});

				const blob = new Blob([midiData], { type: "audio/midi" });
				const url = URL.createObjectURL(blob);
				const a = document.createElement("a");
				a.href = url;
				a.download = `beatlab-export-${bpm}bpm-${bars}bars.mid`;
				document.body.appendChild(a);
				a.click();
				document.body.removeChild(a);
				URL.revokeObjectURL(url);
				onClose();
			} catch (err) {
				setError(err instanceof Error ? err.message : "MIDI export failed");
			}
			return;
		}

		// WAV export
		setProgress(0);
		try {
			const blob = await renderToWavV2({
				bpm,
				swing,
				tracks,
				patterns,
				steps: stepCount,
				bars,
				masterVolume,
				onProgress: (pct) => setProgress(pct),
			});

			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `beatlab-export-${bpm}bpm-${bars}bars.wav`;
			document.body.appendChild(a);
			a.click();
			document.body.removeChild(a);
			URL.revokeObjectURL(url);
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Export failed");
			setProgress(null);
		}
	}, [bpm, swing, tracks, patterns, stepCount, bars, format, masterVolume, onClose]);

	const isExporting = progress !== null && progress < 100;

	return (
		<div
			className="fixed inset-0 flex items-center justify-center z-50"
			style={{ background: "rgba(0,0,0,0.65)" }}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div
				className="rounded-xl flex flex-col gap-4 p-5 shadow-2xl"
				style={{
					width: 320,
					background: "var(--color-panel-elevated)",
					border: "1px solid var(--color-border)",
				}}
			>
				{/* Title row */}
				<div className="flex items-center justify-between">
					<h2
						className="text-sm font-bold"
						style={{ color: "var(--color-text-primary)" }}
					>
						Export
					</h2>
					<button
						onClick={onClose}
						className="text-sm transition-opacity hover:opacity-100"
						style={{ color: "var(--color-text-muted)", opacity: 0.6 }}
					>
						x
					</button>
				</div>

				{/* Track summary */}
				<p className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>
					{tracks.length} track{tracks.length !== 1 ? "s" : ""} &middot;{" "}
					{tracks.filter((t) => t.config.mode === "melody").length} melodic,{" "}
					{tracks.filter((t) => t.config.mode === "rhythm").length} rhythm
				</p>

				{/* Bars input */}
				<div className="flex flex-col gap-1.5">
					<label
						className="text-[10px] font-semibold uppercase tracking-widest"
						style={{ color: "var(--color-text-muted)" }}
					>
						Bars to export
					</label>
					<div
						className="flex items-center gap-2 rounded-lg px-3 py-1.5 border"
						style={{
							background: "var(--color-card)",
							borderColor: "var(--color-border)",
						}}
					>
						<button
							onClick={() => setBars((v) => Math.max(1, v - 1))}
							className="text-base font-bold transition-colors hover:opacity-80"
							style={{ color: "var(--color-text-muted)" }}
						>
							-
						</button>
						<input
							type="number"
							min={1}
							max={64}
							value={bars}
							onChange={(e) => setBars(Math.max(1, Math.min(64, Number(e.target.value))))}
							className="flex-1 bg-transparent text-center text-sm font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
							style={{ color: "var(--color-text-primary)" }}
						/>
						<button
							onClick={() => setBars((v) => Math.min(64, v + 1))}
							className="text-base font-bold transition-colors hover:opacity-80"
							style={{ color: "var(--color-text-muted)" }}
						>
							+
						</button>
					</div>
					<p className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>
						Duration: ~{durationStr} @ {bpm} BPM
					</p>
				</div>

				{/* Format toggle */}
				<div className="flex flex-col gap-1.5">
					<label
						className="text-[10px] font-semibold uppercase tracking-widest"
						style={{ color: "var(--color-text-muted)" }}
					>
						Format
					</label>
					<div
						className="flex rounded-lg overflow-hidden border"
						style={{ borderColor: "var(--color-border)" }}
					>
						<button
							onClick={() => setFormat("wav")}
							className="flex-1 py-1.5 text-[11px] font-semibold transition-colors"
							style={{
								background: format === "wav" ? "var(--color-brand)" : "var(--color-card)",
								color: format === "wav" ? "#1a1a1a" : "var(--color-text-secondary)",
							}}
						>
							WAV
						</button>
						<button
							onClick={() => setFormat("midi")}
							className="flex-1 py-1.5 text-[11px] font-semibold transition-colors"
							style={{
								background: format === "midi" ? "var(--color-brand)" : "var(--color-card)",
								color: format === "midi" ? "#1a1a1a" : "var(--color-text-secondary)",
							}}
						>
							MIDI
						</button>
					</div>
				</div>

				{/* Progress bar */}
				{progress !== null && (
					<div className="flex flex-col gap-1">
						<div
							className="w-full rounded-full overflow-hidden"
							style={{ height: 4, background: "var(--color-border)" }}
						>
							<div
								className="h-full rounded-full transition-all duration-150"
								style={{
									width: `${progress}%`,
									background: "var(--color-accent)",
								}}
							/>
						</div>
						<p className="text-[10px]" style={{ color: "var(--color-text-muted)" }}>
							{isExporting ? `Rendering... ${Math.round(progress)}%` : "Rendering complete"}
						</p>
					</div>
				)}

				{/* Error */}
				{error && (
					<p
						className="text-[10px] rounded-lg px-3 py-1.5"
						style={{ color: "#f87171", background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}
					>
						{error}
					</p>
				)}

				{/* Actions */}
				<div className="flex items-center gap-2 pt-1">
					<button
						onClick={onClose}
						disabled={isExporting}
						className="flex-1 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors hover:brightness-110 disabled:opacity-40"
						style={{
							borderColor: "var(--color-border)",
							background: "var(--color-card)",
							color: "var(--color-text-secondary)",
						}}
					>
						Cancel
					</button>
					<button
						onClick={handleExport}
						disabled={isExporting}
						className="flex-1 py-1.5 text-[11px] font-semibold rounded-lg transition-colors hover:brightness-110 disabled:opacity-40"
						style={{
							background: "var(--color-brand)",
							color: "#1a1a1a",
						}}
					>
						{isExporting ? "Exporting..." : `Export ${format.toUpperCase()}`}
					</button>
				</div>
			</div>
		</div>
	);
}
