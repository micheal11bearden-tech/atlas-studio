import { useState, useCallback, useMemo } from "react";
import { PRESET_CATEGORIES, getPresetByName } from "../../lib/audio/synthPresets";
import type { SynthPatch } from "../../lib/audio/synth";

interface Props {
	trackId: string | null;
	currentPatchName: string | undefined;
	onSelectPatch: (patch: SynthPatch) => void;
	onPreviewNote?: (note: number, velocity: number, duration: number) => void;
}

export function InstrumentPicker({ trackId, currentPatchName, onSelectPatch, onPreviewNote }: Props) {
	const categories = useMemo(() => Object.keys(PRESET_CATEGORIES), []);
	const [selectedCategory, setSelectedCategory] = useState(categories[0]);

	const presetsInCategory = useMemo(() => {
		const names = PRESET_CATEGORIES[selectedCategory] ?? [];
		return names.map((n) => getPresetByName(n)).filter(Boolean) as SynthPatch[];
	}, [selectedCategory]);

	const handleSelect = useCallback((preset: SynthPatch) => {
		onSelectPatch(preset);
		onPreviewNote?.(60, 0.8, 0.3);
	}, [onSelectPatch, onPreviewNote]);

	if (!trackId) {
		return (
			<div className="flex items-center justify-center h-full text-text-muted text-[11px] py-4">
				Select a track to choose an instrument
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 p-2 overflow-y-auto">
			{/* Category tabs */}
			<div className="flex flex-wrap gap-1">
				{categories.map((cat) => (
					<button
						key={cat}
						onClick={() => setSelectedCategory(cat)}
						className={`px-2 py-0.5 rounded text-[9px] font-semibold transition-colors ${
							selectedCategory === cat
								? "bg-accent text-white"
								: "bg-card text-text-muted hover:text-text-secondary border border-border/50"
						}`}
					>
						{cat}
					</button>
				))}
			</div>

			{/* Preset grid */}
			<div className="grid grid-cols-2 gap-1">
				{presetsInCategory.map((preset) => {
					const isActive = currentPatchName === preset.name;
					return (
						<button
							key={preset.name}
							onClick={() => handleSelect(preset)}
							className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-left transition-colors ${
								isActive
									? "bg-accent/20 border border-accent/50 text-text-primary"
									: "bg-card/50 border border-border/30 text-text-secondary hover:bg-card hover:border-border"
							}`}
						>
							<span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? "bg-accent" : "bg-text-muted/30"}`} />
							<span className="text-[10px] font-medium truncate">{preset.name}</span>
						</button>
					);
				})}
			</div>

			{/* Current selection info */}
			{currentPatchName && (
				<div className="text-[8px] text-text-muted/60 uppercase tracking-wider mt-1">
					Active: {currentPatchName}
				</div>
			)}
		</div>
	);
}
