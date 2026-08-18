import { useRef, useCallback, useEffect, useState } from "react";
import type { SamplerConfig, AdsrEnvelope, Slice } from "../../lib/audio/sampler";

interface Props {
	config: SamplerConfig;
	sampleDuration: number;
	sampleName?: string;
	sampleBuffer?: AudioBuffer | null;
	trackColor?: string;
	onConfigChange: (config: SamplerConfig) => void;
	onAutoSlice: (count: number) => void;
	onTransientSlice: () => void;
	onPlaySlice?: (sliceId: string) => void;
}

function AdsrVisualizer({ adsr, width = 200, height = 60 }: { adsr: AdsrEnvelope; width?: number; height?: number }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		canvas.width = width;
		canvas.height = height;
		ctx.clearRect(0, 0, width, height);

		const total = adsr.attack + adsr.decay + 0.3 + adsr.release;
		const scaleX = width / total;
		const padding = 4;
		const drawH = height - padding * 2;

		ctx.beginPath();
		ctx.strokeStyle = "#4d96ff";
		ctx.lineWidth = 2;

		// Start at 0
		let x = 0;
		ctx.moveTo(x, height - padding);

		// Attack: ramp to peak
		x += adsr.attack * scaleX;
		ctx.lineTo(x, padding);

		// Decay: drop to sustain
		x += adsr.decay * scaleX;
		ctx.lineTo(x, height - padding - drawH * adsr.sustain);

		// Sustain: hold
		x += 0.3 * scaleX;
		ctx.lineTo(x, height - padding - drawH * adsr.sustain);

		// Release: drop to 0
		x += adsr.release * scaleX;
		ctx.lineTo(x, height - padding);

		ctx.stroke();

		// Labels
		ctx.fillStyle = "rgba(255,255,255,0.3)";
		ctx.font = "8px monospace";
		ctx.fillText("A", adsr.attack * scaleX / 2 - 3, height - 2);
		ctx.fillText("D", (adsr.attack + adsr.decay / 2) * scaleX - 3, height - 2);
		ctx.fillText("S", (adsr.attack + adsr.decay + 0.15) * scaleX - 3, height - 2);
		ctx.fillText("R", (adsr.attack + adsr.decay + 0.3 + adsr.release / 2) * scaleX - 3, height - 2);
	}, [adsr, width, height]);

	return <canvas ref={canvasRef} width={width} height={height} />;
}

