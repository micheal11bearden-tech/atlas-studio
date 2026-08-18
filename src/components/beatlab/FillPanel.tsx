import { useState, useCallback, useRef } from "react";
import type { FillConfig, HumanizeConfig, VariationConfig, VariationType } from "../../lib/beatlab/fillGenerator";
import type { TrackPatternData } from "../../lib/audio/trackConfig";
import { generateFill, humanize, generateVariation } from "../../lib/beatlab/fillGenerator";
import { matchTemplates } from "../../lib/beatlab/fillTemplates";

// ── Types ──────────────────────────────────────────────────────

interface Props {
	trackId: string | null;
	trackName: string;
	trackMode: "rhythm" | "melody";
	trackNames: string[];
	getPattern: (trackId: string) => TrackPatternData;
	onApply: (trackId: string, pattern: TrackPatternData) => void;
	onApplySilent: (trackId: string, pattern: TrackPatternData) => void;
	onApplyToNewScene: (trackId: string, pattern: TrackPatternData) => void;
}

type Tab = "fills" | "humanize" | "variations";

const FILL_TYPES: { label: string; value: FillConfig["type"] }[] = [
	{ label: "Snare Roll", value: "snareRoll" },
	{ label: "Tom Cascade", value: "tomCascade" },
	{ label: "Buildup", value: "buildup" },
	{ label: "Breakdown", value: "breakdown" },
	{ label: "Stutter Kick", value: "stutterKick" },
];

const VARIATION_TYPES: { label: string; value: VariationType }[] = [
	{ label: "Halftime", value: "halftime" },
	{ label: "Double-time", value: "doubletime" },
	{ label: "Ghost Notes", value: "ghostNotes" },
	{ label: "Strip Down", value: "stripDown" },
	{ label: "Invert", value: "invert" },
	{ label: "Shift", value: "shift" },
	{ label: "Accent", value: "accent" },
];

// ── FillPanel ──────────────────────────────────────────────────

