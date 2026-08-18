import { useState, useEffect, useCallback } from "react";
import { getEncodeSettings, updateEncodeSettings, detectHardwareEncoders, type EncodeSettingsRust, type HwEncoder } from "../../lib/encoding/rustBridge";
import { InspectorSlider } from "../InspectorSlider";

const RESOLUTION_PRESETS = [
	{ label: "720p", width: 1280, height: 720 },
	{ label: "1080p", width: 1920, height: 1080 },
	{ label: "1440p", width: 2560, height: 1440 },
	{ label: "4K", width: 3840, height: 2160 },
] as const;

const FPS_OPTIONS = [24, 25, 30, 60] as const;

const PRESET_OPTIONS = [
	"ultrafast", "superfast", "veryfast", "faster",
	"fast", "medium", "slow", "slower", "veryslow",
] as const;

const SOFTWARE_CODECS = [
	{ codec: "libx264", label: "H.264 (x264)" },
	{ codec: "libx265", label: "H.265 (x265)" },
];

export function ExportSettingsPanel() {
	const [settings, setSettings] = useState<EncodeSettingsRust | null>(null);
	const [hwEncoders, setHwEncoders] = useState<HwEncoder[]>([]);

	useEffect(() => {
		getEncodeSettings().then(setSettings).catch(console.error);
		detectHardwareEncoders().then(setHwEncoders).catch(() => {});
	}, []);

	const update = useCallback(async (changes: Partial<EncodeSettingsRust>) => {
		await updateEncodeSettings(changes);
		const next = await getEncodeSettings();
		setSettings(next);
	}, []);

	if (!settings) return null;

	const allCodecs = [
		...SOFTWARE_CODECS,
		...hwEncoders.map((e) => ({ codec: e.codec, label: e.label })),
	];

	return (
		<div className="bg-card rounded-lg p-3 space-y-3">
			<p className="text-xs font-semibold text-text-secondary">Export Settings</p>

			{/* Resolution */}
			<div className="space-y-1">
				<span className="text-[11px] text-text-muted">Resolution</span>
				<div className="grid grid-cols-4 gap-1">
					{RESOLUTION_PRESETS.map((p) => (
						<button
							key={p.label}
							onClick={() => update({ width: p.width, height: p.height })}
							className={`px-1.5 py-1 text-[10px] rounded font-medium transition-colors ${
								settings.width === p.width && settings.height === p.height
									? "bg-accent text-white"
									: "bg-panel text-text-muted hover:text-text-primary"
							}`}
						>
							{p.label}
						</button>
					))}
				</div>
				<p className="text-[10px] text-text-tertiary font-mono text-right">
					{settings.width}×{settings.height}
				</p>
			</div>

			{/* Framerate */}
			<div className="space-y-1">
				<span className="text-[11px] text-text-muted">Framerate</span>
				<div className="grid grid-cols-4 gap-1">
					{FPS_OPTIONS.map((fps) => (
						<button
							key={fps}
							onClick={() => update({ fps })}
							className={`px-1.5 py-1 text-[10px] rounded font-medium transition-colors ${
								settings.fps === fps
									? "bg-accent text-white"
									: "bg-panel text-text-muted hover:text-text-primary"
							}`}
						>
							{fps}fps
						</button>
					))}
				</div>
			</div>

			{/* Codec */}
			<div className="space-y-1">
				<span className="text-[11px] text-text-muted">Codec</span>
				<select
					value={settings.codec}
					onChange={(e) => update({ codec: e.target.value })}
					className="w-full text-[11px] bg-panel border border-border rounded px-2 py-1.5 text-text-primary"
				>
					{allCodecs.map((c) => (
						<option key={c.codec} value={c.codec}>{c.label}</option>
					))}
				</select>
			</div>

			{/* Preset */}
			<div className="space-y-1">
				<span className="text-[11px] text-text-muted">Preset</span>
				<select
					value={settings.preset}
					onChange={(e) => update({ preset: e.target.value })}
					className="w-full text-[11px] bg-panel border border-border rounded px-2 py-1.5 text-text-primary"
				>
					{PRESET_OPTIONS.map((p) => (
						<option key={p} value={p}>{p}</option>
					))}
				</select>
			</div>

			{/* CRF */}
			<InspectorSlider
				label="Quality (CRF)"
				value={settings.crf}
				min={0}
				max={51}
				step={1}
				defaultValue={18}
				formatValue={(v) => `${v} ${v <= 15 ? "(high)" : v <= 23 ? "(good)" : v <= 35 ? "(fair)" : "(low)"}`}
				onChange={(v) => update({ crf: v })}
			/>
		</div>
	);
}
