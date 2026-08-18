import { useEffect, useRef } from "react";
import { NOTE_NAMES, noteName } from "../../lib/audio/notes";

interface Props {
	note: number;
	onChange: (note: number) => void;
	onClose: () => void;
	position: { x: number; y: number };
}

// Octaves displayed in the grid (rows)
const OCTAVES = [6, 5, 4, 3, 2];

export function NoteSelector({ note, onChange, onClose, position }: Props) {
	const ref = useRef<HTMLDivElement>(null);

	// Close on click outside
	useEffect(() => {
		function handleMouseDown(e: MouseEvent) {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				onClose();
			}
		}
		document.addEventListener("mousedown", handleMouseDown);
		return () => document.removeEventListener("mousedown", handleMouseDown);
	}, [onClose]);

	// Close on Escape
	useEffect(() => {
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key === "Escape") onClose();
		}
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [onClose]);

	function midiNote(octave: number, semitone: number): number {
		return (octave + 1) * 12 + semitone;
	}

	function isSharp(semitone: number): boolean {
		return NOTE_NAMES[semitone].includes("#");
	}

	return (
		<div
			ref={ref}
			className="fixed z-50 select-none"
			style={{ left: position.x, top: position.y }}
		>
			<div
				className="rounded-lg border shadow-xl p-2.5 min-w-[220px]"
				style={{
					background: "var(--color-panel-elevated, #1e1e2e)",
					borderColor: "var(--color-border, #333)",
				}}
			>
				{/* Current note display */}
				<div className="flex items-center justify-between mb-2">
					<span
						className="text-xs font-bold tracking-widest uppercase"
						style={{ color: "var(--color-brand, #7c3aed)" }}
					>
						Note
					</span>
					<span
						className="text-sm font-bold"
						style={{ color: "var(--color-brand, #7c3aed)" }}
					>
						{noteName(note)}
					</span>
					<button
						onClick={onClose}
						className="text-xs opacity-50 hover:opacity-100 ml-2"
						style={{ color: "var(--color-text-muted, #888)" }}
						aria-label="Close"
					>
						✕
					</button>
				</div>

				{/* Note grid: columns = semitones (C…B), rows = octaves (high→low) */}
				<div
					className="grid gap-px"
					style={{ gridTemplateColumns: `repeat(12, minmax(0, 1fr))` }}
				>
					{/* Column headers */}
					{NOTE_NAMES.map((name, i) => (
						<div
							key={`header-${i}`}
							className="text-center text-[8px] font-semibold pb-0.5"
							style={{
								color: isSharp(i)
									? "var(--color-text-muted, #888)"
									: "var(--color-text-secondary, #aaa)",
							}}
						>
							{name}
						</div>
					))}

					{/* Note buttons per octave */}
					{OCTAVES.map((oct) =>
						NOTE_NAMES.map((_, semitone) => {
							const midi = midiNote(oct, semitone);
							const active = midi === note;
							const sharp = isSharp(semitone);
							return (
								<button
									key={`${oct}-${semitone}`}
									onClick={() => {
										onChange(midi);
										onClose();
									}}
									className="rounded-sm text-[7px] font-bold py-1 transition-colors"
									style={{
										background: active
											? "var(--color-accent, #6d28d9)"
											: sharp
												? "var(--color-card, #161622)"
												: "var(--color-panel, #12121e)",
										color: active
											? "#fff"
											: "var(--color-text-muted, #888)",
										border: active
											? "1px solid var(--color-accent, #6d28d9)"
											: "1px solid var(--color-border, #333)",
									}}
									title={noteName(midi)}
									aria-label={noteName(midi)}
									aria-pressed={active}
								>
									{oct}
								</button>
							);
						}),
					)}
				</div>
			</div>
		</div>
	);
}