export function FillPanel({
	trackId,
	trackName,
	trackMode,
	trackNames,
	getPattern,
	onApply,
	onApplySilent,
	onApplyToNewScene,
}: Props) {
	const [activeTab, setActiveTab] = useState<Tab>("fills");

	// Fills tab state
	const [fillType, setFillType] = useState<FillConfig["type"]>("snareRoll");
	const [fillLength, setFillLength] = useState<1 | 2 | 4>(1);
	const [fillIntensity, setFillIntensity] = useState(80);
	const [previewing, setPreviewing] = useState(false);
	const previewOriginalRef = useRef<TrackPatternData | null>(null);

	// Humanize tab state
	const [timingJitter, setTimingJitter] = useState(30);
	const [velocityJitter, setVelocityJitter] = useState(25);
	const [driftBias, setDriftBias] = useState(0);
	const [humanizeSeed, setHumanizeSeed] = useState(() => Math.floor(Math.random() * 0xffffffff));

	// Variations tab state
	const [varType, setVarType] = useState<VariationType>("halftime");
	const [varDensity, setVarDensity] = useState(50);
	const [varShift, setVarShift] = useState(1);

	// ── Template count ─────────────────────────────────────────
	const templateCount = trackNames.length > 0
		? matchTemplates(trackNames).length
		: 0;

	// ── Fills tab handlers ─────────────────────────────────────

	const handlePreviewToggle = useCallback(() => {
		if (!trackId) return;

		if (!previewing) {
			// Save original and apply fill silently
			const original = getPattern(trackId);
			previewOriginalRef.current = {
				grid: [...original.grid],
				noteGrid: [...original.noteGrid],
				pianoNotes: original.pianoNotes.map((n) => ({ ...n })),
				timingOffsets: original.timingOffsets ? [...original.timingOffsets] : undefined,
			};
			const config: FillConfig = {
				type: fillType,
				length: fillLength,
				intensity: fillIntensity,
				target: "selected",
			};
			const result = generateFill(original, config, original.grid.length);
			onApplySilent(trackId, result);
			setPreviewing(true);
		} else {
			// Restore original silently
			if (previewOriginalRef.current) {
				onApplySilent(trackId, previewOriginalRef.current);
				previewOriginalRef.current = null;
			}
			setPreviewing(false);
		}
	}, [trackId, previewing, fillType, fillLength, fillIntensity, getPattern, onApplySilent]);

	const handleApplyFill = useCallback(() => {
		if (!trackId) return;
		// If previewing, restore original first so undo baseline is clean
		if (previewing && previewOriginalRef.current) {
			onApplySilent(trackId, previewOriginalRef.current);
			previewOriginalRef.current = null;
			setPreviewing(false);
		}
		const pattern = getPattern(trackId);
		const config: FillConfig = {
			type: fillType,
			length: fillLength,
			intensity: fillIntensity,
			target: "selected",
		};
		const result = generateFill(pattern, config, pattern.grid.length);
		onApply(trackId, result);
	}, [trackId, previewing, fillType, fillLength, fillIntensity, getPattern, onApply, onApplySilent]);

	// ── Humanize tab handlers ──────────────────────────────────

	const handleApplyHumanize = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config: HumanizeConfig = {
			timingJitter,
			velocityJitter,
			driftBias,
			seed: humanizeSeed,
		};
		const result = humanize(pattern, config, trackMode);
		onApply(trackId, result);
	}, [trackId, timingJitter, velocityJitter, driftBias, humanizeSeed, trackMode, getPattern, onApply]);

	const handleReroll = useCallback(() => {
		setHumanizeSeed(Math.floor(Math.random() * 0xffffffff));
	}, []);

	// ── Variations tab handlers ────────────────────────────────

	const buildVariationConfig = useCallback((): VariationConfig => {
		const config: VariationConfig = { type: varType };
		if (varType === "ghostNotes" || varType === "stripDown") {
			config.density = varDensity;
		}
		if (varType === "shift") {
			config.shiftAmount = varShift;
		}
		return config;
	}, [varType, varDensity, varShift]);

	const handleApplyVariation = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config = buildVariationConfig();
		const result = generateVariation(pattern, config, pattern.grid.length);
		onApply(trackId, result);
	}, [trackId, getPattern, buildVariationConfig, onApply]);

	const handleApplyToNewScene = useCallback(() => {
		if (!trackId) return;
		const pattern = getPattern(trackId);
		const config = buildVariationConfig();
		const result = generateVariation(pattern, config, pattern.grid.length);
		onApplyToNewScene(trackId, result);
	}, [trackId, getPattern, buildVariationConfig, onApplyToNewScene]);

	// ── Render ─────────────────────────────────────────────────

	const noTrack = !trackId;

	return (
		<div className="border-t border-border bg-card">
			{/* Tab bar */}
			<div className="flex items-center border-b border-border px-2">
				{(["fills", "humanize", "variations"] as Tab[]).map((tab) => (
					<button
						key={tab}
						onClick={() => setActiveTab(tab)}
						className={`px-3 py-1.5 text-[10px] font-medium capitalize border-b-2 transition-colors ${
							activeTab === tab
								? "border-accent text-accent"
								: "border-transparent text-text-muted hover:text-text-primary"
						}`}
					>
						{tab === "fills" ? "Fills" : tab === "humanize" ? "Humanize" : "Variations"}
					</button>
				))}
				<div className="ml-auto mr-2 flex items-center gap-3">
					{trackName && (
						<span className="text-[9px] text-text-muted/60 truncate max-w-[120px]">{trackName}</span>
					)}
					{templateCount > 0 && activeTab === "fills" && (
						<span className="text-[9px] text-text-muted/60">
							{templateCount} template{templateCount !== 1 ? "s" : ""}
						</span>
					)}
				</div>
			</div>

			{/* No track selected */}
			{noTrack ? (
				<div className="px-4 py-3 text-[10px] text-text-muted italic">
					Select a track to use fill tools
				</div>
			) : (
				<>
					{/* ── Fills tab ─────────────────────────────────── */}
					{activeTab === "fills" && (
						<div className="p-3 flex flex-wrap gap-4 items-end">
							{/* Type */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">Type</label>
								<select
									value={fillType}
									onChange={(e) => setFillType(e.target.value as FillConfig["type"])}
									className="bg-background border border-border rounded px-1 py-0.5 text-[10px] text-text-primary"
								>
									{FILL_TYPES.map((ft) => (
										<option key={ft.value} value={ft.value}>{ft.label}</option>
									))}
								</select>
							</div>

							{/* Length */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">Length</label>
								<select
									value={fillLength}
									onChange={(e) => setFillLength(Number(e.target.value) as 1 | 2 | 4)}
									className="bg-background border border-border rounded px-1 py-0.5 text-[10px] text-text-primary"
								>
									<option value={1}>1 beat</option>
									<option value={2}>2 beats</option>
									<option value={4}>4 beats</option>
								</select>
							</div>

							{/* Intensity */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">
									Intensity <span className="text-accent">{fillIntensity}</span>
								</label>
								<input
									type="range"
									min={0}
									max={100}
									value={fillIntensity}
									onChange={(e) => setFillIntensity(Number(e.target.value))}
									className="w-20"
								/>
							</div>

							{/* Actions */}
							<div className="flex items-end gap-2">
								<button
									onClick={handlePreviewToggle}
									className={`px-3 py-1 text-[10px] font-medium rounded border transition-colors ${
										previewing
											? "bg-accent/30 hover:bg-accent/40 text-accent border-accent/50"
											: "bg-accent/20 hover:bg-accent/30 text-accent border-accent/30"
									}`}
									title={previewing ? "Restore original" : "Preview fill without committing"}
								>
									{previewing ? "Restore" : "Preview"}
								</button>
								<button
									onClick={handleApplyFill}
									className="px-3 py-1 text-[10px] font-medium bg-accent/20 hover:bg-accent/30 text-accent rounded border border-accent/30 transition-colors"
									title="Apply fill (adds to undo history)"
								>
									Apply
								</button>
							</div>
						</div>
					)}

					{/* ── Humanize tab ───────────────────────────────── */}
					{activeTab === "humanize" && (
						<div className="p-3 flex flex-wrap gap-4 items-end">
							{/* Timing */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">
									Timing <span className="text-accent">{timingJitter}</span>
								</label>
								<input
									type="range"
									min={0}
									max={100}
									value={timingJitter}
									onChange={(e) => setTimingJitter(Number(e.target.value))}
									className="w-20"
								/>
							</div>

							{/* Velocity */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">
									Velocity <span className="text-accent">{velocityJitter}</span>
								</label>
								<input
									type="range"
									min={0}
									max={100}
									value={velocityJitter}
									onChange={(e) => setVelocityJitter(Number(e.target.value))}
									className="w-20"
								/>
							</div>

							{/* Drift */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">
									Drift <span className="text-accent">{driftBias > 0 ? `+${driftBias}` : driftBias}</span>
								</label>
								<input
									type="range"
									min={-100}
									max={100}
									value={driftBias}
									onChange={(e) => setDriftBias(Number(e.target.value))}
									className="w-20"
								/>
							</div>

							{/* Actions */}
							<div className="flex items-end gap-2">
								<button
									onClick={handleReroll}
									className="px-3 py-1 text-[10px] font-medium bg-accent/20 hover:bg-accent/30 text-accent rounded border border-accent/30 transition-colors"
									title="Randomize seed for a new humanization result"
								>
									Re-roll
								</button>
								<button
									onClick={handleApplyHumanize}
									className="px-3 py-1 text-[10px] font-medium bg-accent/20 hover:bg-accent/30 text-accent rounded border border-accent/30 transition-colors"
									title="Apply humanization"
								>
									Apply
								</button>
							</div>
						</div>
					)}

					{/* ── Variations tab ─────────────────────────────── */}
					{activeTab === "variations" && (
						<div className="p-3 flex flex-wrap gap-4 items-end">
							{/* Type */}
							<div className="flex flex-col gap-1">
								<label className="text-[9px] text-text-muted uppercase tracking-wide">Type</label>
								<select
									value={varType}
									onChange={(e) => setVarType(e.target.value as VariationType)}
									className="bg-background border border-border rounded px-1 py-0.5 text-[10px] text-text-primary"
								>
									{VARIATION_TYPES.map((vt) => (
										<option key={vt.value} value={vt.value}>{vt.label}</option>
									))}
								</select>
							</div>

							{/* Conditional: Density (ghostNotes / stripDown) */}
							{(varType === "ghostNotes" || varType === "stripDown") && (
								<div className="flex flex-col gap-1">
									<label className="text-[9px] text-text-muted uppercase tracking-wide">
										Density <span className="text-accent">{varDensity}</span>
									</label>
									<input
										type="range"
										min={0}
										max={100}
										value={varDensity}
										onChange={(e) => setVarDensity(Number(e.target.value))}
										className="w-20"
									/>
								</div>
							)}

							{/* Conditional: Shift amount */}
							{varType === "shift" && (
								<div className="flex flex-col gap-1">
									<label className="text-[9px] text-text-muted uppercase tracking-wide">Shift Steps</label>
									<input
										type="number"
										min={-32}
										max={32}
										value={varShift}
										onChange={(e) => setVarShift(Number(e.target.value))}
										className="bg-background border border-border rounded px-1 py-0.5 text-[10px] text-text-primary w-16"
									/>
								</div>
							)}

							{/* Actions */}
							<div className="flex items-end gap-2">
								<button
									onClick={handleApplyVariation}
									className="px-3 py-1 text-[10px] font-medium bg-accent/20 hover:bg-accent/30 text-accent rounded border border-accent/30 transition-colors"
									title="Apply variation to current scene"
								>
									Apply to Scene
								</button>
								<button
									onClick={handleApplyToNewScene}
									className="px-3 py-1 text-[10px] font-medium bg-accent/20 hover:bg-accent/30 text-accent rounded border border-accent/30 transition-colors"
									title="Duplicate scene and apply variation"
								>
									Apply to New Scene
								</button>
							</div>
						</div>
					)}
				</>
			)}
		</div>
	);
}
