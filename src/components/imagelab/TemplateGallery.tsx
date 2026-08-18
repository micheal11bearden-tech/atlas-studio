import { useState } from "react";
import type { ImageLabTemplate, TemplateCategory, CanvasElement } from "../../lib/imagelab/types";
import { isTextElement, isShapeElement, isImageElement } from "../../lib/imagelab/types";
import { TEMPLATES, getTemplatesByCategory } from "../../lib/imagelab/templates";

export interface TemplateGalleryProps {
	onSelectTemplate: (template: ImageLabTemplate) => void;
	onClose?: () => void;
}

const CATEGORIES: { key: TemplateCategory; label: string }[] = [
	{ key: "meme", label: "Meme" },
	{ key: "instagram", label: "Instagram" },
	{ key: "youtube-thumbnail", label: "YouTube" },
	{ key: "story", label: "Story" },
	{ key: "quote-card", label: "Quote Card" },
	{ key: "announcement", label: "Announcement" },
	{ key: "music-cover", label: "Music Cover" },
	{ key: "podcast-cover", label: "Podcast" },
	{ key: "twitter", label: "Twitter/X" },
	{ key: "flyer", label: "Flyer" },
];

function PreviewCanvas({ template }: { template: ImageLabTemplate }) {
	const { canvas, elements } = template;
	const PREVIEW_W = 240;
	const PREVIEW_H = Math.round((canvas.height / canvas.width) * PREVIEW_W);
	const scale = PREVIEW_W / canvas.width;

	function elementBlock(el: CanvasElement, idx: number) {
		const style: React.CSSProperties = {
			position: "absolute",
			left: Math.round(el.x * scale),
			top: Math.round(el.y * scale),
			width: Math.round(el.width * scale),
			height: Math.round(el.height * scale),
			opacity: el.opacity,
		};

		if (isTextElement(el)) {
			return (
				<div
					key={el.id + idx}
					style={{
						...style,
						backgroundColor: "rgba(255,255,255,0.15)",
						borderRadius: 2,
					}}
				/>
			);
		}

		if (isShapeElement(el)) {
			return (
				<div
					key={el.id + idx}
					style={{
						...style,
						backgroundColor: el.fillColor,
						borderRadius: el.shape === "circle"
							? "50%"
							: Math.round((el.cornerRadius ?? 0) * scale),
					}}
				/>
			);
		}

		if (isImageElement(el)) {
			return (
				<div
					key={el.id + idx}
					style={{
						...style,
						backgroundColor: "rgba(255,255,255,0.08)",
						border: "1px dashed rgba(255,255,255,0.2)",
					}}
				/>
			);
		}

		return (
			<div
				key={el.id + idx}
				style={{ ...style, backgroundColor: "rgba(255,255,255,0.1)" }}
			/>
		);
	}

	return (
		<div
			style={{
				width: PREVIEW_W,
				height: PREVIEW_H,
				backgroundColor: canvas.backgroundColor,
				position: "relative",
				overflow: "hidden",
				flexShrink: 0,
			}}
		>
			{elements.map((el, i) => elementBlock(el, i))}
		</div>
	);
}

export function TemplateGallery({ onSelectTemplate, onClose }: TemplateGalleryProps) {
	const [activeCategory, setActiveCategory] = useState<TemplateCategory | "all">("all");

	const displayed = activeCategory === "all"
		? TEMPLATES
		: getTemplatesByCategory(activeCategory);

	return (
		<div className="flex flex-col h-full bg-[var(--color-panel-elevated,#1e1e1e)] text-[var(--color-text-primary,#ffffff)]">
			<div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border,#333333)]">
				<h2 className="text-base font-semibold tracking-wide">Templates</h2>
				{onClose && (
					<button
						onClick={onClose}
						className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/10 transition-colors text-[var(--color-text-primary,#ffffff)] text-lg leading-none"
						aria-label="Close template gallery"
					>
						×
					</button>
				)}
			</div>

			<div className="flex gap-1.5 px-4 py-2.5 border-b border-[var(--color-border,#333333)] overflow-x-auto flex-shrink-0">
				<button
					onClick={() => setActiveCategory("all")}
					className={[
						"px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
						activeCategory === "all"
							? "bg-[#0078d4] text-white"
							: "bg-white/10 text-[var(--color-text-primary,#fff)] hover:bg-white/20",
					].join(" ")}
				>
					All
				</button>
				{CATEGORIES.map((cat) => (
					<button
						key={cat.key}
						onClick={() => setActiveCategory(cat.key)}
						className={[
							"px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors",
							activeCategory === cat.key
								? "bg-[#0078d4] text-white"
								: "bg-white/10 text-[var(--color-text-primary,#fff)] hover:bg-white/20",
						].join(" ")}
					>
						{cat.label}
					</button>
				))}
			</div>

			<div className="flex-1 overflow-y-auto p-4">
				<div className="grid grid-cols-2 gap-3">
					{displayed.map((template) => (
						<button
							key={template.id}
							onClick={() => onSelectTemplate(template)}
							className="group flex flex-col rounded-lg overflow-hidden border border-[var(--color-border,#333333)] hover:border-[#0078d4] transition-colors bg-[var(--color-panel-elevated,#1e1e1e)] text-left"
						>
							<div className="w-full overflow-hidden flex items-center justify-center bg-black/30">
								<PreviewCanvas template={template} />
							</div>
							<div className="px-2.5 py-2">
								<p className="text-xs font-semibold text-[var(--color-text-primary,#ffffff)] truncate leading-tight">
									{template.name}
								</p>
								<span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/10 text-[var(--color-text-primary,#aaa)]">
									{CATEGORIES.find((c) => c.key === template.category)?.label ?? template.category}
								</span>
							</div>
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
