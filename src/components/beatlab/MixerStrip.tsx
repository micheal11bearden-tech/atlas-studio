import { useState, useCallback } from "react";
import type { TrackState } from "../../lib/audio/trackConfig";
import type { MeterLevels } from "../../lib/audio/audioEngine";
import { VerticalFader } from "./VerticalFader";
import { Knob } from "./Knob";
import { PeakMeter } from "./PeakMeter";

interface Props {
	tracks: TrackState[];
	selectedTrackId: string | null;
	meterLevels?: Map<string, MeterLevels>;
	masterMeter?: MeterLevels;
	onSetVolume: (trackId: string, vol: number) => void;
	onSetPan: (trackId: string, pan: number) => void;
	onToggleMute: (trackId: string) => void;
	onToggleSolo: (trackId: string) => void;
	onSelectTrack: (trackId: string) => void;
	onRename: (trackId: string, name: string) => void;
}

function MixerChannel({
	track,
	selected,
	meter,
	onSetVolume,
	onSetPan,
	onToggleMute,
	onToggleSolo,
	onSelectTrack,
	onRename,
}: {
	track: TrackState;
	selected: boolean;
	meter?: MeterLevels;
	onSetVolume: (vol: number) => void;
	onSetPan: (pan: number) => void;
	onToggleMute: () => void;
	onToggleSolo: () => void;
	onSelectTrack: () => void;
	onRename: (name: string) => void;
}) {
	const { config, control } = track;
	const [editing, setEditing] = useState(false);
	const [editValue, setEditValue] = useState(config.name);

	const commitEdit = useCallback(() => {
		onRename(editValue.trim() || "Track");
		setEditing(false);
	}, [editValue, onRename]);

	return (
		<div
			className={`flex flex-col items-center gap-1 px-1 py-2 cursor-pointer transition-colors min-w-[40px] ${
				selected ? "bg-accent/10" : "hover:bg-card/50"
			} ${control.muted ? "opacity-40" : ""}`}
			style={{ borderBottom: `3px solid ${config.color}` }}
			onClick={onSelectTrack}
		>
			{/* Pan knob */}
			<Knob
				value={control.pan}
				min={-1}
				max={1}
				label=""
				onChange={(v) => { onSetPan(v); }}
				size={22}
				color={config.color}
			/>

			{/* Fader + Meter */}
			<div className="flex items-center gap-0.5">
				<VerticalFader
					value={control.volume}
					min={0}
					max={1}
					height={80}
					width={20}
					color={config.color}
					onChange={(v) => onSetVolume(v)}
				/>
				<PeakMeter
					levels={meter ?? { peak: 0, rms: 0 }}
					orientation="vertical"
					width={5}
					height={80}
					color={config.color}
				/>
			</div>

			{/* Mute / Solo buttons */}
			<div className="flex items-center gap-0.5">
				<button
					onClick={(e) => { e.stopPropagation(); onToggleMute(); }}
					className={`w-4 h-4 rounded text-[7px] font-bold flex items-center justify-center transition-colors ${
						control.muted
							? "bg-red-500/80 text-white"
							: "bg-card text-text-muted/50 hover:text-text-muted border border-border/40"
					}`}
					title="Mute"
				>
					M
				</button>
				<button
					onClick={(e) => { e.stopPropagation(); onToggleSolo(); }}
					className={`w-4 h-4 rounded text-[7px] font-bold flex items-center justify-center transition-colors ${
						control.solo
							? "bg-amber-500/80 text-white"
							: "bg-card text-text-muted/50 hover:text-text-muted border border-border/40"
					}`}
					title="Solo"
				>
					S
				</button>
			</div>

			{/* Track name */}
			{editing ? (
				<input
					autoFocus
					value={editValue}
					onChange={(e) => setEditValue(e.target.value)}
					onBlur={commitEdit}
					onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") commitEdit(); }}
					onClick={(e) => e.stopPropagation()}
					className="w-full text-[7px] font-semibold uppercase tracking-wider bg-transparent border-b border-accent outline-none text-text-primary text-center"
				/>
			) : (
				<span
					className="text-[7px] font-semibold uppercase tracking-wider text-text-muted truncate max-w-[36px] text-center"
					onDoubleClick={(e) => {
						e.stopPropagation();
						setEditValue(config.name);
						setEditing(true);
					}}
					title={config.name}
				>
					{config.name}
				</span>
			)}
		</div>
	);
}

export function MixerStrip({
	tracks,
	selectedTrackId,
	meterLevels,
	masterMeter,
	onSetVolume,
	onSetPan,
	onToggleMute,
	onToggleSolo,
	onSelectTrack,
	onRename,
}: Props) {
	return (
		<div className="flex items-stretch overflow-x-auto bg-card/30 border-t border-border/50 h-full">
			{/* Master label */}
			<div className="flex flex-col items-center justify-center px-2 border-r border-border/50">
				<span className="text-[7px] text-text-muted/50 uppercase tracking-widest font-semibold [writing-mode:vertical-lr] rotate-180">
					Mixer
				</span>
			</div>

			{/* Track channels */}
			{tracks.map((track) => (
				<div
					key={track.config.id}
					className="border-r border-border/20"
				>
					<MixerChannel
						track={track}
						selected={selectedTrackId === track.config.id}
						meter={meterLevels?.get(track.config.id)}
						onSetVolume={(v) => onSetVolume(track.config.id, v)}
						onSetPan={(p) => onSetPan(track.config.id, p)}
						onToggleMute={() => onToggleMute(track.config.id)}
						onToggleSolo={() => onToggleSolo(track.config.id)}
						onSelectTrack={() => onSelectTrack(track.config.id)}
						onRename={(name) => onRename(track.config.id, name)}
					/>
				</div>
			))}

			{/* Master channel */}
			<div className="flex flex-col items-center gap-1 px-2 py-2 border-l border-border/50 min-w-[44px]">
				<span className="text-[7px] text-text-muted/50 uppercase tracking-wider font-semibold">MST</span>
				<PeakMeter
					levels={masterMeter ?? { peak: 0, rms: 0 }}
					orientation="vertical"
					width={8}
					height={80}
					color="#8b5cf6"
				/>
			</div>
		</div>
	);
}
