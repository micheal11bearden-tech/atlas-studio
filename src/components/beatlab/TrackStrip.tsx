import { useCallback, useState } from "react";
import type { TrackState, TrackPatternData, TrackSource, TrackMode } from "../../lib/audio/trackConfig";
import type { MeterLevels } from "../../lib/audio/audioEngine";
import { TrackSourceSelector } from "./TrackSourceSelector";
import { TrackModeToggle } from "./TrackModeToggle";
import { Knob } from "./Knob";
import { PeakMeter } from "./PeakMeter";

interface Props {
	tracks: TrackState[];
	selectedTrackId: string | null;
	getTrackPattern: (trackId: string) => TrackPatternData;
	meterLevels?: Map<string, MeterLevels>;
	onSetVolume: (trackId: string, vol: number) => void;
	onSetPan: (trackId: string, pan: number) => void;
	onToggleMute: (trackId: string) => void;
	onToggleSolo: (trackId: string) => void;
	onSelectTrack: (trackId: string) => void;
	onSetSource: (trackId: string, source: TrackSource) => void;
	onSetMode: (trackId: string, mode: TrackMode) => void;
	onRename: (trackId: string, name: string) => void;
	onReorder?: (fromIndex: number, toIndex: number) => void;
	onContextMenu?: (trackId: string, x: number, y: number) => void;
}

function TrackRow({
	track,
	index,
	hasNotes,
	selected,
	editing,
	editValue,
	isDragTarget,
	draggable,
	meter,
	onEditStart,
	onEditChange,
	onEditCommit,
	onSetVolume,
	onSetPan,
	onToggleMute,
	onToggleSolo,
	onSelectTrack,
	onSetSource,
	onSetMode,
	onDragStart,
	onDragOver,
	onDrop,
	onDragEnd,
	onContextMenu,
}: {
	track: TrackState;
	index: number;
	hasNotes: boolean;
	selected: boolean;
	editing: boolean;
	editValue: string;
	isDragTarget: boolean;
	draggable: boolean;
	meter?: MeterLevels;
	onEditStart: () => void;
	onEditChange: (val: string) => void;
	onEditCommit: () => void;
	onSetVolume: (vol: number) => void;
	onSetPan: (pan: number) => void;
	onToggleMute: () => void;
	onToggleSolo: () => void;
	onSelectTrack: () => void;
	onSetSource: (source: TrackSource) => void;
	onSetMode: (mode: TrackMode) => void;
	onDragStart: () => void;
	onDragOver: (e: React.DragEvent) => void;
	onDrop: () => void;
	onDragEnd: () => void;
	onContextMenu?: (trackId: string, x: number, y: number) => void;
}) {
	const { config, control } = track;
	const color = config.color;

	return (
		<div
			draggable={draggable}
			onDragStart={onDragStart}
			onDragOver={onDragOver}
			onDrop={onDrop}
			onDragEnd={onDragEnd}
			className={`flex items-center gap-1.5 px-1.5 py-1 cursor-pointer transition-colors ${
				selected ? "bg-accent/10" : "hover:bg-card/50"
			} ${control.muted ? "opacity-40" : ""}`}
			style={{
				borderLeft: `3px solid ${color}`,
				borderTop: isDragTarget ? "2px solid var(--color-accent)" : "2px solid transparent",
			}}
			onClick={() => onSelectTrack()}
			onContextMenu={(e) => {
				e.preventDefault();
				onContextMenu?.(config.id, e.clientX, e.clientY);
			}}
		>
			{/* Track name (editable on double-click) */}
			{editing ? (
				<input
					autoFocus
					value={editValue}
					onChange={(e) => onEditChange(e.target.value)}
					onBlur={onEditCommit}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === "Escape") onEditCommit();
					}}
					onClick={(e) => e.stopPropagation()}
					className="w-14 text-[8px] font-semibold uppercase tracking-wider bg-transparent border-b border-accent outline-none text-text-primary"
				/>
			) : (
				<span
					className={`w-14 text-[8px] font-semibold uppercase tracking-wider truncate text-left shrink-0 ${
						hasNotes ? "text-text-secondary" : "text-text-muted/50"
					}`}
					onDoubleClick={(e) => {
						e.stopPropagation();
						onEditStart();
					}}
					title={config.name}
				>
					{config.name}
				</span>
			)}

			{/* Source + Mode */}
			<div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
				<TrackSourceSelector source={config.source} onChange={onSetSource} />
				<TrackModeToggle mode={config.mode} onChange={onSetMode} />
			</div>

			{/* Volume knob */}
			<div onClick={(e) => e.stopPropagation()} className="shrink-0">
				<Knob
					value={control.volume}
					min={0}
					max={1}
					label=""
					onChange={onSetVolume}
					size={18}
					color={color}
				/>
			</div>

			{/* Pan knob */}
			<div onClick={(e) => e.stopPropagation()} className="shrink-0">
				<Knob
					value={control.pan}
					min={-1}
					max={1}
					label=""
					onChange={onSetPan}
					size={18}
					color="var(--color-text-muted)"
				/>
			</div>

			{/* Mute */}
			<button
				onClick={(e) => { e.stopPropagation(); onToggleMute(); }}
				className={`w-4 h-4 rounded text-[7px] font-bold flex items-center justify-center shrink-0 transition-colors ${
					control.muted
						? "bg-red-500/80 text-white"
						: "bg-card text-text-muted/50 hover:text-text-muted border border-border/40"
				}`}
				title="Mute"
			>
				M
			</button>

			{/* Solo */}
			<button
				onClick={(e) => { e.stopPropagation(); onToggleSolo(); }}
				className={`w-4 h-4 rounded text-[7px] font-bold flex items-center justify-center shrink-0 transition-colors ${
					control.solo
						? "bg-amber-500/80 text-white"
						: "bg-card text-text-muted/50 hover:text-text-muted border border-border/40"
				}`}
				title="Solo"
			>
				S
			</button>

			{/* Peak meter */}
			<PeakMeter
				levels={meter ?? { peak: 0, rms: 0 }}
				orientation="horizontal"
				width={32}
				height={4}
				color={color}
			/>
		</div>
	);
}

