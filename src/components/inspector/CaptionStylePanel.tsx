import { useState } from "react";
import { InspectorSlider } from "../InspectorSlider";
import type {
	CaptionStyle,
	CaptionAnimation,
	CaptionPosition,
	TranscriptionStatus,
} from "../../lib/captions/types";
import { CAPTION_PRESETS, DEFAULT_CAPTION_STYLE } from "../../lib/captions/types";

interface CaptionStylePanelProps {
	style: CaptionStyle;
	onStyleChange: (style: CaptionStyle) => void;
	onApplyPreset: (presetId: string) => void;
	onTranscribe: () => void;
	onImport: () => void;
	onExport: () => void;
	onClear: () => void;
	transcriptionStatus: TranscriptionStatus;
	transcriptionMessage: string;
	hasEntries: boolean;
}

const FONT_OPTIONS = [
	{ value: "Inter, sans-serif", label: "Inter" },
	{ value: "Impact, sans-serif", label: "Impact" },
	{ value: "'Courier New', monospace", label: "Courier" },
	{ value: "Arial, sans-serif", label: "Arial" },
	{ value: "Georgia, serif", label: "Georgia" },
];

const POSITION_OPTIONS: { value: CaptionPosition; label: string }[] = [
	{ value: "bottom-center", label: "Bottom" },
	{ value: "top-center", label: "Top" },
	{ value: "middle-center", label: "Center" },
	{ value: "bottom-left", label: "Bottom Left" },
	{ value: "bottom-right", label: "Bottom Right" },
];

const ANIMATION_OPTIONS: { value: CaptionAnimation; label: string }[] = [
	{ value: "none", label: "None" },
	{ value: "fade", label: "Fade" },
	{ value: "pop", label: "Pop" },
	{ value: "highlight", label: "Highlight" },
	{ value: "typewriter", label: "Typewriter" },
	{ value: "slide-up", label: "Slide Up" },
];

function PresetCard({
	preset,
	active,
	onClick,
}: {
	preset: typeof CAPTION_PRESETS[0];
	active: boolean;
	onClick: () => void;
}) {
	const s = preset.style;
	return (
		<button
			onClick={onClick}
			className={`shrink-0 w-28 rounded-lg border p-2 transition-all cursor-pointer ${
				active
					? "border-accent bg-accent/15"
					: "border-border bg-panel hover:border-accent/40"
			}`}
		>
			<div
				className="h-10 rounded flex items-center justify-center overflow-hidden mb-1.5"
				style={{ backgroundColor: "#0a0a0a" }}
			>
				<span
					className="text-[11px] leading-tight text-center px-1 truncate"
					style={{
						fontFamily: s.fontFamily,
						fontWeight: s.fontWeight,
						color: s.color,
						textTransform: s.textTransform as React.CSSProperties["textTransform"],
						WebkitTextStroke: s.strokeWidth > 0
							? `${Math.min(s.strokeWidth, 2)}px ${s.strokeColor}`
							: undefined,
						textShadow: s.shadow !== "none" ? s.shadow : undefined,
						backgroundColor: s.backgroundColor !== "transparent" ? s.backgroundColor : undefined,
						padding: s.backgroundColor !== "transparent" ? "1px 3px" : undefined,
						borderRadius: s.bgBorderRadius > 0 ? `${Math.min(s.bgBorderRadius, 4)}px` : undefined,
					}}
				>
					Hello
				</span>
			</div>
			<p className="text-[10px] font-semibold text-text-primary truncate">{preset.name}</p>
			<p className="text-[9px] text-text-muted truncate">{preset.description}</p>
		</button>
	);
}

