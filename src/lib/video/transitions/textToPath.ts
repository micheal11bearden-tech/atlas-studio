import * as opentype from "opentype.js";
import { createTextMaskNode } from "./types";
import type { TextMaskNode } from "./types";

export interface TextToPathOptions {
	fontUrl: string;
	fontSize: number;
	x?: number;
	y?: number;
}

function loadFont(url: string): Promise<opentype.Font> {
	return new Promise((resolve, reject) => {
		opentype.load(url, (err, font) => {
			if (err || !font) reject(err ?? new Error("Failed to load font"));
			else resolve(font);
		});
	});
}

export async function textToSvgPath(text: string, options: TextToPathOptions): Promise<string> {
	const font = await loadFont(options.fontUrl);
	const path = font.getPath(text, options.x ?? 0, options.y ?? options.fontSize, options.fontSize);
	return path.toPathData(2);
}

export interface TextToMaskOptions {
	fontUrl: string;
	fontSize?: number;
	fontFamily?: string;
}

export async function textToMaskNode(
	text: string,
	options: TextToMaskOptions,
): Promise<TextMaskNode> {
	const fontSize = options.fontSize ?? 120;
	const node = createTextMaskNode(text);
	node.fontSize = fontSize;
	if (options.fontFamily) node.fontFamily = options.fontFamily;
	return node;
}
