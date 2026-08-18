import { nanoid } from "nanoid";

interface SimpleKeyframe {
	timeMs: number;
	value: number;
	easing?: string;
}

interface SimpleTrack {
	id: string;
	property: string;
	keyframes: SimpleKeyframe[];
}

export type MotionPresetCategory = "reveal" | "directional" | "dynamic" | "3d" | "stylized";

export interface MotionPresetMeta {
	type: MotionPresetType;
	label: string;
	category: MotionPresetCategory;
}

export type MotionPresetType =
	| "iris_open" | "iris_close" | "expand_center" | "expand_point" | "expand_edge"
	| "slide_left" | "slide_right" | "slide_up" | "slide_down"
	| "diagonal_sweep" | "spiral_inward" | "spiral_outward"
	| "shatter" | "dissolve" | "bounce_in" | "elastic_snap"
	| "flip_toward" | "cube_rotate" | "fold_unfold" | "door_swing" | "page_turn"
	| "glitch_reveal" | "vhs_tracking" | "rgb_split" | "pixelate_reveal";

export const MOTION_PRESET_CATALOG: MotionPresetMeta[] = [
	{ type: "iris_open", label: "Iris Open", category: "reveal" },
	{ type: "iris_close", label: "Iris Close", category: "reveal" },
	{ type: "expand_center", label: "Expand from Center", category: "reveal" },
	{ type: "expand_point", label: "Expand from Point", category: "reveal" },
	{ type: "expand_edge", label: "Expand from Edge", category: "reveal" },
	{ type: "slide_left", label: "Slide Left", category: "directional" },
	{ type: "slide_right", label: "Slide Right", category: "directional" },
	{ type: "slide_up", label: "Slide Up", category: "directional" },
	{ type: "slide_down", label: "Slide Down", category: "directional" },
	{ type: "diagonal_sweep", label: "Diagonal Sweep", category: "directional" },
	{ type: "spiral_inward", label: "Spiral Inward", category: "directional" },
	{ type: "spiral_outward", label: "Spiral Outward", category: "directional" },
	{ type: "shatter", label: "Shatter", category: "dynamic" },
	{ type: "dissolve", label: "Dissolve", category: "dynamic" },
	{ type: "bounce_in", label: "Bounce In", category: "dynamic" },
	{ type: "elastic_snap", label: "Elastic Snap", category: "dynamic" },
	{ type: "flip_toward", label: "Flip Toward Camera", category: "3d" },
	{ type: "cube_rotate", label: "Cube Rotate", category: "3d" },
	{ type: "fold_unfold", label: "Fold / Unfold", category: "3d" },
	{ type: "door_swing", label: "Door Swing", category: "3d" },
	{ type: "page_turn", label: "Page Turn", category: "3d" },
	{ type: "glitch_reveal", label: "Glitch Reveal", category: "stylized" },
	{ type: "vhs_tracking", label: "VHS Tracking", category: "stylized" },
	{ type: "rgb_split", label: "RGB Split Reveal", category: "stylized" },
	{ type: "pixelate_reveal", label: "Pixelate In/Out", category: "stylized" },
];

function track(property: string, keyframes: SimpleKeyframe[]): SimpleTrack {
	return { id: nanoid(8), property, keyframes };
}

function kf(timeMs: number, value: number, easing = "easeInOutCubic"): SimpleKeyframe {
	return { timeMs, value, easing };
}

