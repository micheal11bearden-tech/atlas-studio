import type { CanvasElement, TextElement, ImageElement, ShapeElement } from "../../lib/imagelab/types";
import { isTextElement, isImageElement, isShapeElement } from "../../lib/imagelab/types";
import { TextInspector } from "./TextInspector";
import { ImageInspector } from "./ImageInspector";
import { ShapeInspector } from "./ShapeInspector";

export interface InspectorProps {
	element: CanvasElement | null;
	onUpdate: (id: string, changes: Partial<CanvasElement>) => void;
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

function BaseProperties({
	element,
	onUpdate,
}: {
	element: CanvasElement;
	onUpdate: (changes: Partial<CanvasElement>) => void;
}) {
	return (
		<div
			style={{
				padding: 10,
				borderBottom: "1px solid var(--color-border, #3e3e3e)",
			}}
		>
			<div
				style={{
					fontSize: 10,
					color: "var(--color-text-muted, #888888)",
					textTransform: "uppercase",
					letterSpacing: "0.08em",
					fontWeight: 600,
					marginBottom: 8,
				}}
			>
				Transform
			</div>

			<div className="flex gap-2" style={{ marginBottom: 6 }}>
				<div style={{ flex: 1 }}>
					<span style={labelStyle}>X</span>
					<input
						type="number"
						value={Math.round(element.x)}
						onChange={(e) => onUpdate({ x: Number(e.target.value) })}
						style={inputStyle}
					/>
				</div>
				<div style={{ flex: 1 }}>
					<span style={labelStyle}>Y</span>
					<input
						type="number"
						value={Math.round(element.y)}
						onChange={(e) => onUpdate({ y: Number(e.target.value) })}
						style={inputStyle}
					/>
				</div>
			</div>

			<div className="flex gap-2" style={{ marginBottom: 6 }}>
				<div style={{ flex: 1 }}>
					<span style={labelStyle}>W</span>
					<input
						type="number"
						min={1}
						value={Math.round(element.width)}
						onChange={(e) => onUpdate({ width: Number(e.target.value) })}
						style={inputStyle}
					/>
				</div>
				<div style={{ flex: 1 }}>
					<span style={labelStyle}>H</span>
					<input
						type="number"
						min={1}
						value={Math.round(element.height)}
						onChange={(e) => onUpdate({ height: Number(e.target.value) })}
						style={inputStyle}
					/>
				</div>
			</div>

			<div style={{ marginBottom: 6 }}>
				<span style={labelStyle}>Rotation (°)</span>
				<input
					type="number"
					min={-360}
					max={360}
					value={Math.round(element.rotation)}
					onChange={(e) => onUpdate({ rotation: Number(e.target.value) })}
					style={inputStyle}
				/>
			</div>

			<div>
				<div className="flex justify-between" style={{ marginBottom: 2 }}>
					<span style={labelStyle}>Opacity</span>
					<span style={{ ...labelStyle, marginBottom: 0 }}>{Math.round(element.opacity * 100)}%</span>
				</div>
				<input
					type="range"
					min={0}
					max={1}
					step={0.01}
					value={element.opacity}
					onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
					style={{ width: "100%", cursor: "pointer" }}
				/>
			</div>
		</div>
	);
}

export function Inspector({ element, onUpdate }: InspectorProps) {
	if (!element) {
		return (
			<div
				style={{
					backgroundColor: "var(--color-panel-elevated, #252526)",
					height: "100%",
					display: "flex",
					flexDirection: "column",
				}}
			>
				<div
					style={{
						padding: "8px 12px",
						fontSize: 10,
						fontWeight: 600,
						textTransform: "uppercase",
						letterSpacing: "0.08em",
						color: "var(--color-text-muted, #888888)",
						borderBottom: "1px solid var(--color-border, #3e3e3e)",
					}}
				>
					Inspector
				</div>
				<div
					style={{
						flex: 1,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						fontSize: 12,
						color: "var(--color-text-muted, #888888)",
					}}
				>
					Select an element
				</div>
			</div>
		);
	}

	function handleBaseUpdate(changes: Partial<CanvasElement>) {
		onUpdate(element!.id, changes);
	}

	return (
		<div
			style={{
				backgroundColor: "var(--color-panel-elevated, #252526)",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
			}}
		>
			<div
				style={{
					padding: "8px 12px",
					fontSize: 10,
					fontWeight: 600,
					textTransform: "uppercase",
					letterSpacing: "0.08em",
					color: "var(--color-text-muted, #888888)",
					borderBottom: "1px solid var(--color-border, #3e3e3e)",
				}}
			>
				Inspector
			</div>

			<div style={{ flex: 1, overflowY: "auto" }}>
				<BaseProperties element={element} onUpdate={handleBaseUpdate} />

				{isTextElement(element) && (
					<TextInspector
						element={element}
						onUpdate={(changes) => onUpdate(element.id, changes as Partial<CanvasElement>)}
					/>
				)}

				{isImageElement(element) && (
					<ImageInspector
						element={element}
						onUpdate={(changes) => onUpdate(element.id, changes as Partial<CanvasElement>)}
					/>
				)}

				{isShapeElement(element) && (
					<ShapeInspector
						element={element}
						onUpdate={(changes) => onUpdate(element.id, changes as Partial<CanvasElement>)}
					/>
				)}

				{!isTextElement(element) && !isImageElement(element) && !isShapeElement(element) && (
					<div
						style={{
							padding: 12,
							fontSize: 12,
							color: "var(--color-text-muted, #888888)",
						}}
					>
						No editable properties for this element type.
					</div>
				)}
			</div>
		</div>
	);
}

// Re-export sub-inspector types for consumers
export type { TextElement, ImageElement, ShapeElement };
