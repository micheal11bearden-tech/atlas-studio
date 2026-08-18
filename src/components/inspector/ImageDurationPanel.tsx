import { InspectorSlider } from "../InspectorSlider";
import { DEFAULT_IMAGE_DURATION } from "../../lib/encoding/types";

interface ImageDurationPanelProps {
	duration: number;
	onChange: (duration: number) => void;
}

export function ImageDurationPanel({ duration, onChange }: ImageDurationPanelProps) {
	return (
		<div className="bg-card rounded-lg p-3">
			<p className="text-xs font-semibold text-text-secondary mb-3">Duration</p>
			<InspectorSlider
				label="Hold"
				value={duration}
				min={0.5}
				max={30}
				step={0.5}
				defaultValue={DEFAULT_IMAGE_DURATION}
				formatValue={(v) => `${v.toFixed(1)}s`}
				onChange={onChange}
			/>
		</div>
	);
}
