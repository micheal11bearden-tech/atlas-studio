import { type EffectConfig, getParamRange } from "../../lib/audio/effects";
import { Knob } from "./Knob";

// Human-readable short labels for param keys
const PARAM_LABELS: Record<string, string> = {
	frequency: "Freq",
	Q: "Q",
	type: "Type",
	time: "Time",
	feedback: "Fdbk",
	mix: "Mix",
	decay: "Decay",
	amount: "Amt",
	threshold: "Thresh",
	ratio: "Ratio",
	attack: "Atk",
	release: "Rel",
	// EQ
	lowFreq: "LoFrq",
	lowGain: "LoGn",
	lowQ: "LoQ",
	midFreq: "MdFrq",
	midGain: "MdGn",
	midQ: "MdQ",
	highFreq: "HiFrq",
	highGain: "HiGn",
	highQ: "HiQ",
	// Chorus / Phaser / Sidechain
	rate: "Rate",
	depth: "Depth",
	// Phaser
	stages: "Stgs",
	// Limiter
	ceiling: "Ceil",
	// Bitcrusher
	bits: "Bits",
	downsample: "Dnsmp",
};

// Short uppercase display label for effect type
const EFFECT_LABELS: Record<string, string> = {
	filter: "FILTER",
	delay: "DELAY",
	reverb: "REVERB",
	distortion: "CRUSH",
	compressor: "COMP",
	eq: "EQ",
	chorus: "CHORUS",
	phaser: "PHASER",
	gate: "GATE",
	limiter: "LIMITER",
	sidechain: "S/CHAIN",
	bitcrusher: "BITCRSH",
};

interface Props {
	config: EffectConfig;
	index: number;
	onToggle: () => void;
	onRemove: () => void;
	onSetParam: (param: string, value: number) => void;
}

export function EffectModule({ config, index: _index, onToggle, onRemove, onSetParam }: Props) {
	const enabled = config.enabled;

	return (
		<div
			className="rounded-lg border min-w-[120px] flex-shrink-0 transition-all"
			style={{
				borderColor: enabled ? "var(--color-brand)" : "var(--color-border)",
				backgroundColor: enabled
					? "rgba(244,208,138,0.04)"
					: "var(--color-card)",
				opacity: enabled ? 1 : 0.5,
			}}
		>
			{/* Header */}
			<div className="flex items-center justify-between px-2 py-1.5 gap-2">
				{/* Toggle dot */}
				<button
					onClick={onToggle}
					className="w-2 h-2 rounded-full shrink-0 transition-colors"
					style={{
						backgroundColor: enabled
							? "var(--color-brand)"
							: "var(--color-border)",
					}}
					title={enabled ? "Disable effect" : "Enable effect"}
				/>

				{/* Effect type label */}
				<span
					className="text-[9px] font-bold uppercase tracking-wider flex-1"
					style={{ color: enabled ? "var(--color-brand)" : "var(--color-text-muted)" }}
				>
					{EFFECT_LABELS[config.type] ?? config.type.toUpperCase()}
				</span>

				{/* Remove button */}
				<button
					onClick={onRemove}
					className="text-[10px] leading-none hover:text-red-400 transition-colors shrink-0"
					style={{ color: "var(--color-text-muted)" }}
					title="Remove effect"
				>
					×
				</button>
			</div>

			{/* Knobs body */}
			<div className="flex flex-row flex-wrap gap-2 px-2 pb-2 justify-center">
				{Object.entries(config.params).map(([param, val]) => {
					const [min, max] = getParamRange(config.type, param);
					return (
						<Knob
							key={param}
							value={val}
							min={min}
							max={max}
							label={PARAM_LABELS[param] ?? param}
							onChange={(next) => onSetParam(param, next)}
							size={36}
							color={enabled ? "var(--color-brand)" : "var(--color-border)"}
						/>
					);
				})}
			</div>
		</div>
	);
}