function WaveformDisplay({
	sampleDuration,
	sampleBuffer,
	startOffset,
	endOffset,
	loopStart,
	loopEnd,
	loopEnabled,
	slices,
	color,
	onPlaySlice,
}: {
	sampleDuration: number;
	sampleBuffer?: AudioBuffer | null;
	startOffset: number;
	endOffset: number;
	loopStart: number;
	loopEnd: number;
	loopEnabled: boolean;
	slices: Slice[];
	color?: string;
	onPlaySlice?: (sliceId: string) => void;
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const width = 400;
	const height = 60;

	const toPx = (sec: number) => (sec / sampleDuration) * width;

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const dpr = window.devicePixelRatio || 1;
		canvas.width = width * dpr;
		canvas.height = height * dpr;
		ctx.scale(dpr, dpr);
		ctx.clearRect(0, 0, width, height);

		if (!sampleBuffer || sampleBuffer.length === 0) {
			ctx.strokeStyle = "rgba(255,255,255,0.1)";
			ctx.beginPath();
			ctx.moveTo(0, height / 2);
			ctx.lineTo(width, height / 2);
			ctx.stroke();
			return;
		}

		const data = sampleBuffer.getChannelData(0);
		const bucketSize = Math.ceil(data.length / width);
		const mid = height / 2;
		const waveColor = color ?? "#4d96ff";

		// Draw waveform as min/max per pixel column
		ctx.fillStyle = waveColor;
		ctx.globalAlpha = 0.6;

		for (let px = 0; px < width; px++) {
			const start = px * bucketSize;
			const end = Math.min(start + bucketSize, data.length);
			let min = 0;
			let max = 0;
			for (let i = start; i < end; i++) {
				if (data[i] < min) min = data[i];
				if (data[i] > max) max = data[i];
			}
			const top = mid - max * mid;
			const bottom = mid - min * mid;
			ctx.fillRect(px, top, 1, Math.max(1, bottom - top));
		}

		// RMS envelope overlay (smoother loudness curve)
		ctx.globalAlpha = 0.25;
		const rmsBucketSize = Math.ceil(data.length / width);
		ctx.beginPath();
		for (let px = 0; px < width; px++) {
			const start = px * rmsBucketSize;
			const end = Math.min(start + rmsBucketSize, data.length);
			let sumSq = 0;
			for (let i = start; i < end; i++) {
				sumSq += data[i] * data[i];
			}
			const rms = Math.sqrt(sumSq / (end - start));
			const y = mid - rms * mid;
			if (px === 0) ctx.moveTo(px, y);
			else ctx.lineTo(px, y);
		}
		for (let px = width - 1; px >= 0; px--) {
			const start = px * rmsBucketSize;
			const end = Math.min(start + rmsBucketSize, data.length);
			let sumSq = 0;
			for (let i = start; i < end; i++) {
				sumSq += data[i] * data[i];
			}
			const rms = Math.sqrt(sumSq / (end - start));
			const y = mid + rms * mid;
			ctx.lineTo(px, y);
		}
		ctx.closePath();
		ctx.fillStyle = waveColor;
		ctx.fill();

		// Center line
		ctx.globalAlpha = 0.15;
		ctx.strokeStyle = "#fff";
		ctx.lineWidth = 0.5;
		ctx.beginPath();
		ctx.moveTo(0, mid);
		ctx.lineTo(width, mid);
		ctx.stroke();

		ctx.globalAlpha = 1;
	}, [sampleBuffer, color, width, height]);

	return (
		<div className="relative" style={{ width, height }}>
			{/* Background */}
			<div className="absolute inset-0 bg-card/50 rounded border border-border/30" />

			{/* Waveform canvas */}
			<canvas
				ref={canvasRef}
				style={{ width, height }}
				className="absolute inset-0 rounded"
			/>

			{/* Playback region */}
			<div
				className="absolute top-0 bottom-0 bg-accent/10"
				style={{ left: toPx(startOffset), width: toPx(endOffset - startOffset) }}
			/>

			{/* Loop region */}
			{loopEnabled && (
				<div
					className="absolute top-0 bottom-0 border-l border-r border-green-400/60"
					style={{ left: toPx(loopStart), width: toPx(loopEnd - loopStart) }}
				>
					<div className="absolute inset-0 bg-green-400/5" />
					<span className="absolute top-0 left-0.5 text-[7px] text-green-400/60">L</span>
				</div>
			)}

			{/* Slices */}
			{slices.map((slice) => (
				<div
					key={slice.id}
					className="absolute top-0 bottom-0 border-l border-orange-400/40 cursor-pointer hover:bg-orange-400/10 transition-colors"
					style={{ left: toPx(slice.start), width: toPx(slice.end - slice.start) }}
					onClick={() => onPlaySlice?.(slice.id)}
					title={slice.name}
				>
					<span className="absolute bottom-0.5 left-0.5 text-[6px] text-orange-400/60 truncate max-w-full">
						{slice.name}
					</span>
				</div>
			))}
		</div>
	);
}

