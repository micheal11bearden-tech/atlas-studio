import type {
	CanvasConfig,
	CanvasElement,
	ExportFormat,
	ExportOptions,
	ImageElement,
	ImageFilters,
	ImageLabProject,
	ShapeElement,
	StickerElement,
	TextElement,
} from "./types";
import { isImageElement, isShapeElement, isStickerElement, isTextElement } from "./types";

const FORMAT_MIME: Record<ExportFormat, string> = {
	png: "image/png",
	jpeg: "image/jpeg",
	webp: "image/webp",
};

export function buildFilterString(filters: ImageFilters): string {
	const parts: string[] = [];
	if (filters.brightness !== 100) parts.push(`brightness(${filters.brightness}%)`);
	if (filters.contrast !== 100) parts.push(`contrast(${filters.contrast}%)`);
	if (filters.saturation !== 100) parts.push(`saturate(${filters.saturation}%)`);
	if (filters.blur > 0) parts.push(`blur(${filters.blur}px)`);
	if (filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale}%)`);
	if (filters.sepia > 0) parts.push(`sepia(${filters.sepia}%)`);
	return parts.length > 0 ? parts.join(" ") : "none";
}

function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => resolve(img);
		img.onerror = reject;
		img.src = src;
	});
}

function drawTextElement(ctx: CanvasRenderingContext2D, el: TextElement): void {
	const fontStyle = `${el.fontWeight} ${el.fontSize}px ${el.fontFamily}`;
	ctx.font = fontStyle;
	ctx.textAlign = el.textAlign;
	ctx.textBaseline = "top";

	if (el.shadowColor) {
		ctx.shadowColor = el.shadowColor;
		ctx.shadowBlur = el.shadowBlur;
	}

	if (el.letterSpacing !== 0) {
		ctx.letterSpacing = `${el.letterSpacing}px`;
	}

	if (el.strokeColor) {
		ctx.strokeStyle = el.strokeColor;
		ctx.lineWidth = el.strokeWidth * 2;
		ctx.strokeText(el.text, 0, 0);
	}

	ctx.fillStyle = el.color;
	ctx.fillText(el.text, 0, 0);

	ctx.shadowColor = "transparent";
	ctx.shadowBlur = 0;
	ctx.letterSpacing = "0px";
}

async function drawImageElement(ctx: CanvasRenderingContext2D, el: ImageElement): Promise<void> {
	const img = await loadImage(el.src);
	const filterStr = buildFilterString(el.filters);
	if (filterStr !== "none") {
		ctx.filter = filterStr;
	}

	const hasCrop = el.cropWidth > 0 && el.cropHeight > 0;
	if (hasCrop) {
		ctx.drawImage(img, el.cropX, el.cropY, el.cropWidth, el.cropHeight, 0, 0, el.width, el.height);
	} else {
		ctx.drawImage(img, 0, 0, el.width, el.height);
	}

	ctx.filter = "none";
}

function drawShapeElement(ctx: CanvasRenderingContext2D, el: ShapeElement): void {
	ctx.fillStyle = el.fillColor;
	ctx.strokeStyle = el.strokeColor;
	ctx.lineWidth = el.strokeWidth;

	switch (el.shape) {
		case "rectangle": {
			if (el.cornerRadius > 0) {
				ctx.beginPath();
				ctx.roundRect(0, 0, el.width, el.height, el.cornerRadius);
				ctx.fill();
				if (el.strokeWidth > 0) ctx.stroke();
			} else {
				ctx.fillRect(0, 0, el.width, el.height);
				if (el.strokeWidth > 0) ctx.strokeRect(0, 0, el.width, el.height);
			}
			break;
		}
		case "circle": {
			const cx = el.width / 2;
			const cy = el.height / 2;
			const rx = el.width / 2;
			const ry = el.height / 2;
			ctx.beginPath();
			ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
			ctx.fill();
			if (el.strokeWidth > 0) ctx.stroke();
			break;
		}
		case "line": {
			ctx.beginPath();
			ctx.moveTo(0, el.height / 2);
			ctx.lineTo(el.width, el.height / 2);
			ctx.stroke();
			break;
		}
		case "arrow": {
			const headLen = Math.min(30, el.width * 0.2);
			const midY = el.height / 2;
			ctx.beginPath();
			ctx.moveTo(0, midY);
			ctx.lineTo(el.width - headLen, midY);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(el.width, midY);
			ctx.lineTo(el.width - headLen, midY - headLen * 0.5);
			ctx.lineTo(el.width - headLen, midY + headLen * 0.5);
			ctx.closePath();
			ctx.fill();
			break;
		}
		case "star": {
			const outerR = Math.min(el.width, el.height) / 2;
			const innerR = outerR * 0.4;
			const points = 5;
			const cx2 = el.width / 2;
			const cy2 = el.height / 2;
			ctx.beginPath();
			for (let i = 0; i < points * 2; i++) {
				const angle = (i * Math.PI) / points - Math.PI / 2;
				const r = i % 2 === 0 ? outerR : innerR;
				const x = cx2 + r * Math.cos(angle);
				const y = cy2 + r * Math.sin(angle);
				if (i === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			ctx.closePath();
			ctx.fill();
			if (el.strokeWidth > 0) ctx.stroke();
			break;
		}
	}
}

async function drawStickerElement(ctx: CanvasRenderingContext2D, el: StickerElement): Promise<void> {
	const img = await loadImage(el.src);
	ctx.drawImage(img, 0, 0, el.width, el.height);
}

function applyElementTransform(ctx: CanvasRenderingContext2D, el: CanvasElement): void {
	ctx.translate(el.x + el.width / 2, el.y + el.height / 2);
	if (el.rotation !== 0) {
		ctx.rotate((el.rotation * Math.PI) / 180);
	}
	ctx.translate(-el.width / 2, -el.height / 2);
}

async function drawElement(ctx: CanvasRenderingContext2D, el: CanvasElement): Promise<void> {
	ctx.save();
	ctx.globalAlpha = el.opacity;
	applyElementTransform(ctx, el);

	if (isTextElement(el)) {
		drawTextElement(ctx, el);
	} else if (isImageElement(el)) {
		await drawImageElement(ctx, el);
	} else if (isShapeElement(el)) {
		drawShapeElement(ctx, el);
	} else if (isStickerElement(el)) {
		await drawStickerElement(ctx, el);
	}

	ctx.restore();
}

export async function renderToCanvas(
	canvas: HTMLCanvasElement,
	config: CanvasConfig,
	elements: CanvasElement[],
): Promise<void> {
	canvas.width = config.width;
	canvas.height = config.height;

	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Could not get 2D context");

	ctx.fillStyle = config.backgroundColor;
	ctx.fillRect(0, 0, config.width, config.height);

	if (config.backgroundImage) {
		try {
			const bgImg = await loadImage(config.backgroundImage);
			ctx.drawImage(bgImg, 0, 0, config.width, config.height);
		} catch {
			// Background image failed to load — continue with solid color
		}
	}

	const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
	for (const el of sorted) {
		await drawElement(ctx, el);
	}
}

export async function exportProject(
	project: ImageLabProject,
	options: ExportOptions,
): Promise<string> {
	const canvas = document.createElement("canvas");
	await renderToCanvas(canvas, project.canvas, project.elements);
	const mime = FORMAT_MIME[options.format];
	const quality = options.format === "png" ? undefined : options.quality;
	return canvas.toDataURL(mime, quality);
}

export async function exportProjectAsBlob(
	project: ImageLabProject,
	options: ExportOptions,
): Promise<Blob> {
	const canvas = document.createElement("canvas");
	await renderToCanvas(canvas, project.canvas, project.elements);
	const mime = FORMAT_MIME[options.format];
	const quality = options.format === "png" ? undefined : options.quality;

	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (blob) resolve(blob);
				else reject(new Error("toBlob returned null"));
			},
			mime,
			quality,
		);
	});
}
