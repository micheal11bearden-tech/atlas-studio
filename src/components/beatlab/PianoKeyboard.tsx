import { useCallback, useEffect, useRef, useState, type WheelEvent as ReactWheelEvent } from "react";

interface Props {
	startOctave?: number;
	octaves?: number;
	trackName?: string;
	trackMode?: "rhythm" | "melody";
	trackColor?: string;
	onNoteOn: (note: number, velocity: number) => void;
	onNoteOff: (note: number) => void;
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function isBlack(semitone: number): boolean {
	return [1, 3, 6, 8, 10].includes(semitone);
}

function noteName(midi: number): string {
	const octave = Math.floor(midi / 12) - 1;
	return `${NOTE_NAMES[midi % 12]}${octave}`;
}

function countWhiteKeys(from: number, to: number): number {
	let count = 0;
	for (let n = from; n < to; n++) {
		if (!isBlack(n % 12)) count++;
	}
	return count;
}

const WHITE_WIDTH = 24;
const WHITE_HEIGHT = 80;
const BLACK_WIDTH = 16;
const BLACK_HEIGHT = 50;

const BLACK_OFFSETS: Record<number, number> = {
	1: -10,  // C#
	3: -6,   // D#
	6: -10,  // F#
	8: -8,   // G#
	10: -6,  // A#
};

// Two-row musical typing: semitone offsets from the base octave
// Lower row: A W S E D F T G Y H U J  →  C C# D D# E F F# G G# A A# B
// Upper row: K O L P ; →  C C# D D# E  (next octave)
const KEY_MAP: Record<string, number> = {
	a: 0, w: 1, s: 2, e: 3, d: 4, f: 5,
	t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
	k: 12, o: 13, l: 14, p: 15, ";": 16,
};

// Labels shown on keys for the mapped keyboard shortcuts
const SEMITONE_TO_LABEL: Record<number, string> = {};
for (const [key, semi] of Object.entries(KEY_MAP)) {
	SEMITONE_TO_LABEL[semi] = key.toUpperCase();
}

export function PianoKeyboard({
	startOctave = 3,
	octaves = 3,
	trackName,
	trackMode,
	trackColor,
	onNoteOn,
	onNoteOff,
}: Props) {
	const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
	const [kbOctave, setKbOctave] = useState(4);
	const heldRef = useRef<Set<number>>(new Set());
	const onNoteOnRef = useRef(onNoteOn);
	const onNoteOffRef = useRef(onNoteOff);
	onNoteOnRef.current = onNoteOn;
	onNoteOffRef.current = onNoteOff;

	const startNote = (startOctave + 1) * 12;
	const endNote = startNote + octaves * 12;

	const press = useCallback((note: number) => {
		if (heldRef.current.has(note)) return;
		heldRef.current.add(note);
		setActiveNotes(new Set(heldRef.current));
		onNoteOnRef.current(note, 100);
	}, []);

	const release = useCallback((note: number) => {
		if (!heldRef.current.has(note)) return;
		heldRef.current.delete(note);
		setActiveNotes(new Set(heldRef.current));
		onNoteOffRef.current(note);
	}, []);

	const releaseAll = useCallback(() => {
		for (const note of heldRef.current) {
			onNoteOffRef.current(note);
		}
		heldRef.current.clear();
		setActiveNotes(new Set());
	}, []);

	// ── Auto-scroll to mapped octave on mount ────────────
	const didScroll = useRef(false);
	useEffect(() => {
		if (didScroll.current || !scrollRef.current) return;
		didScroll.current = true;
		const kbBase = (kbOctave + 1) * 12;
		const whitesBefore = countWhiteKeys(startNote, kbBase);
		const targetX = whitesBefore * WHITE_WIDTH - 40;
		scrollRef.current.scrollLeft = Math.max(0, targetX);
	}, []);

	// ── Keyboard mapping ─────────────────────────────────
	const kbOctaveRef = useRef(kbOctave);
	kbOctaveRef.current = kbOctave;

	useEffect(() => {
		function keyToNote(key: string): number | null {
			const semi = KEY_MAP[key.toLowerCase()];
			if (semi === undefined) return null;
			return (kbOctaveRef.current + 1) * 12 + semi;
		}

		function onKeyDown(e: KeyboardEvent) {
			if (e.repeat) return;
			const tag = (document.activeElement?.tagName ?? "").toLowerCase();
			if (tag === "input" || tag === "textarea" || tag === "select") return;

			if (e.key.toLowerCase() === "z") {
				setKbOctave((o) => Math.max(1, o - 1));
				return;
			}
			if (e.key.toLowerCase() === "x") {
				setKbOctave((o) => Math.min(7, o + 1));
				return;
			}

			const note = keyToNote(e.key);
			if (note === null) return;
			e.preventDefault();
			if (heldRef.current.has(note)) return;
			heldRef.current.add(note);
			setActiveNotes(new Set(heldRef.current));
			onNoteOnRef.current(note, 100);
		}

		function onKeyUp(e: KeyboardEvent) {
			const note = keyToNote(e.key);
			if (note === null) return;
			e.preventDefault();
			if (!heldRef.current.has(note)) return;
			heldRef.current.delete(note);
			setActiveNotes(new Set(heldRef.current));
			onNoteOffRef.current(note);
		}

		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("keyup", onKeyUp);
		};
	}, []);

	// ── Pointer handlers ─────────────────────────────────

	const handlePointerDown = useCallback((note: number) => (e: React.PointerEvent) => {
		e.preventDefault();
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
		press(note);
	}, [press]);

	const handlePointerUp = useCallback((note: number) => (e: React.PointerEvent) => {
		e.preventDefault();
		release(note);
	}, [release]);

