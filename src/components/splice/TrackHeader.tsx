import { useState } from "react";

interface TrackHeaderProps {
	name: string;
	color: string;
	volume: number;
	pan: number;
	muted: boolean;
	solo: boolean;
	selected: boolean;
	onVolumeChange: (v: number) => void;
	onPanChange: (v: number) => void;
	onMuteToggle: () => void;
	onSoloToggle: () => void;
	onRename: (name: string) => void;
	onRemove: () => void;
	onSelect: () => void;
}

export function TrackHeader({
	name, color, volume, pan, muted, solo, selected,
	onVolumeChange, onPanChange, onMuteToggle, onSoloToggle,
	onRename, onRemove, onSelect,
}: TrackHeaderProps) {
	const [editing, setEditing] = useState(false);
	const [editName, setEditName] = useState(name);

	return (
		<div
			className={`h-20 flex flex-col justify-center px-3 py-2 border-b border-border cursor-pointer transition-colors ${
				selected ? "bg-accent/10" : "hover:bg-card/50"
			}`}
			onClick={onSelect}
		>
			<div className="flex items-center gap-2 mb-1">
				<span
					className="w-2.5 h-2.5 rounded-full shrink-0"
					style={{ backgroundColor: color }}
				/>
				{editing ? (
					<input
						autoFocus
						value={editName}
						onChange={(e) => setEditName(e.target.value)}
						onBlur={() => { onRename(editName); setEditing(false); }}
						onKeyDown={(e) => {
							if (e.key === "Enter") { onRename(editName); setEditing(false); }
							if (e.key === "Escape") setEditing(false);
						}}
						className="text-xs font-semibold text-text-primary bg-panel border border-border rounded px-1 w-full outline-none"
						onClick={(e) => e.stopPropagation()}
					/>
				) : (
					<span
						className="text-xs font-semibold text-text-primary truncate cursor-text"
						onDoubleClick={(e) => { e.stopPropagation(); setEditing(true); setEditName(name); }}
					>
						{name}
					</span>
				)}
				<button
					onClick={(e) => { e.stopPropagation(); onRemove(); }}
					className="ml-auto text-[10px] text-text-muted hover:text-red-400 transition-colors"
					title="Remove track"
				>
					✕
				</button>
			</div>

			<div className="flex items-center gap-1.5">
				<button
					onClick={(e) => { e.stopPropagation(); onMuteToggle(); }}
					className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition-colors ${
						muted ? "bg-red-500/30 text-red-400" : "bg-panel text-text-muted hover:text-text-primary"
					}`}
				>
					M
				</button>
				<button
					onClick={(e) => { e.stopPropagation(); onSoloToggle(); }}
					className={`text-[9px] font-bold px-1.5 py-0.5 rounded transition-colors ${
						solo ? "bg-yellow-500/30 text-yellow-400" : "bg-panel text-text-muted hover:text-text-primary"
					}`}
				>
					S
				</button>
				<input
					type="range"
					min={0}
					max={1}
					step={0.01}
					value={volume}
					onChange={(e) => onVolumeChange(Number(e.target.value))}
					onClick={(e) => e.stopPropagation()}
					className="w-12 h-1 accent-accent"
					title={`Volume: ${Math.round(volume * 100)}%`}
				/>
				<input
					type="range"
					min={-1}
					max={1}
					step={0.01}
					value={pan}
					onChange={(e) => onPanChange(Number(e.target.value))}
					onClick={(e) => e.stopPropagation()}
					className="w-10 h-1 accent-accent"
					title={`Pan: ${pan === 0 ? "C" : pan < 0 ? `L${Math.round(-pan * 100)}` : `R${Math.round(pan * 100)}`}`}
				/>
			</div>
		</div>
	);
}
