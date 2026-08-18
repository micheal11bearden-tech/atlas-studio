import { Fragment, useCallback, useRef, useState } from "react";
import { noteName } from "../../lib/audio/notes";
import type { TrackState, TrackPatternData } from "../../lib/audio/trackConfig";
import { NoteSelector } from "./NoteSelector";

interface NoteTarget {
	trackId: string;
	step: number;
	x: number;
	y: number;
}

interface Props {
	tracks: TrackState[];
	stepCount: number;
	currentStep: number;
	getTrackPattern: (trackId: string) => TrackPatternData;
	onToggleStep: (trackId: string, step: number) => void;
	onSetVelocity: (trackId: string, step: number, velocity: number) => void;
	onClearTrack: (trackId: string) => void;
	onSetNote?: (trackId: string, step: number, note: number) => void;
	selectedTrackId: string | null;
	onSelectTrack: (trackId: string) => void;
}

export function StepSequencer({
	tracks,
	stepCount,
	currentStep,
	getTrackPattern,
	onToggleStep,
	onSetVelocity,
	onClearTrack,
	onSetNote,
	selectedTrackId,
	onSelectTrack,
}: Props) {
	const draggingRef = useRef<{ trackId: string; step: number; startY: number; startVel: number } | null>(null);
	const [noteTarget, setNoteTarget] = useState<NoteTarget | null>(null);

	const handlePointerDown = useCallback((trackId: string, step: number, e: React.PointerEvent) => {
		const pattern = getTrackPattern(trackId);
		const vel = pattern.grid[step] ?? 0;
		if (vel === 0) {
			onToggleStep(trackId, step);
		} else {
			draggingRef.current = {
				trackId,
				step,
				startY: e.clientY,
				startVel: vel,
			};
			(e.target as HTMLElement).setPointerCapture(e.pointerId);
		}
	}, [getTrackPattern, onToggleStep]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		const d = draggingRef.current;
		if (!d) return;
		const dy = d.startY - e.clientY;
		const newVel = Math.max(1, Math.min(127, d.startVel + dy));
		onSetVelocity(d.trackId, d.step, newVel);
	}, [onSetVelocity]);

	const handlePointerUp = useCallback((trackId: string, step: number, e: React.PointerEvent) => {
		const d = draggingRef.current;
		if (d && Math.abs(e.clientY - d.startY) < 3) {
			onToggleStep(trackId, step);
		}
		draggingRef.current = null;
	}, [onToggleStep]);

	const handleContextMenu = useCallback(
		(track: TrackState, step: number, e: React.MouseEvent) => {
			if (track.config.mode !== "melody" || !onSetNote) return;
			e.preventDefault();
			const pattern = getTrackPattern(track.config.id);
			if ((pattern.grid[step] ?? 0) === 0) {
				onToggleStep(track.config.id, step);
			}
			setNoteTarget({ trackId: track.config.id, step, x: e.clientX, y: e.clientY });
		},
		[getTrackPattern, onToggleStep, onSetNote],
	);

	return (
		<>
		<div className="flex-1 overflow-auto p-3">
			<div
				className="grid gap-px min-w-fit"
				style={{
					gridTemplateColumns: `44px repeat(${stepCount}, minmax(20px, 1fr))`,
					gridTemplateRows: `18px repeat(${tracks.length}, minmax(22px, 1fr))`,
				}}
			>
				{/* Step number header */}
				<div />
				{Array.from({ length: stepCount }, (_, s) => (
					<div
						key={s}
						className={`flex items-center justify-center text-[8px] font-bold transition-colors rounded-t ${
							s === currentStep
								? "text-accent bg-accent/15"
								: s % 4 === 0
									? "text-text-muted"
									: "text-text-muted/40"
						}`}
					>
						{s % 4 === 0 ? s / 4 + 1 : "·"}
					</div>
				))}

				{/* Track rows */}
				{tracks.map((track) => {
					const pattern = getTrackPattern(track.config.id);
					const isSelected = track.config.id === selectedTrackId;

					return (
						<Fragment key={track.config.id}>
							{/* Track label with context menu */}
							<div
								className={`group relative flex items-center pr-1 cursor-pointer rounded-l transition-colors ${
									isSelected ? "bg-white/5" : "hover:bg-white/3"
								}`}
								onClick={() => onSelectTrack(track.config.id)}
							>
								<span
									className="w-1.5 h-1.5 rounded-full mr-1 shrink-0"
									style={{ backgroundColor: track.config.color }}
								/>
								<span className="text-[9px] font-semibold text-text-muted uppercase tracking-wider truncate">
									{track.config.name}
								</span>
								{/* Track actions dropdown */}
								<div className="absolute left-0 top-full z-20 hidden group-hover:flex flex-col bg-panel-elevated border border-border rounded shadow-lg py-0.5 min-w-[80px]">
									<button
										onClick={(e) => { e.stopPropagation(); onClearTrack(track.config.id); }}
										className="text-[10px] text-red-400 hover:text-red-300 hover:bg-card px-2 py-1 text-left"
									>
										Clear
									</button>
								</div>
							</div>

							{/* Step cells */}
							{Array.from({ length: stepCount }, (_, s) => {
								const vel = pattern.grid[s] ?? 0;
								const active = vel > 0;
								const isCurrent = s === currentStep;
								const velPct = active ? Math.round((vel / 127) * 100) : 0;
								const isDownbeat = s % 4 === 0;
								const isMelodic = track.config.mode === "melody";
								const stepNote = pattern.noteGrid[s];
								const noteLabel = active && isMelodic && stepNote != null
									? noteName(stepNote).replace(/\d+$/, "")
									: null;

								return (
									<button
										key={`${track.config.id}-${s}`}
										onPointerDown={(e) => handlePointerDown(track.config.id, s, e)}
										onPointerMove={handlePointerMove}
										onPointerUp={(e) => handlePointerUp(track.config.id, s, e)}
										onContextMenu={(e) => handleContextMenu(track, s, e)}
										className={[
											"relative rounded-sm border transition-all duration-75 cursor-pointer overflow-hidden",
											active
												? "border-transparent"
												: isCurrent
													? "bg-accent/8 border-accent/20 hover:bg-card/80"
													: isDownbeat
														? "bg-card/50 border-border/50 hover:bg-card/70"
														: "bg-card/20 border-border/20 hover:bg-card/50",
											isCurrent && active ? "brightness-125" : "",
										].join(" ")}
										title={active ? (isMelodic && stepNote != null ? `${noteName(stepNote)} | Vel: ${vel}` : `Velocity: ${vel}`) : undefined}
									>
										{active && (
											<div
												className="absolute bottom-0 left-0 right-0 transition-all duration-75"
												style={{ height: `${velPct}%`, backgroundColor: track.config.color, opacity: 0.8 }}
											/>
										)}
										{isCurrent && (
											<div className="absolute inset-0 bg-accent/10 pointer-events-none" />
										)}
										{noteLabel && (
											<span className="absolute inset-0 flex items-center justify-center text-[7px] font-bold text-white/80 pointer-events-none z-10 leading-none">
												{noteLabel}
											</span>
										)}
									</button>
								);
							})}
						</Fragment>
					);
				})}
			</div>
		</div>

		{noteTarget && onSetNote && (
			<NoteSelector
				note={getTrackPattern(noteTarget.trackId).noteGrid[noteTarget.step] ?? 60}
				onChange={(n) => onSetNote(noteTarget.trackId, noteTarget.step, n)}
				onClose={() => setNoteTarget(null)}
				position={{ x: noteTarget.x, y: noteTarget.y }}
			/>
		)}
		</>
	);
}
