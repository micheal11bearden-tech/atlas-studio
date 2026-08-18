import type { TextElement } from "../../lib/imagelab/types";

export interface TextInspectorProps {
	element: TextElement;
	onUpdate: (changes: Partial<TextElement>) => void;
}

const FONT_FAMILIES = [
	"Inter",
	"Arial",
	"Helvetica",
	"Georgia",
	"Times New Roman",
	"Impact",
	"Courier New",
	"Comic Sans MS",
];

const FONT_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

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

const selectStyle: React.CSSProperties = {
	...inputStyle,
	cursor: "pointer",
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

export function TextInspector({ element, onUpdate }: TextInspectorProps) {
	return (
		<div className="flex flex-col gap-0" style={{ padding: 10 }}>
			<div style={sectionStyle}>
				<Row label="Content">
					<textarea
						value={element.text}
						onChange={(e) => onUpdate({ text: e.target.value })}
						rows={3}
						style={{ ...inputStyle, resize: "vertical" }}
					/>
				</Row>
			</div>

			<div style={sectionStyle}>
				<Row label="Font Family">
					<select
						value={element.fontFamily}
						onChange={(e) => onUpdate({ fontFamily: e.target.value })}
						style={selectStyle}
					>
						{FONT_FAMILIES.map((f) => (
							<option key={f} value={f}>{f}</option>
						))}
					</select>
				</Row>

				<div className="flex gap-2">
					<div style={{ flex: 1 }}>
						<Row label="Size">
							<input
								type="number"
								min={8}
								max={500}
								value={element.fontSize}
								onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
								style={inputStyle}
							/>
						</Row>
					</div>
					<div style={{ flex: 1 }}>
						<Row label="Weight">
							<select
								value={element.fontWeight}
								onChange={(e) => onUpdate({ fontWeight: Number(e.target.value) })}
								style={selectStyle}
							>
								{FONT_WEIGHTS.map((w) => (
									<option key={w} value={w}>{w}</option>
								))}
							</select>
						</Row>
					</div>
				</div>

				<Row label="Color">
					<input
						type="color"
						value={element.color}
						onChange={(e) => onUpdate({ color: e.target.value })}
						style={{ ...inputStyle, padding: 2, height: 28 }}
					/>
				</Row>

				<Row label="Align">
					<div className="flex gap-1">
						{(["left", "center", "right"] as const).map((align) => (
							<button
								key={align}
								onClick={() => onUpdate({ textAlign: align })}
								style={{
									flex: 1,
									padding: "4px 0",
									fontSize: 11,
									borderRadius: 4,
									border: "1px solid var(--color-border, #3e3e3e)",
									backgroundColor: element.textAlign === align ? "var(--color-accent, #0078d4)" : "#1e1e1e",
									color: "var(--color-text-primary, #ffffff)",
									cursor: "pointer",
								}}
							>
								{align === "left" ? "⬅" : align === "center" ? "⬌" : "➡"}
							</button>
						))}
					</div>
				</Row>
			</div>

			<div style={sectionStyle}>
				<Row label="Stroke Color">
					<div className="flex gap-1 items-center">
						<input
							type="color"
							value={element.strokeColor ?? "#000000"}
							onChange={(e) => onUpdate({ strokeColor: e.target.value })}
							style={{ ...inputStyle, padding: 2, height: 26, flex: 1 }}
						/>
						<button
							onClick={() => onUpdate({ strokeColor: null })}
							style={{
								fontSize: 10,
								padding: "3px 6px",
								borderRadius: 4,
								border: "1px solid var(--color-border, #3e3e3e)",
								backgroundColor: element.strokeColor === null ? "var(--color-accent, #0078d4)" : "#1e1e1e",
								color: "var(--color-text-primary, #ffffff)",
								cursor: "pointer",
								whiteSpace: "nowrap",
							}}
						>
							None
						</button>
					</div>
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

			<div style={sectionStyle}>
				<Row label="Shadow Color">
					<div className="flex gap-1 items-center">
						<input
							type="color"
							value={element.shadowColor ?? "#000000"}
							onChange={(e) => onUpdate({ shadowColor: e.target.value })}
							style={{ ...inputStyle, padding: 2, height: 26, flex: 1 }}
						/>
						<button
							onClick={() => onUpdate({ shadowColor: null })}
							style={{
								fontSize: 10,
								padding: "3px 6px",
								borderRadius: 4,
								border: "1px solid var(--color-border, #3e3e3e)",
								backgroundColor: element.shadowColor === null ? "var(--color-accent, #0078d4)" : "#1e1e1e",
								color: "var(--color-text-primary, #ffffff)",
								cursor: "pointer",
								whiteSpace: "nowrap",
							}}
						>
							None
						</button>
					</div>
				</Row>
				<Row label="Shadow Blur">
					<input
						type="number"
						min={0}
						value={element.shadowBlur}
						onChange={(e) => onUpdate({ shadowBlur: Number(e.target.value) })}
						style={inputStyle}
					/>
				</Row>
			</div>

			<div>
				<Row label="Letter Spacing">
					<input
						type="number"
						value={element.letterSpacing}
						onChange={(e) => onUpdate({ letterSpacing: Number(e.target.value) })}
						style={inputStyle}
					/>
				</Row>
				<Row label="Line Height">
					<input
						type="number"
						min={0.5}
						max={5}
						step={0.1}
						value={element.lineHeight}
						onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
						style={inputStyle}
					/>
				</Row>
			</div>
		</div>
	);
}