	const handlePointerLeave = useCallback((note: number) => () => {
		release(note);
	}, [release]);

	// ── Build key layout ─────────────────────────────────

	const whites: number[] = [];
	const blacks: { note: number; leftOffset: number }[] = [];
	let whiteIndex = 0;

	for (let note = startNote; note < endNote; note++) {
		const semitone = note % 12;
		if (!isBlack(semitone)) {
			whites.push(note);
			whiteIndex++;
		} else {
			const offset = BLACK_OFFSETS[semitone] ?? -8;
			const left = (whiteIndex - 1) * WHITE_WIDTH + WHITE_WIDTH + offset;
			blacks.push({ note, leftOffset: left });
		}
	}

	const totalWidth = whites.length * WHITE_WIDTH;

	// Compute which notes have keyboard mappings at the current octave
	const kbBase = (kbOctave + 1) * 12;
	function getKeyLabel(note: number): string | null {
		const semi = note - kbBase;
		if (semi < 0 || semi > 16) return null;
		return SEMITONE_TO_LABEL[semi] ?? null;
	}

	const scrollRef = useRef<HTMLDivElement>(null);

	const handleWheel = useCallback((e: ReactWheelEvent) => {
		if (!scrollRef.current) return;
		e.stopPropagation();
		scrollRef.current.scrollLeft += e.deltaY || e.deltaX;
	}, []);

	return (
		<div className="flex flex-col gap-1 p-2 h-full min-w-0">
			<div
				ref={scrollRef}
				className="overflow-x-auto min-w-0 flex-1"
				onWheel={handleWheel}
			>
				<div
					className="relative select-none"
					style={{ width: totalWidth, height: WHITE_HEIGHT, minWidth: totalWidth }}
					onPointerLeave={releaseAll}
				>
					{/* White keys */}
					{whites.map((note, i) => {
						const active = activeNotes.has(note);
						const isC = note % 12 === 0;
						const label = getKeyLabel(note);
						return (
							<div
								key={note}
								onPointerDown={handlePointerDown(note)}
								onPointerUp={handlePointerUp(note)}
								onPointerLeave={handlePointerLeave(note)}
								className="absolute border border-border/60 rounded-b-sm cursor-pointer"
								style={{
									left: i * WHITE_WIDTH,
									top: 0,
									width: WHITE_WIDTH - 1,
									height: WHITE_HEIGHT,
									background: active
										? "linear-gradient(to bottom, #60a5fa, #3b82f6)"
										: "linear-gradient(to bottom, #e8e8e8, #d4d4d4)",
									zIndex: 1,
								}}
							>
								{label && (
									<span
										className="absolute top-1 left-0 right-0 text-center text-[8px] font-bold select-none"
										style={{ color: active ? "#fff" : "#3b82f6" }}
									>
										{label}
									</span>
								)}
								{isC && (
									<span
										className="absolute bottom-0.5 left-0 right-0 text-center text-[7px] font-semibold select-none"
										style={{ color: active ? "#fff" : "#666" }}
									>
										{noteName(note)}
									</span>
								)}
							</div>
						);
					})}

					{/* Black keys */}
					{blacks.map(({ note, leftOffset }) => {
						const active = activeNotes.has(note);
						const label = getKeyLabel(note);
						return (
							<div
								key={note}
								onPointerDown={handlePointerDown(note)}
								onPointerUp={handlePointerUp(note)}
								onPointerLeave={handlePointerLeave(note)}
								className="absolute rounded-b-sm cursor-pointer"
								style={{
									left: leftOffset,
									top: 0,
									width: BLACK_WIDTH,
									height: BLACK_HEIGHT,
									background: active
										? "linear-gradient(to bottom, #60a5fa, #2563eb)"
										: "linear-gradient(to bottom, #333, #111)",
									zIndex: 2,
									borderLeft: "1px solid #000",
									borderRight: "1px solid #000",
									borderBottom: "1px solid #000",
								}}
							>
								{label && (
									<span
										className="absolute top-1 left-0 right-0 text-center text-[7px] font-bold select-none"
										style={{ color: active ? "#fff" : "#60a5fa" }}
									>
										{label}
									</span>
								)}
							</div>
						);
					})}
				</div>
			</div>

			{/* Controls + hint */}
			<div className="flex items-center gap-3 shrink-0 flex-wrap">
				<div className="flex items-center gap-1">
					<button
						onClick={() => setKbOctave((o) => Math.max(1, o - 1))}
						className="px-1.5 py-0.5 text-[9px] font-bold text-text-muted bg-card hover:bg-panel-hover rounded border border-border/50"
						title="Octave down (Z)"
					>
						Z ▼
					</button>
					<span className="text-[9px] font-semibold text-text-secondary w-6 text-center">
						C{kbOctave}
					</span>
					<button
						onClick={() => setKbOctave((o) => Math.min(7, o + 1))}
						className="px-1.5 py-0.5 text-[9px] font-bold text-text-muted bg-card hover:bg-panel-hover rounded border border-border/50"
						title="Octave up (X)"
					>
						X ▲
					</button>
				</div>

				{trackName && (
					<span
						className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded"
						style={{
							color: trackColor ?? "var(--color-text-secondary)",
							background: `${trackColor ?? "#888"}20`,
							borderLeft: `2px solid ${trackColor ?? "#888"}`,
						}}
					>
						→ {trackName}
					</span>
				)}

				{trackMode === "rhythm" && (
					<span className="text-[9px] text-amber-400/80 font-medium">
						Rhythm track — select a SYN/melody track for pitched notes
					</span>
				)}

				<span className="text-[8px] text-text-muted/50">
					A–J / K–; to play · Z/X octave · Records when armed
				</span>
			</div>
		</div>
	);
}
