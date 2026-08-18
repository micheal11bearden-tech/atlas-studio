import type { ImageElement, ImageFilters } from "../../lib/imagelab/types";

export interface ImageInspectorProps {
	element: ImageElement;
	onUpdate: (changes: Partial<ImageElement>) => void;
}

const inputStyle: React.CSSProperties = {
	backgroundColor: "#1e1e1e",
	color: "var(--color-text-primary, #ffffff)",
	border: "1px solid var(--color-border, #3e3e3e)",
	borderRadius: 4,
	padding: "3px 6px",
	fontSize: 12,
	width: "100%",
	boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = {
	fontSize: 10,
	color: "var(--color-text-muted, #888888)",
	textTransform: "uppercase",
	letterSpacing: "0.05em",
	display: "block",
	marginBottom: 2,
};

const sectionHeaderStyle: React.CSSProperties = {
	fontSize: 10,
	color: "var(--color-text-muted, #888888)",
	textTransform: "uppercase",
	letterSpacing: "0.08em",
	fontWeight: 600,
	marginBottom: 6,
};

const sectionStyle: React.CSSProperties = {
	borderBottom: "1px solid var(--color-border, #3e3e3e)",
	paddingBottom: 10,
	marginBottom: 10,
};

interface FilterSliderProps {
	label: string;
	value: number;
	min: number;
	max: number;
	onChange: (v: number) => void;
}

function FilterSlider({ label, value, min, max, onChange }: FilterSliderProps) {
	return (
		<div style={{ marginBottom: 8 }}>
			<div className="flex justify-between" style={{ marginBottom: 2 }}>
				<span style={labelStyle}>{label}</span>
				<span style={{ ...labelStyle, marginBottom: 0 }}>{value}</span>
			</div>
			<input
				type="range"
				min={min}
				max={max}
				value={value}
				onChange={(e) => onChange(Number(e.target.value))}
				style={{ width: "100%", cursor: "pointer" }}
			/>
		</div>
	);
}

const DEFAULT_FILTERS: ImageFilters = {
	brightness: 100,
	contrast: 100,
	saturation: 100,
	blur: 0,
	grayscale: 0,
	sepia: 0,
};

export function ImageInspector({ element, onUpdate }: ImageInspectorProps) {
	function updateFilter(key: keyof ImageFilters, value: number) {
		onUpdate({ filters: { ...element.filters, [key]: value } });
	}

	function resetFilters() {
		onUpdate({ filters: { ...DEFAULT_FILTERS } });
	}

	return (
		<div style={{ padding: 10 }}>
			<div style={sectionStyle}>
				<div style={sectionHeaderStyle}>Preview</div>
				<img
					src={element.src}
					alt="Element preview"
					style={{
						width: "100%",
						height: 80,
						objectFit: "cover",
						borderRadius: 4,
						border: "1px solid var(--color-border, #3e3e3e)",
					}}
				/>
			</div>

			<div style={sectionStyle}>
				<div style={sectionHeaderStyle}>Crop</div>
				<div className="flex gap-2" style={{ marginBottom: 4 }}>
					<div style={{ flex: 1 }}>
						<span style={labelStyle}>X</span>
						<input
							type="number"
							value={element.cropX}
							onChange={(e) => onUpdate({ cropX: Number(e.target.value) })}
							style={inputStyle}
						/>
					</div>
					<div style={{ flex: 1 }}>
						<span style={labelStyle}>Y</span>
						<input
							type="number"
							value={element.cropY}
							onChange={(e) => onUpdate({ cropY: Number(e.target.value) })}
							style={inputStyle}
						/>
					</div>
				</div>
				<div className="flex gap-2">
					<div style={{ flex: 1 }}>
						<span style={labelStyle}>W</span>
						<input
							type="number"
							min={0}
							value={element.cropWidth}
							onChange={(e) => onUpdate({ cropWidth: Number(e.target.value) })}
							style={inputStyle}
						/>
					</div>
					<div style={{ flex: 1 }}>
						<span style={labelStyle}>H</span>
						<input
							type="number"
							min={0}
							value={element.cropHeight}
							onChange={(e) => onUpdate({ cropHeight: Number(e.target.value) })}
							style={inputStyle}
						/>
					</div>
				</div>
			</div>

			<div>
				<div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
					<div style={sectionHeaderStyle}>Filters</div>
					<button
						onClick={resetFilters}
						style={{
							fontSize: 10,
							padding: "2px 6px",
							borderRadius: 4,
							border: "1px solid var(--color-border, #3e3e3e)",
							backgroundColor: "#1e1e1e",
							color: "var(--color-text-muted, #888888)",
							cursor: "pointer",
						}}
					>
						Reset
					</button>
				</div>
				<FilterSlider label="Brightness" value={element.filters.brightness} min={0} max={200} onChange={(v) => updateFilter("brightness", v)} />
				<FilterSlider label="Contrast" value={element.filters.contrast} min={0} max={200} onChange={(v) => updateFilter("contrast", v)} />
				<FilterSlider label="Saturation" value={element.filters.saturation} min={0} max={200} onChange={(v) => updateFilter("saturation", v)} />
				<FilterSlider label="Blur (px)" value={element.filters.blur} min={0} max={20} onChange={(v) => updateFilter("blur", v)} />
				<FilterSlider label="Grayscale" value={element.filters.grayscale} min={0} max={100} onChange={(v) => updateFilter("grayscale", v)} />
				<FilterSlider label="Sepia" value={element.filters.sepia} min={0} max={100} onChange={(v) => updateFilter("sepia", v)} />
			</div>
		</div>
	);
}
