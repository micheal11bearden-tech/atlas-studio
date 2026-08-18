import { useCallback, useMemo } from "react";
import type { SynthPatch, OscillatorConfig, FilterConfig, AdsrEnvelope, LfoConfig } from "../../lib/audio/synth";
import { SYNTH_PRESETS, PRESET_CATEGORIES } from "../../lib/audio/synthPresets";
import { Knob } from "./Knob";

interface Props {
	patch: SynthPatch;
	onChange: (patch: SynthPatch) => void;
}

// ── ADSR Visualizer ────────────────────────────────────────

function AdsrVisualizer({ envelope, label }: { envelope: AdsrEnvelope; label: string }) {
	const w = 120;
	const h = 40;
	const pad = 2;

	const totalTime = envelope.attack + envelope.decay + 0.3 + envelope.release;
	const scale = (w - pad * 2) / totalTime;

	const x0 = pad;
	const x1 = x0 + envelope.attack * scale;
	const x2 = x1 + envelope.decay * scale;
	const x3 = x2 + 0.3 * scale;
	const x4 = x3 + envelope.release * scale;

	const yBottom = h - pad;
	const yTop = pad;
	const ySustain = yBottom - envelope.sustain * (yBottom - yTop);

	const path = `M ${x0} ${yBottom} L ${x1} ${yTop} L ${x2} ${ySustain} L ${x3} ${ySustain} L ${x4} ${yBottom}`;

	return (
		<div className="flex flex-col items-center gap-0.5">
			<svg width={w} height={h} className="rounded" style={{ background: "var(--color-panel)" }}>
				<path
					d={path}
					fill="none"
					stroke="var(--color-brand)"
					strokeWidth={1.5}
					strokeLinejoin="round"
				/>
				{/* Phase labels */}
				<text x={x1} y={h - 1} textAnchor="middle" fontSize={6} fill="var(--color-text-muted)">A</text>
				<text x={(x1 + x2) / 2} y={h - 1} textAnchor="middle" fontSize={6} fill="var(--color-text-muted)">D</text>
				<text x={(x2 + x3) / 2} y={h - 1} textAnchor="middle" fontSize={6} fill="var(--color-text-muted)">S</text>
				<text x={(x3 + x4) / 2} y={h - 1} textAnchor="middle" fontSize={6} fill="var(--color-text-muted)">R</text>
			</svg>
			<span className="text-[7px] uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
				{label}
			</span>
		</div>
	);
}

// ── Section wrapper ────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-1.5">
			<span className="text-[8px] uppercase tracking-widest font-bold" style={{ color: "var(--color-text-muted)" }}>
				{title}
			</span>
			<div className="flex items-start gap-2 flex-wrap">
				{children}
			</div>
		</div>
	);
}

// ── Main Component ─────────────────────────────────────────

