import { useState } from "react";
import { ImportMenu } from "./ImportMenu";
import type { Track as SonicTrack } from "../../lib/music/bridge";

interface ToolbarProps {
	hasSelection: boolean;
	hasClipSelected: boolean;
	onSplit: () => void;
	onFadeIn: (sec: number) => void;
	onFadeOut: (sec: number) => void;
	onDelete: () => void;
	onReverse: () => void;
	onCut: () => void;
	onCopy: () => void;
	onPaste: () => void;
	onTimeStretch: (rate: number) => void;
	onPitchShift: (cents: number) => void;
	onImportFiles: () => void;
	onImportSonicLab: (track: SonicTrack) => void;
	onImportBeatLab: (bpm: number, pattern: boolean[][], steps: number) => void;
	onExport: () => void;
	fetchSonicLibrary: () => Promise<SonicTrack[]>;
}

function ToolButton({
	label, onClick, disabled, title,
}: {
	label: string; onClick: () => void; disabled?: boolean; title?: string;
}) {
	return (
		<button
			onClick={onClick}
			disabled={disabled}
			title={title}
			className="px-2.5 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
		>
			{label}
		</button>
	);
}

export function Toolbar({
	hasSelection, hasClipSelected,
	onSplit, onFadeIn, onFadeOut, onDelete, onReverse,
	onCut, onCopy, onPaste, onTimeStretch, onPitchShift,
	onImportFiles, onImportSonicLab, onImportBeatLab,
	onExport, fetchSonicLibrary,
}: ToolbarProps) {
	const [showStretch, setShowStretch] = useState(false);
	const [stretchRate, setStretchRate] = useState("1.0");
	const [showPitch, setShowPitch] = useState(false);
	const [pitchCents, setPitchCents] = useState("0");

	return (
		<div className="flex items-center gap-2 px-6 py-2 border-b border-border flex-wrap">
			<ImportMenu
				onImportFiles={onImportFiles}
				onImportSonicLab={onImportSonicLab}
				onImportBeatLab={onImportBeatLab}
				fetchSonicLibrary={fetchSonicLibrary}
			/>

			<div className="w-px h-5 bg-border mx-1" />

			<ToolButton label="Split" onClick={onSplit} title="Split at playhead" />
			<ToolButton label="Fade In" onClick={() => onFadeIn(0.5)} disabled={!hasClipSelected} title="Add 0.5s fade in" />
			<ToolButton label="Fade Out" onClick={() => onFadeOut(0.5)} disabled={!hasClipSelected} title="Add 0.5s fade out" />
			<ToolButton label="Delete" onClick={onDelete} disabled={!hasClipSelected && !hasSelection} />
			<ToolButton label="Reverse" onClick={onReverse} disabled={!hasClipSelected} />

			<div className="w-px h-5 bg-border mx-1" />

			<ToolButton label="Cut" onClick={onCut} disabled={!hasSelection} />
			<ToolButton label="Copy" onClick={onCopy} disabled={!hasSelection} />
			<ToolButton label="Paste" onClick={onPaste} />

			<div className="w-px h-5 bg-border mx-1" />

			{showStretch ? (
				<div className="flex items-center gap-1">
					<input
						type="number"
						min={0.25}
						max={4}
						step={0.1}
						value={stretchRate}
						onChange={(e) => setStretchRate(e.target.value)}
						className="w-14 text-xs bg-panel border border-border rounded px-1 py-0.5 text-text-primary outline-none"
					/>
					<button
						onClick={() => { onTimeStretch(Number(stretchRate)); setShowStretch(false); }}
						className="text-xs text-accent hover:text-accent-soft"
					>
						Apply
					</button>
					<button
						onClick={() => setShowStretch(false)}
						className="text-xs text-text-muted hover:text-text-primary"
					>
						✕
					</button>
				</div>
			) : (
				<ToolButton
					label="Time Stretch"
					onClick={() => setShowStretch(true)}
					disabled={!hasClipSelected}
				/>
			)}

			{showPitch ? (
				<div className="flex items-center gap-1">
					<input
						type="number"
						min={-1200}
						max={1200}
						step={100}
						value={pitchCents}
						onChange={(e) => setPitchCents(e.target.value)}
						className="w-16 text-xs bg-panel border border-border rounded px-1 py-0.5 text-text-primary outline-none"
					/>
					<span className="text-[10px] text-text-muted">cents</span>
					<button
						onClick={() => { onPitchShift(Number(pitchCents)); setShowPitch(false); }}
						className="text-xs text-accent hover:text-accent-soft"
					>
						Apply
					</button>
					<button
						onClick={() => setShowPitch(false)}
						className="text-xs text-text-muted hover:text-text-primary"
					>
						✕
					</button>
				</div>
			) : (
				<ToolButton
					label="Pitch Shift"
					onClick={() => setShowPitch(true)}
					disabled={!hasClipSelected}
				/>
			)}

			<div className="flex-1" />

			<button
				onClick={onExport}
				className="px-3 py-1.5 text-xs font-semibold text-white bg-accent hover:bg-accent-soft rounded-lg transition-colors"
			>
				Export WAV
			</button>
		</div>
	);
}
