import { InspectorSlider } from "../InspectorSlider";
import type { ClipEffects } from "../../lib/encoding/types";
import { DEFAULT_EFFECTS } from "../../lib/encoding/types";

interface EffectsPanelProps {
	effects: ClipEffects;
	onChange: (effects: ClipEffects) => void;
}

export function EffectsPanel({ effects, onChange }: EffectsPanelProps) {
	const update = (key: keyof ClipEffects, value: number) => {
		onChange({ ...effects, [key]: value });
	};

	const isDefault =
		effects.brightness === DEFAULT_EFFECTS.brightness &&
		effects.contrast === DEFAULT_EFFECTS.contrast &&
		effects.saturation === DEFAULT_EFFECTS.saturation &&
		effects.speed === DEFAULT_EFFECTS.speed;

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Effects</p>
			<div className="space-y-3">
				<InspectorSlider
					label="Brightness"
					value={effects.brightness}
					min={0}
					max={2}
					step={0.01}
					defaultValue={DEFAULT_EFFECTS.brightness}
					onChange={(v) => update("brightness", v)}
				/>
				<InspectorSlider
					label="Contrast"
					value={effects.contrast}
					min={0}
					max={3}
					step={0.01}
					defaultValue={DEFAULT_EFFECTS.contrast}
					onChange={(v) => update("contrast", v)}
				/>
				<InspectorSlider
					label="Saturation"
					value={effects.saturation}
					min={0}
					max={3}
					step={0.01}
					defaultValue={DEFAULT_EFFECTS.saturation}
					onChange={(v) => update("saturation", v)}
				/>
				<InspectorSlider
					label="Speed"
					value={effects.speed}
					min={0.25}
					max={4}
					step={0.05}
					defaultValue={DEFAULT_EFFECTS.speed}
					formatValue={(v) => `${v.toFixed(2)}x`}
					onChange={(v) => update("speed", v)}
				/>
			</div>
			{!isDefault && (
				<button
					type="button"
					onClick={() => onChange({ ...DEFAULT_EFFECTS })}
					className="mt-3 w-full text-[11px] text-accent hover:text-accent-soft py-1 rounded transition-colors"
				>
					Reset All
				</button>
			)}
		</div>
	);
}