export function SynthEditor({ patch, onChange }: Props) {

	const updateOsc = useCallback((index: number, changes: Partial<OscillatorConfig>) => {
		const oscillators = patch.oscillators.map((osc, i) =>
			i === index ? { ...osc, ...changes } : osc,
		);
		onChange({ ...patch, oscillators });
	}, [patch, onChange]);

	const updateFilter = useCallback((changes: Partial<FilterConfig>) => {
		onChange({ ...patch, filter: { ...patch.filter, ...changes } });
	}, [patch, onChange]);

	const updateAmpEnv = useCallback((changes: Partial<AdsrEnvelope>) => {
		onChange({ ...patch, ampEnvelope: { ...patch.ampEnvelope, ...changes } });
	}, [patch, onChange]);

	const updateFilterEnv = useCallback((changes: Partial<AdsrEnvelope>) => {
		onChange({ ...patch, filterEnvelope: { ...patch.filterEnvelope, ...changes } });
	}, [patch, onChange]);

	const updateLfo = useCallback((changes: Partial<LfoConfig>) => {
		onChange({ ...patch, lfo: { ...patch.lfo, ...changes } });
	}, [patch, onChange]);

	const addOscillator = useCallback(() => {
		if (patch.oscillators.length >= 3) return;
		onChange({
			...patch,
			oscillators: [
				...patch.oscillators,
				{ type: "sawtooth", detune: 0, gain: 0.3, octaveOffset: 0 },
			],
		});
	}, [patch, onChange]);

	const removeOscillator = useCallback((index: number) => {
		if (patch.oscillators.length <= 1) return;
		onChange({
			...patch,
			oscillators: patch.oscillators.filter((_, i) => i !== index),
		});
	}, [patch, onChange]);

	const selectPreset = useCallback((name: string) => {
		const preset = SYNTH_PRESETS.find((p) => p.name === name);
		if (preset) onChange({ ...preset });
	}, [onChange]);

	const groupedCategories = useMemo(() => Object.entries(PRESET_CATEGORIES), []);

	return (
		<div className="flex gap-4 p-2 overflow-x-auto text-text-primary" style={{ fontSize: "11px" }}>
			{/* Preset selector */}
			<Section title="Preset">
				<select
					value={patch.name}
					onChange={(e) => selectPreset(e.target.value)}
					className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary w-[120px]"
				>
					{groupedCategories.map(([cat, names]) => (
						<optgroup key={cat} label={cat}>
							{names.map((name) => (
								<option key={name} value={name}>{name}</option>
							))}
						</optgroup>
					))}
				</select>
			</Section>

			{/* Oscillators */}
			<Section title="Oscillators">
				{patch.oscillators.map((osc, i) => (
					<div key={i} className="flex flex-col gap-1 p-1 rounded border border-border/50" style={{ background: "var(--color-panel)" }}>
						<div className="flex items-center gap-1">
							<select
								value={osc.type}
								onChange={(e) => updateOsc(i, { type: e.target.value as OscillatorConfig["type"] })}
								className="bg-card border border-border rounded px-1 py-0.5 text-[9px] text-text-primary"
							>
								<option value="sine">Sine</option>
								<option value="square">Square</option>
								<option value="sawtooth">Saw</option>
								<option value="triangle">Tri</option>
							</select>
							{patch.oscillators.length > 1 && (
								<button
									onClick={() => removeOscillator(i)}
									className="text-[9px] text-text-muted hover:text-red-400 px-1"
								>
									×
								</button>
							)}
						</div>
						<div className="flex gap-1">
							<Knob
								value={osc.gain}
								min={0}
								max={1}
								label="Gain"
								onChange={(v) => updateOsc(i, { gain: v })}
								size={28}
							/>
							<Knob
								value={osc.detune}
								min={-100}
								max={100}
								label="Detune"
								onChange={(v) => updateOsc(i, { detune: Math.round(v) })}
								size={28}
							/>
							<Knob
								value={osc.octaveOffset}
								min={-2}
								max={2}
								label="Oct"
								onChange={(v) => updateOsc(i, { octaveOffset: Math.round(v) })}
								size={28}
							/>
						</div>
					</div>
				))}
				{patch.oscillators.length < 3 && (
					<button
						onClick={addOscillator}
						className="self-center px-2 py-1 text-[9px] rounded border border-dashed border-border text-text-muted hover:text-brand hover:border-brand transition-colors"
					>
						+ Osc
					</button>
				)}
			</Section>

			{/* Filter */}
			<Section title="Filter">
				<div className="flex flex-col gap-1">
					<select
						value={patch.filter.type}
						onChange={(e) => updateFilter({ type: e.target.value as FilterConfig["type"] })}
						className="bg-panel border border-border rounded px-1 py-0.5 text-[9px] text-text-primary"
					>
						<option value="lowpass">LP</option>
						<option value="highpass">HP</option>
						<option value="bandpass">BP</option>
						<option value="notch">Notch</option>
					</select>
					<div className="flex gap-1">
						<Knob
							value={patch.filter.frequency}
							min={20}
							max={20000}
							label="Freq"
							onChange={(v) => updateFilter({ frequency: v })}
							size={28}
						/>
						<Knob
							value={patch.filter.resonance}
							min={0.1}
							max={30}
							label="Res"
							onChange={(v) => updateFilter({ resonance: v })}
							size={28}
						/>
					</div>
				</div>
			</Section>

			{/* Amp Envelope */}
			<Section title="Amp Envelope">
				<div className="flex flex-col gap-1">
					<AdsrVisualizer envelope={patch.ampEnvelope} label="Amp" />
					<div className="flex gap-1">
						<Knob value={patch.ampEnvelope.attack} min={0.005} max={5} label="A" onChange={(v) => updateAmpEnv({ attack: v })} size={28} />
						<Knob value={patch.ampEnvelope.decay} min={0.005} max={5} label="D" onChange={(v) => updateAmpEnv({ decay: v })} size={28} />
						<Knob value={patch.ampEnvelope.sustain} min={0} max={1} label="S" onChange={(v) => updateAmpEnv({ sustain: v })} size={28} />
						<Knob value={patch.ampEnvelope.release} min={0.005} max={10} label="R" onChange={(v) => updateAmpEnv({ release: v })} size={28} />
					</div>
				</div>
			</Section>

			{/* Filter Envelope */}
			<Section title="Filter Envelope">
				<div className="flex flex-col gap-1">
					<AdsrVisualizer envelope={patch.filterEnvelope} label="Filter" />
					<div className="flex gap-1">
						<Knob value={patch.filterEnvelope.attack} min={0.005} max={5} label="A" onChange={(v) => updateFilterEnv({ attack: v })} size={28} />
						<Knob value={patch.filterEnvelope.decay} min={0.005} max={5} label="D" onChange={(v) => updateFilterEnv({ decay: v })} size={28} />
						<Knob value={patch.filterEnvelope.sustain} min={0} max={1} label="S" onChange={(v) => updateFilterEnv({ sustain: v })} size={28} />
						<Knob value={patch.filterEnvelope.release} min={0.005} max={10} label="R" onChange={(v) => updateFilterEnv({ release: v })} size={28} />
					</div>
				</div>
			</Section>

			{/* LFO */}
			<Section title="LFO">
				<div className="flex flex-col gap-1">
					<div className="flex gap-1">
						<select
							value={patch.lfo.type}
							onChange={(e) => updateLfo({ type: e.target.value as LfoConfig["type"] })}
							className="bg-panel border border-border rounded px-1 py-0.5 text-[9px] text-text-primary"
						>
							<option value="sine">Sine</option>
							<option value="square">Square</option>
							<option value="sawtooth">Saw</option>
							<option value="triangle">Tri</option>
						</select>
						<select
							value={patch.lfo.target}
							onChange={(e) => updateLfo({ target: e.target.value as LfoConfig["target"] })}
							className="bg-panel border border-border rounded px-1 py-0.5 text-[9px] text-text-primary"
						>
							<option value="pitch">Pitch</option>
							<option value="filter">Filter</option>
							<option value="amplitude">Amp</option>
						</select>
					</div>
					<div className="flex gap-1">
						<Knob value={patch.lfo.rate} min={0.01} max={50} label="Rate" onChange={(v) => updateLfo({ rate: v })} size={28} />
						<Knob value={patch.lfo.depth} min={0} max={1} label="Depth" onChange={(v) => updateLfo({ depth: v })} size={28} />
					</div>
				</div>
			</Section>
		</div>
	);
}
