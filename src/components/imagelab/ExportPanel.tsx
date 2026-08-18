import { useState, useCallback } from "react";
import type { ImageLabProject, ExportFormat, ExportOptions } from "../../lib/imagelab/types";

export interface ExportPanelProps {
	project: ImageLabProject;
	onExport: (options: ExportOptions & { filename: string }) => void;
	onClose: () => void;
}

const FORMATS: { id: ExportFormat; label: string }[] = [
	{ id: "png", label: "PNG" },
	{ id: "jpeg", label: "JPEG" },
	{ id: "webp", label: "WebP" },
];

export function ExportPanel({ project, onExport, onClose }: ExportPanelProps) {
	const [format, setFormat] = useState<ExportFormat>("png");
	const [quality, setQuality] = useState(0.9);
	const [filename, setFilename] = useState(project.name || "export");

	const showQuality = format === "jpeg" || format === "webp";

	const handleExport = useCallback(() => {
		onExport({ format, quality, filename });
	}, [format, quality, filename, onExport]);

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center">
			<div
				className="absolute inset-0 bg-black/60"
				onClick={onClose}
			/>

			<div
				className="relative z-10 w-[420px] rounded-xl shadow-2xl flex flex-col"
				style={{
					backgroundColor: "var(--color-panel-elevated, #252526)",
					border: "1px solid var(--color-border, #3e3e3e)",
				}}
			>
				<div
					className="flex items-center justify-between px-5 py-4"
					style={{ borderBottom: "1px solid var(--color-border, #3e3e3e)" }}
				>
					<h2
						className="text-base font-semibold"
						style={{ color: "var(--color-text-primary, #ffffff)" }}
					>
						Export Image
					</h2>
					<button
						onClick={onClose}
						className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/10 transition-colors text-lg leading-none"
						style={{ color: "var(--color-text-primary, #ffffff)" }}
						aria-label="Close"
					>
						&times;
					</button>
				</div>

				<div className="px-5 py-4 flex flex-col gap-5">
					{/* Preview */}
					<div className="flex items-center justify-center">
						<div
							className="rounded overflow-hidden"
							style={{
								width: 160,
								height: Math.round((project.canvas.height / project.canvas.width) * 160),
								backgroundColor: project.canvas.backgroundColor,
								backgroundImage: project.canvas.backgroundImage
									? `url(${project.canvas.backgroundImage})`
									: undefined,
								backgroundSize: "cover",
								backgroundPosition: "center",
								border: "1px solid var(--color-border, #3e3e3e)",
							}}
						/>
					</div>

					{/* Format */}
					<div>
						<label
							className="block text-xs font-semibold uppercase tracking-wider mb-2"
							style={{ color: "var(--color-text-muted, #888888)" }}
						>
							Format
						</label>
						<div className="flex gap-2">
							{FORMATS.map((f) => (
								<button
									key={f.id}
									onClick={() => setFormat(f.id)}
									className={[
										"flex-1 py-2 rounded text-xs font-medium transition-colors",
										format === f.id
											? "bg-[#0078d4] text-white"
											: "bg-white/10 hover:bg-white/15",
									].join(" ")}
									style={format !== f.id ? { color: "var(--color-text-primary, #ffffff)" } : undefined}
								>
									{f.label}
								</button>
							))}
						</div>
					</div>

					{/* Quality */}
					{showQuality && (
						<div>
							<div className="flex items-center justify-between mb-2">
								<label
									className="text-xs font-semibold uppercase tracking-wider"
									style={{ color: "var(--color-text-muted, #888888)" }}
								>
									Quality
								</label>
								<span
									className="text-xs"
									style={{ color: "var(--color-text-primary, #ffffff)" }}
								>
									{Math.round(quality * 100)}%
								</span>
							</div>
							<input
								type="range"
								min={0.1}
								max={1}
								step={0.05}
								value={quality}
								onChange={(e) => setQuality(Number(e.target.value))}
								className="w-full cursor-pointer"
							/>
						</div>
					)}

					{/* Filename */}
					<div>
						<label
							className="block text-xs font-semibold uppercase tracking-wider mb-2"
							style={{ color: "var(--color-text-muted, #888888)" }}
						>
							Filename
						</label>
						<div className="flex items-center gap-2">
							<input
								type="text"
								value={filename}
								onChange={(e) => setFilename(e.target.value)}
								className="flex-1 rounded px-3 py-2 text-sm outline-none"
								style={{
									backgroundColor: "#1e1e1e",
									color: "var(--color-text-primary, #ffffff)",
									border: "1px solid var(--color-border, #3e3e3e)",
								}}
							/>
							<span
								className="text-xs font-medium"
								style={{ color: "var(--color-text-muted, #888888)" }}
							>
								.{format}
							</span>
						</div>
					</div>

					{/* Dimensions info */}
					<div
						className="text-xs flex items-center gap-4"
						style={{ color: "var(--color-text-muted, #888888)" }}
					>
						<span>{project.canvas.width} &times; {project.canvas.height}px</span>
						<span>{project.elements.length} layer{project.elements.length !== 1 ? "s" : ""}</span>
					</div>
				</div>

				{/* Actions */}
				<div
					className="flex items-center justify-end gap-3 px-5 py-4"
					style={{ borderTop: "1px solid var(--color-border, #3e3e3e)" }}
				>
					<button
						onClick={onClose}
						className="px-4 py-2 rounded text-sm font-medium bg-white/10 hover:bg-white/15 transition-colors"
						style={{ color: "var(--color-text-primary, #ffffff)" }}
					>
						Cancel
					</button>
					<button
						onClick={handleExport}
						className="px-4 py-2 rounded text-sm font-medium bg-[#0078d4] text-white hover:bg-[#006cbd] transition-colors"
					>
						Export
					</button>
				</div>
			</div>
		</div>
	);
}