export function SamplerEditor({
	config,
	sampleDuration,
	sampleName,
	sampleBuffer,
	trackColor,
	onConfigChange,
	onAutoSlice,
	onTransientSlice,
	onPlaySlice,
}: Props) {
	const [sliceCount, setSliceCount] = useState(8);

	const updateAdsr = useCallback((key: keyof AdsrEnvelope, value: number) => {
		onConfigChange({
			...config,
			adsr: { ...config.adsr, [key]: value },
		});
	}, [config, onConfigChange]);

	return (
		<div className="flex flex-col gap-3 p-2 overflow-y-auto h-full">
			{/* Sample info */}
			<div className="flex items-center gap-2">
				<span className="text-[10px] font-semibold text-text-primary">
					{sampleName ?? "No sample loaded"}
				</span>
				{sampleDuration > 0 && (
					<span className="text-[9px] text-text-muted">
						{sampleDuration.toFixed(2)}s
					</span>
				)}
			</div>

			{/* Waveform display */}
			{sampleDuration > 0 && (
				<WaveformDisplay
					sampleDuration={sampleDuration}
					sampleBuffer={sampleBuffer}
					startOffset={config.startOffset}
					endOffset={config.endOffset}
					loopStart={config.loop.start}
					loopEnd={config.loop.end}
					loopEnabled={config.loop.enabled}
					slices={config.slices}
					color={trackColor}
					onPlaySlice={onPlaySlice}
				/>
			)}

			{/* ADSR */}
			<div className="border border-border/30 rounded p-2 bg-card/20">
				<div className="flex items-center justify-between mb-2">
					<span className="text-[9px] text-text-muted uppercase tracking-wider font-semibold">
						Envelope
					</span>
					<AdsrVisualizer adsr={config.adsr} />
				</div>
				<div className="grid grid-cols-4 gap-2">
					{(["attack", "decay", "sustain", "release"] as const).map((key) => (
						<div key={key} className="flex flex-col gap-0.5">
							<span className="text-[8px] text-text-muted uppercase">{key[0]}</span>
							<input
								type="range"
								min={key === "sustain" ? 0 : 0.001}
								max={key === "sustain" ? 1 : 2}
								step={key === "sustain" ? 0.01 : 0.001}
								value={config.adsr[key]}
								onChange={(e) => updateAdsr(key, Number(e.target.value))}
								className="h-1"
							/>
							<span className="text-[7px] text-text-muted text-center">
								{key === "sustain"
									? `${Math.round(config.adsr[key] * 100)}%`
									: `${(config.adsr[key] * 1000).toFixed(0)}ms`
								}
							</span>
						</div>
					))}
				</div>
			</div>

			{/* Controls row */}
			<div className="flex items-center gap-3 flex-wrap">
				{/* Loop */}
				<div className="flex items-center gap-2 border border-border/30 rounded px-2 py-1 bg-card/20">
					<label className="flex items-center gap-1 cursor-pointer">
						<input
							type="checkbox"
							checked={config.loop.enabled}
							onChange={(e) => onConfigChange({
								...config,
								loop: { ...config.loop, enabled: e.target.checked },
							})}
							className="w-3 h-3"
						/>
						<span className="text-[9px] text-text-secondary">Loop</span>
					</label>
					{config.loop.enabled && sampleDuration > 0 && (
						<>
							<div className="flex items-center gap-1">
								<span className="text-[8px] text-text-muted">S:</span>
								<input
									type="range"
									min={0}
									max={sampleDuration}
									step={0.01}
									value={config.loop.start}
									onChange={(e) => onConfigChange({
										...config,
										loop: { ...config.loop, start: Number(e.target.value) },
									})}
									className="w-12 h-1"
								/>
							</div>
							<div className="flex items-center gap-1">
								<span className="text-[8px] text-text-muted">E:</span>
								<input
									type="range"
									min={0}
									max={sampleDuration}
									step={0.01}
									value={config.loop.end}
									onChange={(e) => onConfigChange({
										...config,
										loop: { ...config.loop, end: Number(e.target.value) },
									})}
									className="w-12 h-1"
								/>
							</div>
						</>
					)}
				</div>

				{/* Reverse */}
				<label className="flex items-center gap-1 cursor-pointer border border-border/30 rounded px-2 py-1 bg-card/20">
					<input
						type="checkbox"
						checked={config.reverse}
						onChange={(e) => onConfigChange({ ...config, reverse: e.target.checked })}
						className="w-3 h-3"
					/>
					<span className="text-[9px] text-text-secondary">Reverse</span>
				</label>

				{/* Root note */}
				<div className="flex items-center gap-1 border border-border/30 rounded px-2 py-1 bg-card/20">
					<span className="text-[8px] text-text-muted">Root</span>
					<input
						type="number"
						min={0}
						max={127}
						value={config.rootNote}
						onChange={(e) => onConfigChange({ ...config, rootNote: Number(e.target.value) })}
						className="w-8 bg-transparent text-[9px] text-text-primary text-center outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
					/>
				</div>

				{/* Gain */}
				<div className="flex items-center gap-1 border border-border/30 rounded px-2 py-1 bg-card/20">
					<span className="text-[8px] text-text-muted">Gain</span>
					<input
						type="range"
						min={0}
						max={200}
						value={Math.round(config.gain * 100)}
						onChange={(e) => onConfigChange({ ...config, gain: Number(e.target.value) / 100 })}
						className="w-14 h-1"
					/>
					<span className="text-[8px] text-text-muted w-6 text-right">
						{Math.round(config.gain * 100)}%
					</span>
				</div>
			</div>

			{/* Slicing */}
			{sampleDuration > 0 && (
				<div className="border border-border/30 rounded p-2 bg-card/20">
					<div className="flex items-center justify-between mb-1">
						<span className="text-[9px] text-text-muted uppercase tracking-wider font-semibold">
							Slice Mode
						</span>
						<span className="text-[8px] text-text-muted">
							{config.slices.length} slices
						</span>
					</div>
					<div className="flex items-center gap-2">
						<div className="flex items-center gap-1">
							<input
								type="number"
								min={2}
								max={64}
								value={sliceCount}
								onChange={(e) => setSliceCount(Number(e.target.value))}
								className="w-8 bg-panel border border-border/50 rounded px-1 py-0.5 text-[9px] text-text-primary outline-none text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
							/>
							<button
								onClick={() => onAutoSlice(sliceCount)}
								className="px-2 py-0.5 text-[9px] font-medium text-text-muted hover:text-accent bg-panel hover:bg-panel-hover rounded border border-border/50 transition-colors"
							>
								Equal Slice
							</button>
						</div>
						<button
							onClick={onTransientSlice}
							className="px-2 py-0.5 text-[9px] font-medium text-text-muted hover:text-accent bg-panel hover:bg-panel-hover rounded border border-border/50 transition-colors"
						>
							Transient Slice
						</button>
						{config.slices.length > 0 && (
							<button
								onClick={() => onConfigChange({ ...config, slices: [] })}
								className="px-2 py-0.5 text-[9px] font-medium text-red-400/60 hover:text-red-400 bg-panel hover:bg-panel-hover rounded border border-border/50 transition-colors"
							>
								Clear
							</button>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
