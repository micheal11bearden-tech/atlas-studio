import { useCallback, useState } from "react";
import type { DiatonicChord } from "../../lib/audio/scales";
import {
	voiceChord,
	type VoicingOptions,
	type Inversion,
	PROGRESSIONS,
	resolveProgression,
	type Progression,
	getDiatonic7thChords,
	type ExtendedChord,
} from "../../lib/audio/chords";
import type { ScaleName } from "../../lib/audio/scales";
import { noteToFreq, NOTE_NAMES } from "../../lib/audio/notes";
import { getContext, getTrackDest } from "../../lib/audio/engine";

interface Props {
	chords: DiatonicChord[];
	trackIndex: number;
	scaleRoot: number;
	scaleName: ScaleName | null;
	onInsertChord?: (midiNotes: number[], durationTicks: number) => void;
	onInsertProgression?: (chords: number[][], durationPerChord: number) => void;
}

export function ChordHelper({
	chords,
	trackIndex,
	scaleRoot,
	scaleName,
	onInsertChord,
	onInsertProgression,
}: Props) {
	const [voicing, setVoicing] = useState<VoicingOptions>({ octave: 4, inversion: 0, spread: false });
	const [show7ths, setShow7ths] = useState(false);
	const [showProgressions, setShowProgressions] = useState(false);
	const [chordDuration, setChordDuration] = useState<number>(480);

	const seventh7Chords: ExtendedChord[] = scaleName
		? getDiatonic7thChords(scaleRoot, scaleName)
		: [];

	const previewChord = useCallback((pitchClasses: number[]) => {
		const ctx = getContext();
		const dest = getTrackDest(trackIndex);
		const now = ctx.currentTime;
		const midiNotes = voiceChord(pitchClasses, voicing);

		for (const midi of midiNotes) {
			const freq = noteToFreq(midi);
			const osc = ctx.createOscillator();
			const g = ctx.createGain();
			osc.type = "triangle";
			osc.frequency.value = freq;
			g.gain.setValueAtTime(0.12, now);
			g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
			osc.connect(g).connect(dest);
			osc.start(now);
			osc.stop(now + 0.65);
		}
	}, [trackIndex, voicing]);

	const handleInsertChord = useCallback((pitchClasses: number[]) => {
		const midiNotes = voiceChord(pitchClasses, voicing);
		previewChord(pitchClasses);
		onInsertChord?.(midiNotes, chordDuration);
	}, [voicing, chordDuration, previewChord, onInsertChord]);

	const handleInsertProgression = useCallback((prog: Progression) => {
		if (!scaleName) return;
		const resolved = resolveProgression(prog, scaleRoot, scaleName);
		if (resolved.length === 0) return;
		const voicedChords = resolved.map((c) => voiceChord(c.pitches, voicing));
		onInsertProgression?.(voicedChords, chordDuration);
	}, [scaleName, scaleRoot, voicing, chordDuration, onInsertProgression]);

	const activeChords = show7ths ? seventh7Chords : chords;

	return (
		<div className="flex flex-col bg-panel/30 border-b border-border/50">
			{/* Main chord row */}
			<div className="flex items-center gap-1 px-3 py-1 overflow-x-auto">
				<span className="text-[8px] text-text-muted uppercase tracking-wider shrink-0 mr-1">
					{show7ths ? "7ths" : "Triads"}
				</span>
				{activeChords.map((chord, i) => {
					const ch = chord as DiatonicChord | ExtendedChord;
					const pitches = ch.pitches;
					const label = "numeral" in ch ? ch.numeral : "";
					const name = ch.name;

					return (
						<div key={i} className="flex flex-col items-center shrink-0">
							<button
								onClick={() => previewChord(pitches)}
								onDoubleClick={() => handleInsertChord(pitches)}
								className="flex flex-col items-center px-2 py-0.5 rounded border border-border/50 hover:bg-card/50 active:bg-card/80 transition-colors"
								title={`Click: preview | Double-click: insert\n${name}: ${pitches.map((p) => NOTE_NAMES[p % 12]).join("-")}`}
							>
								{label && <span className="text-[9px] font-bold text-text-primary">{label}</span>}
								<span className="text-[7px] text-text-muted">{name}</span>
							</button>
							{onInsertChord && (
								<button
									onClick={() => handleInsertChord(pitches)}
									className="mt-0.5 text-[7px] text-accent/60 hover:text-accent transition-colors"
									title="Insert at cursor"
								>
									+
								</button>
							)}
						</div>
					);
				})}

				<div className="w-px h-5 bg-border/50 shrink-0 mx-1" />

				{/* Voicing controls */}
				<div className="flex items-center gap-1 shrink-0">
					<span className="text-[7px] text-text-muted">Oct</span>
					<button
						onClick={() => setVoicing((v) => ({ ...v, octave: Math.max(2, v.octave - 1) }))}
						className="w-4 h-4 rounded text-[9px] text-text-muted hover:text-text-primary bg-card/30 hover:bg-card/60"
					>
						-
					</button>
					<span className="text-[9px] text-text-primary w-3 text-center">{voicing.octave}</span>
					<button
						onClick={() => setVoicing((v) => ({ ...v, octave: Math.min(6, v.octave + 1) }))}
						className="w-4 h-4 rounded text-[9px] text-text-muted hover:text-text-primary bg-card/30 hover:bg-card/60"
					>
						+
					</button>
				</div>

				<div className="flex items-center gap-0.5 shrink-0">
					<span className="text-[7px] text-text-muted">Inv</span>
					{([0, 1, 2] as Inversion[]).map((inv) => (
						<button
							key={inv}
							onClick={() => setVoicing((v) => ({ ...v, inversion: inv }))}
							className={`w-4 h-4 rounded text-[8px] font-bold transition-colors ${
								voicing.inversion === inv
									? "bg-accent/30 text-accent-soft"
									: "text-text-muted hover:text-text-primary bg-card/30"
							}`}
						>
							{inv}
						</button>
					))}
				</div>

				<button
					onClick={() => setVoicing((v) => ({ ...v, spread: !v.spread }))}
					className={`px-1.5 h-4 rounded text-[7px] font-bold shrink-0 transition-colors ${
						voicing.spread
							? "bg-green-500/20 text-green-400"
							: "text-text-muted hover:text-text-primary bg-card/30"
					}`}
				>
					Spread
				</button>

				<div className="w-px h-5 bg-border/50 shrink-0 mx-1" />

				{/* 7th toggle */}
				<button
					onClick={() => setShow7ths(!show7ths)}
					className={`px-1.5 h-4 rounded text-[7px] font-bold shrink-0 transition-colors ${
						show7ths
							? "bg-purple-500/20 text-purple-400"
							: "text-text-muted hover:text-text-primary bg-card/30"
					}`}
				>
					7th
				</button>

				{/* Progression toggle */}
				<button
					onClick={() => setShowProgressions(!showProgressions)}
					className={`px-1.5 h-4 rounded text-[7px] font-bold shrink-0 transition-colors ${
						showProgressions
							? "bg-amber-500/20 text-amber-400"
							: "text-text-muted hover:text-text-primary bg-card/30"
					}`}
				>
					Prog
				</button>

				{/* Duration select */}
				{onInsertChord && (
					<>
						<div className="w-px h-5 bg-border/50 shrink-0 mx-1" />
						<span className="text-[7px] text-text-muted shrink-0">Dur</span>
						<select
							value={chordDuration}
							onChange={(e) => setChordDuration(Number(e.target.value))}
							className="bg-panel border border-border rounded px-1 py-0 text-[8px] text-text-primary outline-none shrink-0"
						>
							<option value={240}>1/8</option>
							<option value={480}>1/4</option>
							<option value={960}>1/2</option>
							<option value={1920}>1 bar</option>
						</select>
					</>
				)}
			</div>

			{/* Progression presets row */}
			{showProgressions && scaleName && (
				<div className="flex items-center gap-1 px-3 py-1 border-t border-border/30 overflow-x-auto">
					<span className="text-[7px] text-text-muted uppercase tracking-wider shrink-0 mr-1">Progressions</span>
					{PROGRESSIONS.map((prog) => (
						<button
							key={prog.name}
							onClick={() => handleInsertProgression(prog)}
							className="px-2 py-0.5 rounded border border-border/40 hover:bg-card/50 active:bg-card/80 transition-colors shrink-0"
							title={`Insert: ${prog.name}`}
						>
							<span className="text-[8px] font-semibold text-text-primary">{prog.numerals}</span>
							<span className="text-[7px] text-text-muted ml-1">{prog.name.split("(")[0].trim()}</span>
						</button>
					))}
				</div>
			)}
		</div>
	);
}
