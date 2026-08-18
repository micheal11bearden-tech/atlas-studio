import type { TrackMode } from "../../lib/audio/trackConfig";

interface Props {
	mode: TrackMode;
	onChange: (mode: TrackMode) => void;
}

export function TrackModeToggle({ mode, onChange }: Props) {
	return (
		<div className="flex gap-0.5" data-tooltip-target="track-mode">
			<button
				onClick={() => onChange("rhythm")}
				className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${
					mode === "rhythm"
						? "bg-brand text-white"
						: "bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
				}`}
			>
				RHYTHM
			</button>
			<button
				onClick={() => onChange("melody")}
				className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${
					mode === "melody"
						? "bg-brand text-white"
						: "bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
				}`}
			>
				MELODY
			</button>
		</div>
	);
}
