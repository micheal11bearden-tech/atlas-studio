import { describe, it, expect, vi } from "vitest";
import { textToSvgPath, textToMaskNode } from "./textToPath";

vi.mock("opentype.js", () => ({
	load: vi.fn((_url: string, callback: (err: Error | null, font?: any) => void) => {
		const mockFont = {
			getPath: (text: string, x: number, y: number, fontSize: number) => ({
				toPathData: () => `M 0 0 L ${fontSize} 0 L ${fontSize} ${fontSize} Z`,
			}),
		};
		callback(null, mockFont);
	}),
}));

describe("textToSvgPath", () => {
	it("converts text to an SVG path string", async () => {
		const path = await textToSvgPath("HELLO", {
			fontUrl: "/fonts/Inter.otf",
			fontSize: 120,
			x: 0,
			y: 0,
		});
		expect(path).toContain("M");
		expect(path).toContain("L");
	});
});

describe("textToMaskNode", () => {
	it("creates a TextMaskNode with resolved path data", async () => {
		const node = await textToMaskNode("HI", {
			fontUrl: "/fonts/Inter.otf",
			fontSize: 80,
		});
		expect(node.type).toBe("text_mask");
		expect(node.text).toBe("HI");
		expect(node.fontSize).toBe(80);
	});
});
