interface InspectorSliderProps {
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	defaultValue: number;
	formatValue?: (v: number) => string;
	onChange: (v: number) => void;
}

export function InspectorSlider({
	label,
	value,
	min,
	max,
	step,
	defaultValue,
	formatValue,
	onChange,
}: InspectorSliderProps) {
	const display = formatValue ? formatValue(value) : value.toFixed(2);

	return (
		<div className="space-y-1.5">
			<div
				className="flex justify-between items-center cursor-pointer"
				onDoubleClick={() => onChange(defaultValue)}
				title="Double-click to reset"
			>
				<span className="text-[11px] text-text-muted">{label}</span>
				<span className="text-[11px] text-text-primary font-mono">{display}</span>
			</div>
			<input
				type="range"
				min={min}
				max={max}
				step={step}
				value={value}
				onChange={(e) => onChange(Number(e.target.value))}
				className="w-full"
			/>
		</div>
	);
}
