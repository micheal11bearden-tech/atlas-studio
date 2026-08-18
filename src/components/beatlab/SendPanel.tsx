import { useState, useCallback } from "react";
import type { SendBusConfig } from "../../lib/audio/sendBus";
import type { TrackState } from "../../lib/audio/trackConfig";
import { EFFECT_TYPES, type EffectType } from "../../lib/audio/effects";

interface Props {
	buses: SendBusConfig[];
	tracks: TrackState[];
	selectedTrackId: string | null;
	onAddBus: (name?: string) => void;
	onRemoveBus: (busId: string) => void;
	onRenameBus: (busId: string, name: string) => void;
	onSetReturnLevel: (busId: string, level: number) => void;
	onAddBusEffect: (busId: string, type: EffectType) => void;
	onRemoveBusEffect: (busId: string, index: number) => void;
	onToggleBusEffect: (busId: string, index: number) => void;
	onSetBusEffectParam: (busId: string, index: number, param: string, value: number) => void;
	onSetSendLevel: (trackId: string, busId: string, level: number) => void;
	onGetSendLevel: (trackId: string, busId: string) => number;
}

function BusCard({
	bus,
	tracks,
	selectedTrackId,
	onRemove,
	onRename,
	onSetReturnLevel,
	onAddEffect,
	onRemoveEffect,
	onToggleEffect,
	onSetSendLevel,
	onGetSendLevel,
}: {
	bus: SendBusConfig;
	tracks: TrackState[];
	selectedTrackId: string | null;
	onRemove: () => void;
	onRename: (name: string) => void;
	onSetReturnLevel: (level: number) => void;
	onAddEffect: (type: EffectType) => void;
	onRemoveEffect: (index: number) => void;
	onToggleEffect: (index: number) => void;
	onSetSendLevel: (trackId: string, level: number) => void;
	onGetSendLevel: (trackId: string) => number;
}) {
	const [expanded, setExpanded] = useState(true);
	const [editing, setEditing] = useState(false);
	const [editName, setEditName] = useState(bus.name);

	const commitRename = useCallback(() => {
		onRename(editName.trim() || bus.name);
		setEditing(false);
	}, [editName, bus.name, onRename]);

	return (
		<div className="border border-border/50 rounded-lg bg-card/30 overflow-hidden">
			{/* Bus header */}
			<div
				className="flex items-center gap-2 px-3 py-1.5 bg-card/50 cursor-pointer"
				onClick={() => setExpanded(!expanded)}
			>
				<span
					className="w-2.5 h-2.5 rounded-full shrink-0"
					style={{ backgroundColor: bus.color }}
				/>
				{editing ? (
					<input
						autoFocus
						value={editName}
						onChange={(e) => setEditName(e.target.value)}
						onBlur={commitRename}
						onKeyDown={(e) => { if (e.key === "Enter") commitRename(); }}
						onClick={(e) => e.stopPropagation()}
						className="text-[10px] font-semibold bg-transparent border-b border-accent outline-none text-text-primary w-20"
					/>
				) : (
					<span
						className="text-[10px] font-semibold text-text-primary"
						onDoubleClick={(e) => {
							e.stopPropagation();
							setEditName(bus.name);
							setEditing(true);
						}}
					>
						{bus.name}
					</span>
				)}

				<div className="ml-auto flex items-center gap-2">
					{/* Return level */}
					<span className="text-[8px] text-text-muted">Return</span>
					<input
						type="range"
						min={0}
						max={100}
						value={Math.round(bus.returnLevel * 100)}
						onChange={(e) => { e.stopPropagation(); onSetReturnLevel(Number(e.target.value) / 100); }}
						onClick={(e) => e.stopPropagation()}
						className="w-14 h-1"
						title={`Return: ${Math.round(bus.returnLevel * 100)}%`}
					/>
					<button
						onClick={(e) => { e.stopPropagation(); onRemove(); }}
						className="text-[9px] text-red-400/60 hover:text-red-400 transition-colors"
						title="Remove bus"
					>
						✕
					</button>
				</div>
			</div>

			{expanded && (
				<div className="px-3 py-2 space-y-2">
					{/* Effects on this bus */}
					<div className="flex flex-wrap items-center gap-1">
						<span className="text-[8px] text-text-muted uppercase tracking-wider mr-1">FX:</span>
						{bus.effects.map((fx, i) => (
							<span
								key={i}
								className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-medium border ${
									fx.enabled
										? "bg-accent/10 border-accent/30 text-accent-soft"
										: "bg-card border-border/30 text-text-muted line-through"
								}`}
							>
								<button
									onClick={() => onToggleEffect(i)}
									className="hover:opacity-70"
								>
									{fx.type}
								</button>
								<button
									onClick={() => onRemoveEffect(i)}
									className="ml-0.5 text-red-400/50 hover:text-red-400"
								>
									×
								</button>
							</span>
						))}
						<select
							value=""
							onChange={(e) => {
								if (e.target.value) onAddEffect(e.target.value as EffectType);
								e.target.value = "";
							}}
							className="bg-panel border border-border/50 rounded px-1 py-0.5 text-[8px] text-text-muted outline-none"
						>
							<option value="">+ Add</option>
							{EFFECT_TYPES.map((t) => (
								<option key={t} value={t}>{t}</option>
							))}
						</select>
					</div>

					{/* Per-track send levels */}
					<div className="space-y-0.5">
						<span className="text-[8px] text-text-muted uppercase tracking-wider">Sends:</span>
						{tracks.map((track) => {
							const level = onGetSendLevel(track.config.id);
							const isSelected = track.config.id === selectedTrackId;
							return (
								<div
									key={track.config.id}
									className={`flex items-center gap-1.5 py-0.5 ${isSelected ? "bg-accent/5 rounded px-1 -mx-1" : ""}`}
								>
									<span
										className="w-1.5 h-1.5 rounded-full shrink-0"
										style={{ backgroundColor: track.config.color }}
									/>
									<span className="text-[9px] text-text-secondary w-14 truncate">
										{track.config.name}
									</span>
									<input
										type="range"
										min={0}
										max={100}
										value={Math.round(level * 100)}
										onChange={(e) => onSetSendLevel(track.config.id, Number(e.target.value) / 100)}
										className="flex-1 h-1"
									/>
									<span className="text-[8px] text-text-muted w-6 text-right">
										{Math.round(level * 100)}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}

export function SendPanel({
	buses,
	tracks,
	selectedTrackId,
	onAddBus,
	onRemoveBus,
	onRenameBus,
	onSetReturnLevel,
	onAddBusEffect,
	onRemoveBusEffect,
	onToggleBusEffect,
	onSetBusEffectParam,
	onSetSendLevel,
	onGetSendLevel,
}: Props) {
	return (
		<div className="flex flex-col gap-2 p-2 overflow-y-auto h-full">
			{buses.length === 0 && (
				<div className="flex flex-col items-center justify-center py-6 text-text-muted">
					<p className="text-[11px] mb-2">No send buses yet</p>
					<p className="text-[9px] text-text-muted/60 max-w-[200px] text-center mb-3">
						Add a bus to share effects (reverb, delay) across multiple tracks
					</p>
				</div>
			)}

			{buses.map((bus) => (
				<BusCard
					key={bus.id}
					bus={bus}
					tracks={tracks}
					selectedTrackId={selectedTrackId}
					onRemove={() => onRemoveBus(bus.id)}
					onRename={(name) => onRenameBus(bus.id, name)}
					onSetReturnLevel={(level) => onSetReturnLevel(bus.id, level)}
					onAddEffect={(type) => onAddBusEffect(bus.id, type)}
					onRemoveEffect={(index) => onRemoveBusEffect(bus.id, index)}
					onToggleEffect={(index) => onToggleBusEffect(bus.id, index)}
					onSetSendLevel={(trackId, level) => onSetSendLevel(trackId, bus.id, level)}
					onGetSendLevel={(trackId) => onGetSendLevel(trackId, bus.id)}
				/>
			))}

			<button
				onClick={() => onAddBus()}
				className="px-3 py-1.5 text-[10px] font-medium text-text-muted hover:text-accent bg-panel hover:bg-panel-hover rounded border border-border/50 border-dashed transition-colors"
			>
				+ Add Send Bus
			</button>
		</div>
	);
}
