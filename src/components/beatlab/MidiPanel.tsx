import { useEffect, useRef, useState } from "react";
import type { MidiDevice, MidiEvent } from "../../hooks/useMidi";

// ── Props ──────────────────────────────────────────────────

interface Props {
	supported: boolean;
	inputs: MidiDevice[];
	outputs: MidiDevice[];
	activeInputId: string | null;
	activeOutputId: string | null;
	listening: boolean;
	lastEvent: MidiEvent | null;
	onSelectInput: (id: string | null) => void;
	onSelectOutput: (id: string | null) => void;
	onPanic: () => void;
}

// ── Note name helper ───────────────────────────────────────

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function noteName(midi: number): string {
	const octave = Math.floor(midi / 12) - 1;
	return `${NOTE_NAMES[midi % 12]}${octave}`;
}

// ── Activity indicator ─────────────────────────────────────

function ActivityDot({ active }: { active: boolean }) {
	return (
		<div
			className="w-2 h-2 rounded-full transition-colors duration-150"
			style={{
				background: active ? "#2ecc71" : "var(--color-border)",
				boxShadow: active ? "0 0 4px #2ecc71" : "none",
			}}
		/>
	);
}

// ── Component ──────────────────────────────────────────────

export function MidiPanel({
	supported,
	inputs,
	outputs,
	activeInputId,
	activeOutputId,
	listening,
	lastEvent,
	onSelectInput,
	onSelectOutput,
	onPanic,
}: Props) {
	const [activity, setActivity] = useState(false);
	const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => {
		if (lastEvent) {
			setActivity(true);
			if (timeoutRef.current) clearTimeout(timeoutRef.current);
			timeoutRef.current = setTimeout(() => setActivity(false), 150);
		}
	}, [lastEvent]);

	if (!supported) {
		return (
			<div className="flex items-center justify-center h-full text-text-muted text-[11px] py-4">
				Web MIDI is not supported in this browser
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-3 p-3 h-full overflow-y-auto">
			{/* Input device */}
			<div className="flex flex-col gap-1">
				<div className="flex items-center gap-2">
					<ActivityDot active={activity && listening} />
					<label className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">
						MIDI Input
					</label>
					{listening && (
						<span className="text-[8px] font-medium px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 border border-green-500/20">
							Listening
						</span>
					)}
				</div>
				<select
					value={activeInputId ?? ""}
					onChange={(e) => onSelectInput(e.target.value || null)}
					className="text-[11px] bg-card border border-border rounded px-2 py-1 text-text-primary outline-none"
				>
					<option value="">None</option>
					{inputs.map((d) => (
						<option key={d.id} value={d.id}>
							{d.name}{d.manufacturer ? ` (${d.manufacturer})` : ""}
						</option>
					))}
				</select>
			</div>

			{/* Output device */}
			<div className="flex flex-col gap-1">
				<label className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">
					MIDI Output
				</label>
				<select
					value={activeOutputId ?? ""}
					onChange={(e) => onSelectOutput(e.target.value || null)}
					className="text-[11px] bg-card border border-border rounded px-2 py-1 text-text-primary outline-none"
				>
					<option value="">None</option>
					{outputs.map((d) => (
						<option key={d.id} value={d.id}>
							{d.name}{d.manufacturer ? ` (${d.manufacturer})` : ""}
						</option>
					))}
				</select>
			</div>

			{/* Last event display */}
			{lastEvent && (
				<div className="flex flex-col gap-0.5">
					<label className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">
						Last Event
					</label>
					<div className="text-[10px] font-mono text-text-secondary bg-panel rounded px-2 py-1 border border-border/50">
						{lastEvent.type === "note-on" && (
							<>Note On: <span className="text-accent">{noteName(lastEvent.note)}</span> vel={lastEvent.velocity} ch={lastEvent.channel + 1}</>
						)}
						{lastEvent.type === "note-off" && (
							<>Note Off: <span className="text-text-muted">{noteName(lastEvent.note)}</span> ch={lastEvent.channel + 1}</>
						)}
						{lastEvent.type === "cc" && (
							<>CC{lastEvent.controller}: <span className="text-accent">{lastEvent.value}</span> ch={lastEvent.channel + 1}</>
						)}
					</div>
				</div>
			)}

			{/* Panic button */}
			{activeOutputId && (
				<button
					onClick={onPanic}
					className="self-start px-2 py-1 text-[10px] font-semibold text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded border border-red-500/20 transition-colors"
				>
					Panic (All Notes Off)
				</button>
			)}

			{/* Help text */}
			<p className="text-[9px] text-text-muted/60 mt-auto">
				Connect a MIDI controller to play notes into the selected track.
				MIDI input records to the step grid or piano roll when armed.
			</p>
		</div>
	);
}
