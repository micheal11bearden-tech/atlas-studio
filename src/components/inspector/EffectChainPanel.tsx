import { ALL_EFFECT_TYPES, EFFECT_PARAM_DEFS, createEffectInstance, type EffectType, type EffectInstance } from "../../lib/video/effects/types";
import { InspectorSlider } from "../InspectorSlider";

interface EffectChainPanelProps {
	effects: EffectInstance[];
	onChange: (effects: EffectInstance[]) => void;
}

export function EffectChainPanel({ effects, onChange }: EffectChainPanelProps) {
	const addEffect = (type: EffectType) => {
		onChange([...effects, createEffectInstance(type)]);
	};

	const removeEffect = (id: string) => {
		onChange(effects.filter((e) => e.id !== id));
	};

	const toggleEffect = (id: string) => {
		onChange(effects.map((e) => e.id === id ? { ...e, enabled: !e.enabled } : e));
	};

	const updateParam = (id: string, key: string, value: number) => {
		onChange(effects.map((e) =>
			e.id === id ? { ...e, params: { ...e.params, [key]: value } } : e,
		));
	};

	const HIDDEN_EFFECT_TYPES = new Set<string>(["highlights", "shadows", "directional_blur", "radial_blur", "sharpen", "chroma_key"]);

	const unusedTypes = ALL_EFFECT_TYPES.filter(
		(t) => t !== "speed" && !HIDDEN_EFFECT_TYPES.has(t) && !effects.some((e) => e.type === t),
	);

	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Effects</p>

			{effects.length === 0 && (
				<p className="text-[11px] text-text-muted mb-2">No effects applied</p>
			)}

			<div className="space-y-3">
				{effects.map((fx) => {
					const defs = EFFECT_PARAM_DEFS[fx.type];
					return (
						<div key={fx.id} className={`rounded-md border p-2 ${fx.enabled ? "border-border" : "border-border/30 opacity-50"}`}>
							<div className="flex items-center justify-between mb-1.5">
								<button
									type="button"
									onClick={() => toggleEffect(fx.id)}
									className="text-[10px] font-semibold text-text-primary capitalize"
								>
									{fx.type.replace(/_/g, " ")}
								</button>
								<button
									type="button"
									onClick={() => removeEffect(fx.id)}
									className="text-[10px] text-text-muted hover:text-red-400 transition-colors"
								>
									&#x2715;
								</button>
							</div>
							{defs.map((def) => (
								<InspectorSlider
									key={def.key}
									label={def.label}
									value={fx.params[def.key] ?? def.defaultValue}
									min={def.min}
									max={def.max}
									step={def.step}
									defaultValue={def.defaultValue}
									formatValue={def.unit ? (v) => `${v.toFixed(2)}${def.unit}` : undefined}
									onChange={(v) => updateParam(fx.id, def.key, v)}
								/>
							))}
						</div>
					);
				})}
			</div>

			{unusedTypes.length > 0 && (
				<div className="mt-3">
					<select
						className="w-full text-[11px] bg-panel border border-border/50 rounded px-2 py-1 text-text-muted focus:border-accent focus:outline-none"
						value=""
						onChange={(e) => {
							if (e.target.value) addEffect(e.target.value as EffectType);
						}}
					>
						<option value="">+ Add effect...</option>
						{unusedTypes.map((type) => (
							<option key={type} value={type}>
								{type.replace(/_/g, " ")}
							</option>
						))}
					</select>
				</div>
			)}

			{effects.length > 0 && (
				<button
					type="button"
					onClick={() => onChange([])}
					className="mt-3 w-full text-[11px] text-accent hover:text-accent-soft py-1 rounded transition-colors"
				>
					Clear All Effects
				</button>
			)}
		</div>
	);
}
