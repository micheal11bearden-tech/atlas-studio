import type { TrackSource } from "../../lib/audio/trackConfig";

interface Props {
	source: TrackSource;
	onChange: (source: TrackSource) => void;
}

const SOURCES: { key: TrackSource; label: string }[] = [
	{ key: "sample", label: "SMP" },
	{ key: "synth", label: "SYN" },
	{ key: "soundfont", label: "SF" },
	{ key: "ai", label: "AI" },
];

export function TrackSourceSelector({ source, onChange }: Props) {
	return (
		<div className="flex gap-0.5" data-tooltip-target="track-source">
			{SOURCES.map((s) => (
				<button
					key={s.key}
					onClick={() => onChange(s.key)}
					className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${
						source === s.key
							? "bg-accent text-white"
							: "bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
					}`}
				>
					{s.label}
				</button>
			))}
		</div>
	);
}