export function TrackStrip({
	tracks,
	selectedTrackId,
	getTrackPattern,
	meterLevels,
	onSetVolume,
	onSetPan,
	onToggleMute,
	onToggleSolo,
	onSelectTrack,
	onSetSource,
	onSetMode,
	onRename,
	onReorder,
	onContextMenu,
}: Props) {
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editValue, setEditValue] = useState("");
	const [dragIndex, setDragIndex] = useState<number | null>(null);
	const [dropTarget, setDropTarget] = useState<number | null>(null);

	const startEdit = useCallback((track: TrackState) => {
		setEditingId(track.config.id);
		setEditValue(track.config.name);
	}, []);

	const commitEdit = useCallback((trackId: string) => {
		if (editingId === trackId) {
			onRename(trackId, editValue.trim() || "Track");
			setEditingId(null);
			setEditValue("");
		}
	}, [editingId, editValue, onRename]);

	const handleDragStart = useCallback((idx: number) => {
		setDragIndex(idx);
	}, []);

	const handleDragOver = useCallback((e: React.DragEvent, idx: number) => {
		e.preventDefault();
		setDropTarget(idx);
	}, []);

	const handleDrop = useCallback((idx: number) => {
		if (dragIndex !== null && dragIndex !== idx && onReorder) {
			onReorder(dragIndex, idx);
		}
		setDragIndex(null);
		setDropTarget(null);
	}, [dragIndex, onReorder]);

	const handleDragEnd = useCallback(() => {
		setDragIndex(null);
		setDropTarget(null);
	}, []);

	return (
		<div className="flex-1 min-h-0 shrink-0 border-r border-border/50 overflow-y-auto bg-card/30">
			{/* Header */}
			<div className="h-[18px] flex items-center px-2 border-b border-border/50">
				<span className="text-[7px] text-text-muted/50 uppercase tracking-widest font-semibold">
					Tracks
				</span>
			</div>

			{/* Track rows */}
			<div className="flex flex-col">
				{tracks.map((track, idx) => {
					const pattern = getTrackPattern(track.config.id);
					const hasNotes = pattern.grid.some((v) => v > 0) || pattern.pianoNotes.length > 0;
					const isEditing = editingId === track.config.id;
					return (
						<TrackRow
							key={track.config.id}
							track={track}
							index={idx}
							hasNotes={hasNotes}
							selected={selectedTrackId === track.config.id}
							editing={isEditing}
							editValue={isEditing ? editValue : track.config.name}
							isDragTarget={dropTarget === idx && dragIndex !== idx}
							draggable={!!onReorder}
							meter={meterLevels?.get(track.config.id)}
							onEditStart={() => startEdit(track)}
							onEditChange={setEditValue}
							onEditCommit={() => commitEdit(track.config.id)}
							onSetVolume={(v) => onSetVolume(track.config.id, v)}
							onSetPan={(p) => onSetPan(track.config.id, p)}
							onToggleMute={() => onToggleMute(track.config.id)}
							onToggleSolo={() => onToggleSolo(track.config.id)}
							onSelectTrack={() => onSelectTrack(track.config.id)}
							onSetSource={(s) => onSetSource(track.config.id, s)}
							onSetMode={(m) => onSetMode(track.config.id, m)}
							onDragStart={() => handleDragStart(idx)}
							onDragOver={(e) => handleDragOver(e, idx)}
							onDrop={() => handleDrop(idx)}
							onDragEnd={handleDragEnd}
							onContextMenu={onContextMenu}
						/>
					);
				})}
			</div>
		</div>
	);
}
