import { useMemo } from "react";
import type { PianoNote } from "../../lib/audio/trackConfig";
import { detectScale } from "../../lib/audio/chords";
import type { ScaleName } from "../../lib/audio/scales";

interface Props {
	notes: PianoNote[];
	onApply: (root: number, scale: ScaleName) => void;
}

export function ScaleDetector({ notes, onApply }: Props) {
	const matches = useMemo(() => {
		const midiValues = notes.map((n) => n.pitch);
		return detectScale(midiValues, 5);
	}, [notes]);

	if (matches.length === 0) {
		return (
			<div className="flex items-center px-3 py-1 text-[9px] text-text-muted italic">
				Add notes to detect key...
			</div>
		);
	}

	return (
		<div className="flex items-center gap-1 px-3 py-1 overflow-x-auto">
			<span className="text-[7px] text-text-muted uppercase tracking-wider shrink-0 mr-1">Detected</span>
			{matches.map((m, i) => (
				<button
					key={`${m.root}-${m.scale}`}
					onClick={() => onApply(m.root, m.scale)}
					className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-colors shrink-0 ${
						i === 0
							? "border-green-500/40 bg-green-500/10 hover:bg-green-500/20"
							: "border-border/40 hover:bg-card/50"
					}`}
					title={`${m.matchedNotes}/${m.totalNotes} notes match (${Math.round(m.score * 100)}%)`}
				>
					<span className="text-[9px] font-bold text-text-primary">
						{m.rootName} {m.scale}
					</span>
					<span className={`text-[7px] ${i === 0 ? "text-green-400" : "text-text-muted"}`}>
						{Math.round(m.score * 100)}%
					</span>
				</button>
			))}
		</div>
	);
}
