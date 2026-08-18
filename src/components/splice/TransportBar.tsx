interface TransportBarProps {
	playing: boolean;
	currentPosition: number;
	zoom: number;
	loopEnabled: boolean;
	onPlay: () => void;
	onPause: () => void;
	onStop: () => void;
	onZoomChange: (zoom: number) => void;
}

function formatTime(sec: number): string {
	const m = Math.floor(sec / 60);
	const s = sec % 60;
	const whole = Math.floor(s);
	const ms = Math.floor((s - whole) * 100);
	return `${m}:${whole.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
}

export function TransportBar({
	playing, currentPosition, zoom,
	onPlay, onPause, onStop, onZoomChange,
}: TransportBarProps) {
	return (
		<div className="flex items-center gap-3 px-6 py-3 border-t border-border bg-card">
			<div className="flex items-center gap-1">
				<button
					onClick={onStop}
					className="w-8 h-8 flex items-center justify-center rounded-lg bg-panel hover:bg-border text-text-muted hover:text-text-primary transition-colors"
					title="Stop"
				>
					⏹
				</button>
				<button
					onClick={playing ? onPause : onPlay}
					className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
						playing
							? "bg-red-500/80 hover:bg-red-500 text-white"
							: "bg-accent hover:bg-accent-soft text-white"
					}`}
					title={playing ? "Pause" : "Play"}
				>
					{playing ? "⏸" : "▶"}
				</button>
			</div>

			<div className="font-mono text-sm text-text-primary bg-panel rounded-lg px-3 py-1.5 border border-border min-w-[7rem] text-center tabular-nums">
				{formatTime(currentPosition)}
			</div>

			<div className="flex-1" />

			<div className="flex items-center gap-2">
				<span className="text-xs text-text-muted">Zoom</span>
				<input
					type="range"
					min={20}
					max={500}
					value={zoom}
					onChange={(e) => onZoomChange(Number(e.target.value))}
					className="w-24 accent-accent"
				/>
				<span className="text-xs text-text-muted w-8">{zoom}</span>
			</div>
		</div>
	);
}
