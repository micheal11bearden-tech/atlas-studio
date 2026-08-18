import { BEAT_STARTERS, type BeatStarter } from "../../lib/beatlab/starters";

interface Props {
	open: boolean;
	onSelect: (starter: BeatStarter) => void;
	onStartBlank: () => void;
}

export function StarterPicker({ open, onSelect, onStartBlank }: Props) {
	if (!open) return null;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
			<div className="bg-card border border-border rounded-xl p-8 max-w-lg w-full shadow-2xl">
				<h2 className="text-center text-lg font-bold text-text-primary mb-6">
					Pick a vibe to get started
				</h2>
				<div className="grid grid-cols-3 gap-3 mb-6">
					{BEAT_STARTERS.map((starter) => (
						<button
							key={starter.id}
							onClick={() => onSelect(starter)}
							className="flex flex-col items-center gap-1 p-4 rounded-lg bg-panel hover:bg-panel-hover border border-border/50 hover:border-accent transition-all"
						>
							<span className="text-sm font-semibold text-text-primary">
								{starter.name}
							</span>
							<span className="text-[10px] text-text-muted">
								{starter.bpm} BPM
							</span>
						</button>
					))}
				</div>
				<div className="text-center">
					<button
						onClick={onStartBlank}
						className="px-4 py-2 text-sm text-text-muted hover:text-text-primary border border-border/50 rounded-lg hover:bg-panel transition-colors"
					>
						Start blank
					</button>
				</div>
			</div>
		</div>
	);
}
