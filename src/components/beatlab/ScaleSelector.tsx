import { NOTE_NAMES } from "../../lib/audio/notes";
import type { ScaleName } from "../../lib/audio/scales";

interface Props {
	root: number;
	scale: ScaleName | null;
	scaleNames: ScaleName[];
	onSetRoot: (root: number) => void;
	onSetScale: (scale: ScaleName | null) => void;
}

export function ScaleSelector({ root, scale, scaleNames, onSetRoot, onSetScale }: Props) {
	return (
		<div className="flex items-center gap-2">
			<span className="text-[9px] text-text-muted uppercase tracking-wider">Scale</span>
			<select
				value={root}
				onChange={(e) => onSetRoot(Number(e.target.value))}
				className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary outline-none"
			>
				{NOTE_NAMES.map((name, i) => (
					<option key={i} value={i}>{name}</option>
				))}
			</select>
			<select
				value={scale ?? ""}
				onChange={(e) => onSetScale(e.target.value === "" ? null : e.target.value as ScaleName)}
				className="bg-panel border border-border rounded px-1.5 py-0.5 text-[10px] text-text-primary outline-none"
			>
				<option value="">None</option>
				{scaleNames.map((name) => (
					<option key={name} value={name}>{name}</option>
				))}
			</select>
		</div>
	);
}
