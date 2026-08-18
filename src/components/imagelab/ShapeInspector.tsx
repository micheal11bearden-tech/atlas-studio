import type { ShapeElement } from "../../lib/imagelab/types";

export interface ShapeInspectorProps {
	element: ShapeElement;
	onUpdate: (changes: Partial<ShapeElement>) => void;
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

const sectionStyle: React.CSSProperties = {
	borderBottom: "1px solid var(--color-border, #3e3e3e)",
	paddingBottom: 10,
	marginBottom: 10,
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div style={{ marginBottom: 6 }}>
			<span style={labelStyle}>{label}</span>
			{children}
		</div>
	);
}

export function ShapeInspector({ element, onUpdate }: ShapeInspectorProps) {
	return (
		<div style={{ padding: 10 }}>
			<div style={sectionStyle}>
				<Row label="Shape Type">
					<div
						style={{
							...inputStyle,
							color: "var(--color-text-muted, #888888)",
							textTransform: "capitalize",
						}}
					>
						{element.shape}
					</div>
				</Row>
			</div>

			<div style={sectionStyle}>
				<Row label="Fill Color">
					<input
						type="color"
						value={element.fillColor}
						onChange={(e) => onUpdate({ fillColor: e.target.value })}
						style={{ ...inputStyle, padding: 2, height: 28 }}
					/>
				</Row>
			</div>

			<div style={sectionStyle}>
				<Row label="Stroke Color">
					<input
						type="color"
						value={element.strokeColor === "transparent" ? "#000000" : element.strokeColor}
						onChange={(e) => onUpdate({ strokeColor: e.target.value })}
						style={{ ...inputStyle, padding: 2, height: 28 }}
					/>
				</Row>
				<Row label="Stroke Width">
					<input
						type="number"
						min={0}
						value={element.strokeWidth}
						onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) })}
						style={inputStyle}
					/>
				</Row>
			</div>

			{element.shape === "rectangle" && (
				<div>
					<Row label="Corner Radius">
						<input
							type="number"
							min={0}
							value={element.cornerRadius}
							onChange={(e) => onUpdate({ cornerRadius: Number(e.target.value) })}
							style={inputStyle}
						/>
					</Row>
				</div>
			)}
		</div>
	);
}
