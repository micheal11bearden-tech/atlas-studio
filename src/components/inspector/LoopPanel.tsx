import type { LoopRegion } from "../../lib/encoding/types";

interface LoopPanelProps {
	loopCount: number;
	loopRegions: LoopRegion[];
	clipDurationSec: number;
	onLoopCountChange: (count: number) => void;
	onLoopRegionsChange: (regions: LoopRegion[]) => void;
}

export function LoopPanel({
	loopCount,
	loopRegions,
	clipDurationSec,
	onLoopCountChange,
	onLoopRegionsChange,
}: LoopPanelProps) {
	const addRegion = () => {
		const durationMs = clipDurationSec * 1000;
		const newRegion: LoopRegion = {
			inPointMs: 0,
			outPointMs: Math.min(durationMs, 1000),
			repeatCount: 2,
		};
		onLoopRegionsChange([...loopRegions, newRegion]);
	};

	const updateRegion = (index: number, updates: Partial<LoopRegion>) => {
		const next = loopRegions.map((r, i) =>
			i === index ? { ...r, ...updates } : r,
		);
		onLoopRegionsChange(next);
	};

	const removeRegion = (index: number) => {
		onLoopRegionsChange(loopRegions.filter((_, i) => i !== index));
	};

	const durationMs = clipDurationSec * 1000;

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Loop</p>

			{/* Full clip repeat */}
			<div className="flex justify-between items-center mb-3">
				<span className="text-[11px] text-text-muted">Repeat clip</span>
				<div className="flex items-center gap-1">
					<button
						onClick={() => onLoopCountChange(Math.max(1, loopCount - 1))}
						disabled={loopCount <= 1}
						className="w-5 h-5 rounded bg-panel hover:bg-border text-[10px] text-text-muted hover:text-text-primary flex items-center justify-center transition-colors disabled:opacity-30"
					>
						−
					</button>
					<span className="w-8 text-center text-[11px] text-text-primary font-mono">
						{loopCount}×
					</span>
					<button
						onClick={() => onLoopCountChange(Math.min(20, loopCount + 1))}
						disabled={loopCount >= 20}
						className="w-5 h-5 rounded bg-panel hover:bg-border text-[10px] text-text-muted hover:text-text-primary flex items-center justify-center transition-colors disabled:opacity-30"
					>
						+
					</button>
				</div>
			</div>

			{/* Section loops */}
			<div className="border-t border-border/50 pt-2">
				<div className="flex justify-between items-center mb-2">
					<span className="text-[11px] text-text-muted">Section loops</span>
					<button
						onClick={addRegion}
						className="text-[10px] text-accent hover:text-accent-soft transition-colors"
					>
						+ Add
					</button>
				</div>

				{loopRegions.length > 0 && (
					<div className="space-y-2">
						{loopRegions.map((region, i) => (
							<div key={i} className="bg-panel rounded p-2 space-y-1.5">
								<div className="flex justify-between items-center">
									<span className="text-[10px] text-text-tertiary">Region {i + 1}</span>
									<button
										onClick={() => removeRegion(i)}
										className="text-[10px] text-red-400 hover:text-red-300 transition-colors"
									>
										✕
									</button>
								</div>
								<div className="flex gap-2">
									<label className="flex-1">
										<span className="text-[9px] text-text-muted block mb-0.5">In (ms)</span>
										<input
											type="number"
											value={region.inPointMs}
											min={0}
											max={region.outPointMs - 1}
											step={100}
											onChange={(e) => updateRegion(i, {
												inPointMs: Math.max(0, Math.min(Number(e.target.value), region.outPointMs - 1)),
											})}
											className="w-full bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono"
										/>
									</label>
									<label className="flex-1">
										<span className="text-[9px] text-text-muted block mb-0.5">Out (ms)</span>
										<input
											type="number"
											value={region.outPointMs}
											min={region.inPointMs + 1}
											max={durationMs}
											step={100}
											onChange={(e) => updateRegion(i, {
												outPointMs: Math.max(region.inPointMs + 1, Math.min(Number(e.target.value), durationMs)),
											})}
											className="w-full bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono"
										/>
									</label>
									<label className="w-14">
										<span className="text-[9px] text-text-muted block mb-0.5">Count</span>
										<input
											type="number"
											value={region.repeatCount}
											min={2}
											max={20}
											onChange={(e) => updateRegion(i, {
												repeatCount: Math.max(2, Math.min(20, Number(e.target.value))),
											})}
											className="w-full bg-card text-[10px] text-text-primary px-1.5 py-0.5 rounded border border-border font-mono"
										/>
									</label>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