export function generateMotionKeyframes(
	type: MotionPresetType,
	durationMs: number,
): SimpleTrack[] {
	const mid = durationMs / 2;
	const end = durationMs;

	switch (type) {
		case "iris_open":
			return [
				track("transform3d.scale", [kf(0, 0), kf(end, 1.2)]),
				track("transform3d.opacity", [kf(0, 1), kf(end, 1)]),
			];
		case "iris_close":
			return [
				track("transform3d.scale", [kf(0, 1.2), kf(end, 0)]),
			];
		case "expand_center":
			return [
				track("transform3d.scale", [kf(0, 0), kf(end, 3, "easeOutQuad")]),
			];
		case "expand_point":
			return [
				track("transform3d.scale", [kf(0, 0), kf(end, 2.5)]),
				track("transform3d.x", [kf(0, -400), kf(end, 0)]),
				track("transform3d.y", [kf(0, -300), kf(end, 0)]),
			];
		case "expand_edge":
			return [
				track("transform3d.scale", [kf(0, 0.01), kf(end, 2)]),
				track("transform3d.x", [kf(0, -960), kf(end, 0)]),
			];
		case "slide_left":
			return [
				track("transform3d.x", [kf(0, 1920), kf(end, 0)]),
			];
		case "slide_right":
			return [
				track("transform3d.x", [kf(0, -1920), kf(end, 0)]),
			];
		case "slide_up":
			return [
				track("transform3d.y", [kf(0, 1080), kf(end, 0)]),
			];
		case "slide_down":
			return [
				track("transform3d.y", [kf(0, -1080), kf(end, 0)]),
			];
		case "diagonal_sweep":
			return [
				track("transform3d.x", [kf(0, -1920), kf(end, 0)]),
				track("transform3d.y", [kf(0, -1080), kf(end, 0)]),
			];
		case "spiral_inward":
			return [
				track("transform3d.scale", [kf(0, 3), kf(end, 1)]),
				track("transform3d.rotateZ", [kf(0, 720), kf(end, 0)]),
			];
		case "spiral_outward":
			return [
				track("transform3d.scale", [kf(0, 0), kf(end, 1)]),
				track("transform3d.rotateZ", [kf(0, 0), kf(end, 720)]),
			];
		case "shatter":
			return [
				track("transform3d.scale", [kf(0, 1), kf(mid, 1.05), kf(end, 0)]),
				track("transform3d.opacity", [kf(0, 1), kf(mid, 1), kf(end, 0)]),
				track("transform3d.rotateZ", [kf(0, 0), kf(end, 15, "easeInQuad")]),
			];
		case "dissolve":
			return [
				track("transform3d.opacity", [kf(0, 0), kf(end, 1, "linear")]),
				track("transform3d.scale", [kf(0, 0.95), kf(end, 1)]),
			];
		case "bounce_in":
			return [
				track("transform3d.scale", [
					kf(0, 0),
					kf(end * 0.6, 1.15, "easeOutQuad"),
					kf(end * 0.8, 0.95),
					kf(end, 1),
				]),
			];
		case "elastic_snap":
			return [
				track("transform3d.scale", [
					kf(0, 0),
					kf(end * 0.5, 1.3, "easeOutQuad"),
					kf(end * 0.7, 0.9),
					kf(end * 0.85, 1.05),
					kf(end, 1),
				]),
			];
		case "flip_toward":
			return [
				track("transform3d.rotateY", [kf(0, -90), kf(end, 0, "easeOutBack")]),
				track("transform3d.perspective", [kf(0, 400), kf(end, 800)]),
			];
		case "cube_rotate":
			return [
				track("transform3d.rotateY", [kf(0, -90), kf(end, 0)]),
				track("transform3d.z", [kf(0, -500), kf(mid, -200), kf(end, 0)]),
			];
		case "fold_unfold":
			return [
				track("transform3d.rotateX", [kf(0, 90), kf(end, 0, "easeOutQuad")]),
				track("transform3d.perspective", [kf(0, 300), kf(end, 800)]),
			];
		case "door_swing":
			return [
				track("transform3d.rotateY", [kf(0, -120), kf(end, 0, "easeOutBack")]),
				track("transform3d.anchorX", [kf(0, 0), kf(end, 0)]),
			];
		case "page_turn":
			return [
				track("transform3d.rotateY", [kf(0, 0), kf(end, -180)]),
				track("transform3d.anchorX", [kf(0, 1), kf(end, 1)]),
				track("transform3d.perspective", [kf(0, 600), kf(end, 600)]),
			];
		case "glitch_reveal":
			return [
				track("transform3d.x", [
					kf(0, -20), kf(end * 0.1, 15),
					kf(end * 0.2, -10), kf(end * 0.3, 8),
					kf(end * 0.5, -5), kf(end * 0.7, 3),
					kf(end, 0),
				]),
				track("transform3d.opacity", [
					kf(0, 0), kf(end * 0.1, 1),
					kf(end * 0.15, 0), kf(end * 0.2, 1),
					kf(end * 0.5, 1), kf(end, 1),
				]),
			];
		case "vhs_tracking":
			return [
				track("transform3d.y", [
					kf(0, -50), kf(end * 0.2, 30),
					kf(end * 0.4, -20), kf(end * 0.6, 10),
					kf(end, 0),
				]),
				track("transform3d.scale", [kf(0, 1.02), kf(end, 1)]),
			];
		case "rgb_split":
			return [
				track("transform3d.x", [kf(0, -30), kf(mid, 0), kf(end, 0)]),
				track("transform3d.scale", [kf(0, 1.05), kf(end, 1)]),
			];
		case "pixelate_reveal":
			return [
				track("transform3d.scale", [kf(0, 0.1), kf(mid, 0.5), kf(end, 1)]),
				track("transform3d.opacity", [kf(0, 0), kf(mid, 0.8), kf(end, 1)]),
			];
	}
}
