export interface ImageLabProject {
	id: string;
	name: string;
	canvas: CanvasConfig;
	elements: CanvasElement[];
	selectedElementId: string | null;
}

export interface CanvasConfig {
	width: number;
	height: number;
	backgroundColor: string;
	backgroundImage: string | null;
}

export type CanvasElement = TextElement | ImageElement | ShapeElement | StickerElement;

export interface BaseElement {
	id: string;
	type: string;
	x: number;
	y: number;
	width: number;
	height: number;
	rotation: number;
	opacity: number;
	locked: boolean;
	zIndex: number;
}

export interface TextElement extends BaseElement {
	type: "text";
	text: string;
	fontFamily: string;
	fontSize: number;
	fontWeight: number;
	color: string;
	textAlign: "left" | "center" | "right";
	strokeColor: string | null;
	strokeWidth: number;
	shadowColor: string | null;
	shadowBlur: number;
	letterSpacing: number;
	lineHeight: number;
}

export interface ImageElement extends BaseElement {
	type: "image";
	src: string;
	assetId: string | null;
	cropX: number;
	cropY: number;
	cropWidth: number;
	cropHeight: number;
	filters: ImageFilters;
}

export interface ImageFilters {
	brightness: number;
	contrast: number;
	saturation: number;
	blur: number;
	grayscale: number;
	sepia: number;
}

export interface ShapeElement extends BaseElement {
	type: "shape";
	shape: "rectangle" | "circle" | "line" | "arrow" | "star";
	fillColor: string;
	strokeColor: string;
	strokeWidth: number;
	cornerRadius: number;
}

export interface StickerElement extends BaseElement {
	type: "sticker";
	src: string;
}

export type CanvasPreset = "instagram" | "youtube" | "story" | "og" | "custom";

export const CANVAS_PRESETS: Record<CanvasPreset, Pick<CanvasConfig, "width" | "height">> = {
	instagram: { width: 1080, height: 1080 },
	youtube: { width: 1920, height: 1080 },
	story: { width: 1080, height: 1920 },
	og: { width: 1200, height: 630 },
	custom: { width: 1080, height: 1080 },
};

export type ExportFormat = "png" | "jpeg" | "webp";

export interface ExportOptions {
	format: ExportFormat;
	quality: number;
}

export type TemplateCategory =
	| "meme"
	| "instagram"
	| "youtube-thumbnail"
	| "story"
	| "quote-card"
	| "announcement"
	| "music-cover"
	| "podcast-cover"
	| "twitter"
	| "flyer";

export interface ImageLabTemplate {
	id: string;
	name: string;
	category: TemplateCategory;
	previewThumbnail: string | null;
	canvas: CanvasConfig;
	elements: CanvasElement[];
}

export function isTextElement(el: CanvasElement): el is TextElement {
	return el.type === "text";
}

export function isImageElement(el: CanvasElement): el is ImageElement {
	return el.type === "image";
}

export function isShapeElement(el: CanvasElement): el is ShapeElement {
	return el.type === "shape";
}

export function isStickerElement(el: CanvasElement): el is StickerElement {
	return el.type === "sticker";
}

let _idCounter = 0;
function nextId(prefix: string): string {
	return `${prefix}-${++_idCounter}-${Date.now()}`;
}

export function createBaseElement(overrides: Partial<BaseElement> = {}): BaseElement {
	return {
		id: nextId("el"),
		type: "base",
		x: 0,
		y: 0,
		width: 200,
		height: 100,
		rotation: 0,
		opacity: 1,
		locked: false,
		zIndex: 0,
		...overrides,
	};
}

export function createTextElement(overrides: Partial<TextElement> = {}): TextElement {
	return {
		...createBaseElement(),
		id: nextId("text"),
		type: "text",
		text: "Text",
		fontFamily: "Inter",
		fontSize: 48,
		fontWeight: 700,
		color: "#ffffff",
		textAlign: "center",
		strokeColor: null,
		strokeWidth: 0,
		shadowColor: null,
		shadowBlur: 0,
		letterSpacing: 0,
		lineHeight: 1.2,
		width: 300,
		height: 80,
		...overrides,
	};
}

export function createImageElement(src: string, overrides: Partial<ImageElement> = {}): ImageElement {
	return {
		...createBaseElement(),
		id: nextId("img"),
		type: "image",
		src,
		assetId: null,
		cropX: 0,
		cropY: 0,
		cropWidth: 0,
		cropHeight: 0,
		filters: {
			brightness: 100,
			contrast: 100,
			saturation: 100,
			blur: 0,
			grayscale: 0,
			sepia: 0,
		},
		width: 400,
		height: 300,
		...overrides,
	};
}

export function createShapeElement(overrides: Partial<ShapeElement> = {}): ShapeElement {
	return {
		...createBaseElement(),
		id: nextId("shape"),
		type: "shape",
		shape: "rectangle",
		fillColor: "#3b82f6",
		strokeColor: "transparent",
		strokeWidth: 0,
		cornerRadius: 0,
		width: 200,
		height: 200,
		...overrides,
	};
}

export function createStickerElement(src: string, overrides: Partial<StickerElement> = {}): StickerElement {
	return {
		...createBaseElement(),
		id: nextId("sticker"),
		type: "sticker",
		src,
		width: 120,
		height: 120,
		...overrides,
	};
}

export function createCanvasConfig(preset: CanvasPreset = "instagram"): CanvasConfig {
	return {
		...CANVAS_PRESETS[preset],
		backgroundColor: "#000000",
		backgroundImage: null,
	};
}

export function createProject(name: string, preset: CanvasPreset = "instagram"): ImageLabProject {
	return {
		id: nextId("project"),
		name,
		canvas: createCanvasConfig(preset),
		elements: [],
		selectedElementId: null,
	};
}
