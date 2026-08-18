import type { TrackEffects, EqBand } from "../../lib/splice/types";
import type { ReverbPreset } from "../../lib/splice/impulseResponses";

interface TrackEffectsPanelProps {
	trackName: string;
	effects: TrackEffects;
	onEffectsChange: (effects: TrackEffects) => void;
	onClose: () => void;
}

function SliderRow({
	label, value, min, max, step, unit, onChange,
}: {
	label: string; value: number; min: number; max: number;
	step: number; unit?: string; onChange: (v: number) => void;
}) {
	return (
		<div className="flex items-center gap-2">
			<span className="text-[10px] text-text-muted w-12 shrink-0">{label}</span>
			<input
				type="range"
				min={min}
				max={max}
				step={step}
				value={value}
				onChange={(e) => onChange(Number(e.target.value))}
				className="flex-1 h-1 accent-accent"
			/>
			<span className="text-[10px] text-text-muted w-10 text-right tabular-nums">
				{value.toFixed(step < 1 ? (step < 0.01 ? 3 : 1) : 0)}{unit ?? ""}
			</span>
		</div>
	);
}

export function TrackEffectsPanel({
	trackName, effects, onEffectsChange, onClose,
}: TrackEffectsPanelProps) {
	const updateEq = (index: number, field: keyof EqBand, value: number) => {
		const newEq = [...effects.eq] as [EqBand, EqBand, EqBand];
		newEq[index] = { ...newEq[index], [field]: value };
		onEffectsChange({ ...effects, eq: newEq });
	};

	const updateCompressor = (field: string, value: number | boolean) => {
		onEffectsChange({
			...effects,
			compressor: { ...effects.compressor, [field]: value },
		});
	};

	return (
		<div className="w-72 border-l border-border bg-card flex flex-col">
			<div className="flex items-center justify-between px-4 py-3 border-b border-border">
				<div>
					<p className="text-[10px] uppercase tracking-widest text-text-muted">Effects</p>
					<p className="text-xs font-semibold text-text-primary truncate">{trackName}</p>
				</div>
				<button
					onClick={onClose}
					className="text-text-muted hover:text-text-primary text-sm"
				>
					✕
				</button>
			</div>

			<div className="flex-1 overflow-y-auto p-4 space-y-4">
				{/* Gain */}
				<section>
					<h3 className="text-[10px] uppercase tracking-widest text-text-muted mb-2">Gain</h3>
					<SliderRow label="Level" value={effects.gain} min={0} max={2} step={0.01} onChange={(v) => onEffectsChange({ ...effects, gain: v })} />
				</section>

				{/* EQ */}
				<section>
					<h3 className="text-[10px] uppercase tracking-widest text-text-muted mb-2">3-Band EQ</h3>
					{["Low", "Mid", "High"].map((band, i) => (
						<div key={band} className="mb-2">
							<span className="text-[10px] text-text-muted font-medium">{band} ({effects.eq[i].frequency} Hz)</span>
							<SliderRow
								label="Gain"
								value={effects.eq[i].gain}
								min={-24}
								max={24}
								step={0.5}
								unit="dB"
								onChange={(v) => updateEq(i, "gain", v)}
							/>
						</div>
					))}
				</section>

				{/* Reverb */}
				<section>
					<div className="flex items-center justify-between mb-2">
						<h3 className="text-[10px] uppercase tracking-widest text-text-muted">Reverb</h3>
						<button
							onClick={() => onEffectsChange({ ...effects, reverbEnabled: !effects.reverbEnabled })}
							className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${
								effects.reverbEnabled
									? "bg-accent/30 text-accent"
									: "bg-panel text-text-muted"
							}`}
						>
							{effects.reverbEnabled ? "ON" : "OFF"}
						</button>
					</div>
					<div className="flex items-center gap-2 mb-2">
						<span className="text-[10px] text-text-muted w-12">Preset</span>
						<select
							value={effects.reverbPreset}
							onChange={(e) => onEffectsChange({ ...effects, reverbPreset: e.target.value as ReverbPreset })}
							className="flex-1 text-xs bg-panel border border-border rounded px-2 py-1 text-text-primary outline-none"
						>
							<option value="room">Room</option>
							<option value="hall">Hall</option>
							<option value="plate">Plate</option>
						</select>
					</div>
					<SliderRow
						label="Mix"
						value={effects.reverbMix}
						min={0}
						max={1}
						step={0.01}
						onChange={(v) => onEffectsChange({ ...effects, reverbMix: v })}
					/>
				</section>

				{/* Compressor */}
				<section>
					<div className="flex items-center justify-between mb-2">
						<h3 className="text-[10px] uppercase tracking-widest text-text-muted">Compressor</h3>
						<button
							onClick={() => updateCompressor("enabled", !effects.compressor.enabled)}
							className={`text-[10px] font-bold px-2 py-0.5 rounded transition-colors ${
								effects.compressor.enabled
									? "bg-accent/30 text-accent"
									: "bg-panel text-text-muted"
							}`}
						>
							{effects.compressor.enabled ? "ON" : "OFF"}
						</button>
					</div>
					<SliderRow label="Thresh" value={effects.compressor.threshold} min={-60} max={0} step={1} unit="dB" onChange={(v) => updateCompressor("threshold", v)} />
					<SliderRow label="Knee" value={effects.compressor.knee} min={0} max={40} step={1} onChange={(v) => updateCompressor("knee", v)} />
					<SliderRow label="Ratio" value={effects.compressor.ratio} min={1} max={20} step={0.5} onChange={(v) => updateCompressor("ratio", v)} />
					<SliderRow label="Attack" value={effects.compressor.attack} min={0} max={1} step={0.001} unit="s" onChange={(v) => updateCompressor("attack", v)} />
					<SliderRow label="Release" value={effects.compressor.release} min={0} max={1} step={0.01} unit="s" onChange={(v) => updateCompressor("release", v)} />
				</section>
			</div>
		</div>
	);
}
