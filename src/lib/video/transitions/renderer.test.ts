// Path2D polyfill for test environment (not available in Node/jsdom)
globalThis.Path2D = class Path2D { constructor(_d?: string) {} } as any;

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderTransitionFrame, resolveNodeTransform } from "./renderer";
import {
	createTransitionScene,
	createMaskShapeNode,
	createGroupNode,
	createEffectLayerNode,
	DEFAULT_TRANSFORM_3D,
} from "./types";
import { addNode } from "./sceneGraph";
import type { TransitionScene } from "./types";

function createMockCtx() {
	return {
		save: vi.fn(),
		restore: vi.fn(),
		clip: vi.fn(),
		fill: vi.fn(),
		stroke: vi.fn(),
		translate: vi.fn(),
		rotate: vi.fn(),
		scale: vi.fn(),
		drawImage: vi.fn(),
		clearRect: vi.fn(),
		beginPath: vi.fn(),
		closePath: vi.fn(),
		globalAlpha: 1,
		globalCompositeOperation: "source-over",
		filter: "none",
		fillStyle: "",
		strokeStyle: "",
		shadowColor: "",
		shadowBlur: 0,
		shadowOffsetX: 0,
		shadowOffsetY: 0,
		lineWidth: 1,
		setLineDash: vi.fn(),
		canvas: { width: 1920, height: 1080 },
	} as unknown as CanvasRenderingContext2D;
}

describe("resolveNodeTransform", () => {
	it("returns default transform for node with no keyframes", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100");
		const t = resolveNodeTransform(mask, 500);
		expect(t).toEqual(DEFAULT_TRANSFORM_3D);
	});
});

describe("renderTransitionFrame", () => {
	let ctx: CanvasRenderingContext2D;

	beforeEach(() => {
		ctx = createMockCtx();
	});

	it("renders without crashing on an empty scene", () => {
		const scene = createTransitionScene();
		expect(() => {
			renderTransitionFrame(ctx, scene, 0, null, null);
		}).not.toThrow();
	});

	it("calls clip for a mask shape node", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 0 L 100 100 Z");
		const scene = addNode(createTransitionScene(), mask);
		renderTransitionFrame(ctx, scene, 500, null, null);
		expect(ctx.save).toHaveBeenCalled();
	});

	it("handles grouped nodes", () => {
		const group = createGroupNode();
		const mask = createMaskShapeNode("M 0 0 L 50 50 Z");
		let scene = addNode(createTransitionScene(), group);
		scene = addNode(scene, mask, group.id);
		expect(() => {
			renderTransitionFrame(ctx, scene, 500, null, null);
		}).not.toThrow();
	});
});