export function CaptionStylePanel({
	style,
	onStyleChange,
	onApplyPreset,
	onTranscribe,
	onImport,
	onExport,
	onClear,
	transcriptionStatus,
	transcriptionMessage,
	hasEntries,
}: CaptionStylePanelProps) {
	const [showAdvanced, setShowAdvanced] = useState(false);
	const activePresetId = CAPTION_PRESETS.find(
		(p) => JSON.stringify(p.style) === JSON.stringify(style),
	)?.id ?? null;

	const transcribing = transcriptionStatus === "extracting-audio" || transcriptionStatus === "transcribing";

	const update = <K extends keyof CaptionStyle>(key: K, value: CaptionStyle[K]) => {
		onStyleChange({ ...style, [key]: value });
	};

	return (
		<div className="space-y-3">
			{/* Preset Gallery */}
			<div className="bg-card rounded-lg p-3">
				<p className="text-xs font-semibold text-text-secondary mb-2">Caption Style</p>
				<div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
					{CAPTION_PRESETS.map((preset) => (
						<PresetCard
							key={preset.id}
							preset={preset}
							active={activePresetId === preset.id}
							onClick={() => onApplyPreset(preset.id)}
						/>
					))}
				</div>
			</div>

			{/* Actions */}
			<div className="bg-card rounded-lg p-3">
				<p className="text-xs font-semibold text-text-secondary mb-2">Generate</p>
				<div className="space-y-2">
					<button
						onClick={onTranscribe}
						disabled={transcribing}
						className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
							transcribing
								? "bg-accent/40 text-white/70 cursor-wait"
								: "bg-accent hover:bg-accent-soft text-white cursor-pointer"
						}`}
					>
						{transcribing ? (
							<span className="flex items-center justify-center gap-2">
								<span className="w-3 h-3 border border-white/60 border-t-transparent rounded-full animate-spin" />
								{transcriptionMessage || "Processing..."}
							</span>
						) : (
							"Auto-Generate Captions"
						)}
					</button>

					{transcriptionStatus === "error" && (
						<p className="text-[10px] text-red-400 px-1">{transcriptionMessage}</p>
					)}

					{transcriptionStatus === "done" && (
						<p className="text-[10px] text-green-400 px-1">{transcriptionMessage}</p>
					)}

					<div className="flex gap-2">
						<button
							onClick={onImport}
							className="flex-1 py-1.5 rounded-md text-[11px] font-medium text-text-muted hover:text-text-primary bg-panel hover:bg-border border border-border transition-colors"
						>
							Import SRT/VTT
						</button>
						<button
							onClick={onExport}
							disabled={!hasEntries}
							className="flex-1 py-1.5 rounded-md text-[11px] font-medium text-text-muted hover:text-text-primary bg-panel hover:bg-border border border-border transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Export SRT/VTT
						</button>
					</div>

					{hasEntries && (
						<button
							onClick={onClear}
							className="w-full py-1.5 rounded-md text-[11px] font-medium text-red-400/80 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-colors"
						>
							Clear All Captions
						</button>
					)}
				</div>
			</div>

			{/* Style Controls */}
			<div className="bg-card rounded-lg p-3">
				<button
					onClick={() => setShowAdvanced(!showAdvanced)}
					className="flex items-center justify-between w-full"
				>
					<p className="text-xs font-semibold text-text-secondary">Style Controls</p>
					<span className="text-[10px] text-text-muted">{showAdvanced ? "▲" : "▼"}</span>
				</button>

				{showAdvanced && (
					<div className="space-y-3 mt-3">
						{/* Font */}
						<div>
							<span className="text-[11px] text-text-muted">Font</span>
							<select
								value={style.fontFamily}
								onChange={(e) => update("fontFamily", e.target.value)}
								className="mt-1 w-full bg-panel text-[11px] text-text-primary px-2 py-1.5 rounded border border-border focus:border-accent focus:outline-none"
							>
								{FONT_OPTIONS.map((f) => (
									<option key={f.value} value={f.value}>{f.label}</option>
								))}
							</select>
						</div>

						<InspectorSlider
							label="Font Size"
							value={style.fontSize}
							min={20}
							max={120}
							step={1}
							defaultValue={DEFAULT_CAPTION_STYLE.fontSize}
							formatValue={(v) => `${v}px`}
							onChange={(v) => update("fontSize", v)}
						/>

						{/* Weight */}
						<div>
							<span className="text-[11px] text-text-muted">Weight</span>
							<div className="flex gap-1 mt-1">
								{[400, 700, 900].map((w) => (
									<button
										key={w}
										onClick={() => update("fontWeight", w)}
										className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
											style.fontWeight === w
												? "bg-accent text-white"
												: "bg-panel text-text-muted hover:text-text-primary"
										}`}
									>
										{w === 400 ? "Regular" : w === 700 ? "Bold" : "Black"}
									</button>
								))}
							</div>
						</div>

						{/* Colors */}
						<div className="grid grid-cols-2 gap-2">
							<div>
								<span className="text-[11px] text-text-muted">Text Color</span>
								<div className="flex items-center gap-1.5 mt-1">
									<input
										type="color"
										value={style.color.slice(0, 7)}
										onChange={(e) => update("color", e.target.value)}
										className="w-6 h-6 rounded border border-border cursor-pointer"
									/>
									<input
										type="text"
										value={style.color}
										onChange={(e) => update("color", e.target.value)}
										className="flex-1 bg-panel text-[10px] text-text-primary px-1.5 py-1 rounded border border-border font-mono"
									/>
								</div>
							</div>
							<div>
								<span className="text-[11px] text-text-muted">Highlight</span>
								<div className="flex items-center gap-1.5 mt-1">
									<input
										type="color"
										value={style.highlightColor.slice(0, 7)}
										onChange={(e) => update("highlightColor", e.target.value)}
										className="w-6 h-6 rounded border border-border cursor-pointer"
									/>
									<input
										type="text"
										value={style.highlightColor}
										onChange={(e) => update("highlightColor", e.target.value)}
										className="flex-1 bg-panel text-[10px] text-text-primary px-1.5 py-1 rounded border border-border font-mono"
									/>
								</div>
							</div>
						</div>

						<InspectorSlider
							label="Stroke Width"
							value={style.strokeWidth}
							min={0}
							max={8}
							step={0.5}
							defaultValue={DEFAULT_CAPTION_STYLE.strokeWidth}
							formatValue={(v) => `${v}px`}
							onChange={(v) => update("strokeWidth", v)}
						/>

						{/* Stroke color */}
						<div>
							<span className="text-[11px] text-text-muted">Stroke Color</span>
							<div className="flex items-center gap-1.5 mt-1">
								<input
									type="color"
									value={style.strokeColor === "transparent" ? "#000000" : style.strokeColor.slice(0, 7)}
									onChange={(e) => update("strokeColor", e.target.value)}
									className="w-6 h-6 rounded border border-border cursor-pointer"
								/>
								<input
									type="text"
									value={style.strokeColor}
									onChange={(e) => update("strokeColor", e.target.value)}
									className="flex-1 bg-panel text-[10px] text-text-primary px-1.5 py-1 rounded border border-border font-mono"
								/>
							</div>
						</div>

						{/* Position */}
						<div>
							<span className="text-[11px] text-text-muted">Position</span>
							<select
								value={style.position}
								onChange={(e) => update("position", e.target.value as CaptionPosition)}
								className="mt-1 w-full bg-panel text-[11px] text-text-primary px-2 py-1.5 rounded border border-border focus:border-accent focus:outline-none"
							>
								{POSITION_OPTIONS.map((p) => (
									<option key={p.value} value={p.value}>{p.label}</option>
								))}
							</select>
						</div>

						{/* Animation */}
						<div>
							<span className="text-[11px] text-text-muted">Animation</span>
							<select
								value={style.animation}
								onChange={(e) => update("animation", e.target.value as CaptionAnimation)}
								className="mt-1 w-full bg-panel text-[11px] text-text-primary px-2 py-1.5 rounded border border-border focus:border-accent focus:outline-none"
							>
								{ANIMATION_OPTIONS.map((a) => (
									<option key={a.value} value={a.value}>{a.label}</option>
								))}
							</select>
						</div>

						{/* Text Transform */}
						<div>
							<span className="text-[11px] text-text-muted">Transform</span>
							<div className="flex gap-1 mt-1">
								{(["none", "uppercase", "lowercase"] as const).map((t) => (
									<button
										key={t}
										onClick={() => update("textTransform", t)}
										className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
											style.textTransform === t
												? "bg-accent text-white"
												: "bg-panel text-text-muted hover:text-text-primary"
										}`}
									>
										{t === "none" ? "Aa" : t === "uppercase" ? "AA" : "aa"}
									</button>
								))}
							</div>
						</div>

						{/* Reset */}
						<button
							onClick={() => onStyleChange(DEFAULT_CAPTION_STYLE)}
							className="w-full text-[11px] text-accent hover:text-accent-soft py-1 rounded transition-colors"
						>
							Reset Style
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
