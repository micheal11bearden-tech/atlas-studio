import {
	createTransitionScene,
	createMaskShapeNode,
	createParticleEmitterNode,
} from "./types";
import { addNode } from "./sceneGraph";
import { circlePath, starPath, rectanglePath, polygonPath, heartPath, diamondPath } from "./pathGenerators";
import { generateMotionKeyframes } from "./presetMotions";
import type { TransitionScene, MaskShapeNode } from "./types";
import type { MotionPresetType } from "./presetMotions";

export interface BuiltInPreset {
	id: string;
	label: string;
	category: string;
	motionType: MotionPresetType;
	build: (durationMs: number) => TransitionScene;
}

function makePreset(
	id: string,
	label: string,
	category: string,
	motionType: MotionPresetType,
	buildNodes: (scene: TransitionScene, durationMs: number) => TransitionScene,
): BuiltInPreset {
	return {
		id,
		label,
		category,
		motionType,
		build(durationMs: number) {
			let scene = createTransitionScene({ name: label, durationMs });
			scene.presetMotion = id;
			scene.metadata.category = category;
			scene = buildNodes(scene, durationMs);
			return scene;
		},
	};
}

function applyMotion(node: MaskShapeNode, motionType: MotionPresetType, durationMs: number): MaskShapeNode {
	const tracks = generateMotionKeyframes(motionType, durationMs);
	return { ...node, keyframeTracks: tracks as any[] };
}

export const BUILT_IN_PRESETS: BuiltInPreset[] = [
	// --- Reveal (5) ---
	makePreset("circle_iris_open", "Circle Iris Open", "reveal", "iris_open", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(circlePath(960, 540, 100), "Circle Iris"), "iris_open", dur);
		return addNode(scene, mask);
	}),
	makePreset("circle_iris_close", "Circle Iris Close", "reveal", "iris_close", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(circlePath(960, 540, 800), "Circle Iris"), "iris_close", dur);
		return addNode(scene, mask);
	}),
	makePreset("star_iris_open", "Star Iris Open", "reveal", "iris_open", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(starPath(960, 540, 100, 50, 5), "Star Iris"), "iris_open", dur);
		return addNode(scene, mask);
	}),
	makePreset("diamond_expand", "Diamond Expand", "reveal", "expand_center", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(diamondPath(960, 540, 200, 200), "Diamond"), "expand_center", dur);
		return addNode(scene, mask);
	}),
	makePreset("heart_reveal", "Heart Reveal", "reveal", "expand_center", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(heartPath(960, 540, 80), "Heart"), "expand_center", dur);
		return addNode(scene, mask);
	}),
	// --- Directional (6) ---
	makePreset("rect_slide_left", "Rectangle Slide Left", "directional", "slide_left", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Slide Rect"), "slide_left", dur);
		return addNode(scene, mask);
	}),
	makePreset("rect_slide_right", "Rectangle Slide Right", "directional", "slide_right", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Slide Rect"), "slide_right", dur);
		return addNode(scene, mask);
	}),
	makePreset("rect_slide_up", "Rectangle Slide Up", "directional", "slide_up", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Slide Rect"), "slide_up", dur);
		return addNode(scene, mask);
	}),
	makePreset("rect_slide_down", "Rectangle Slide Down", "directional", "slide_down", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Slide Rect"), "slide_down", dur);
		return addNode(scene, mask);
	}),
	makePreset("diagonal_wipe", "Diagonal Wipe", "directional", "diagonal_sweep", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 2800, 2800), "Diagonal"), "diagonal_sweep", dur);
		return addNode(scene, mask);
	}),
	makePreset("spiral_circle", "Spiral Circle", "directional", "spiral_inward", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(circlePath(960, 540, 200), "Spiral"), "spiral_inward", dur);
		return addNode(scene, mask);
	}),
	// --- Dynamic (5) ---
	makePreset("shatter_rect", "Shatter Rectangle", "dynamic", "shatter", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Shatter"), "shatter", dur);
		return addNode(scene, mask);
	}),
	makePreset("dissolve_circle", "Dissolve Circle", "dynamic", "dissolve", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(circlePath(960, 540, 600), "Dissolve"), "dissolve", dur);
		return addNode(scene, mask);
	}),
	makePreset("bounce_star", "Bouncing Star", "dynamic", "bounce_in", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(starPath(960, 540, 300, 150, 5), "Bounce Star"), "bounce_in", dur);
		return addNode(scene, mask);
	}),
	makePreset("elastic_diamond", "Elastic Diamond", "dynamic", "elastic_snap", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(diamondPath(960, 540, 400, 400), "Elastic"), "elastic_snap", dur);
		return addNode(scene, mask);
	}),
	makePreset("bounce_hexagon", "Bouncing Hexagon", "dynamic", "bounce_in", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(polygonPath(960, 540, 300, 6), "Hex Bounce"), "bounce_in", dur);
		return addNode(scene, mask);
	}),
	// --- 3D (5) ---
	makePreset("flip_rect", "Flip Rectangle", "3d", "flip_toward", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Flip"), "flip_toward", dur);
		return addNode(scene, mask);
	}),
	makePreset("cube_rect", "Cube Rotate", "3d", "cube_rotate", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Cube"), "cube_rotate", dur);
		return addNode(scene, mask);
	}),
	makePreset("fold_rect", "Fold / Unfold", "3d", "fold_unfold", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Fold"), "fold_unfold", dur);
		return addNode(scene, mask);
	}),
	makePreset("door_swing_rect", "Door Swing", "3d", "door_swing", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 960, 1080), "Door"), "door_swing", dur);
		return addNode(scene, mask);
	}),
	makePreset("page_turn_rect", "Page Turn", "3d", "page_turn", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Page"), "page_turn", dur);
		return addNode(scene, mask);
	}),
	// --- Stylized (5) ---
	makePreset("glitch_rect", "Glitch Reveal", "stylized", "glitch_reveal", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Glitch"), "glitch_reveal", dur);
		mask.edge = { ...mask.edge, chromaticAberration: { enabled: true, intensity: 8 } };
		return addNode(scene, mask);
	}),
	makePreset("vhs_rect", "VHS Tracking", "stylized", "vhs_tracking", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "VHS"), "vhs_tracking", dur);
		return addNode(scene, mask);
	}),
	makePreset("rgb_split_circle", "RGB Split Circle", "stylized", "rgb_split", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(circlePath(960, 540, 400), "RGB Split"), "rgb_split", dur);
		mask.edge = { ...mask.edge, chromaticAberration: { enabled: true, intensity: 12 } };
		return addNode(scene, mask);
	}),
	makePreset("pixelate_rect", "Pixelate Reveal", "stylized", "pixelate_reveal", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(rectanglePath(0, 0, 1920, 1080), "Pixelate"), "pixelate_reveal", dur);
		return addNode(scene, mask);
	}),
	makePreset("glitch_star", "Glitch Star", "stylized", "glitch_reveal", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(starPath(960, 540, 400, 200, 6), "Glitch Star"), "glitch_reveal", dur);
		mask.edge = { ...mask.edge, chromaticAberration: { enabled: true, intensity: 6 } };
		return addNode(scene, mask);
	}),
	// --- Particles combos (4) ---
	makePreset("star_sparks", "Star with Sparks", "reveal", "iris_open", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(starPath(960, 540, 100, 50, 5), "Star"), "iris_open", dur);
		let s = addNode(scene, mask);
		const particles = createParticleEmitterNode("edge", mask.id, "Sparks");
		particles.particle.color = "#ffcc00";
		particles.particle.velocity = 200;
		return addNode(s, particles);
	}),
	makePreset("circle_confetti", "Circle with Confetti", "reveal", "expand_center", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(circlePath(960, 540, 100), "Circle"), "expand_center", dur);
		let s = addNode(scene, mask);
		const particles = createParticleEmitterNode("edge", mask.id, "Confetti");
		particles.particle.shape = "square";
		particles.particle.color = ["#ff0066", "#00ccff", "#ffcc00", "#66ff00"];
		return addNode(s, particles);
	}),
	makePreset("heart_glow_particles", "Heart with Glow", "reveal", "expand_center", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(heartPath(960, 540, 80), "Heart"), "expand_center", dur);
		mask.edge = { ...mask.edge, glow: { enabled: true, color: "#ff3388", intensity: 0.8, radius: 20 } };
		let s = addNode(scene, mask);
		const particles = createParticleEmitterNode("edge", mask.id, "Hearts");
		particles.particle.color = "#ff3388";
		return addNode(s, particles);
	}),
	makePreset("diamond_smoke", "Diamond with Smoke", "dynamic", "elastic_snap", (scene, dur) => {
		const mask = applyMotion(createMaskShapeNode(diamondPath(960, 540, 300, 300), "Diamond"), "elastic_snap", dur);
		let s = addNode(scene, mask);
		const particles = createParticleEmitterNode("fill", mask.id, "Smoke");
		particles.particle.sizeMin = 10;
		particles.particle.sizeMax = 30;
		particles.particle.velocity = 30;
		particles.particle.gravity = -20;
		particles.particle.color = "rgba(200,200,200,0.5)";
		return addNode(s, particles);
	}),
];

export function getPreset(id: string): BuiltInPreset | undefined {
	return BUILT_IN_PRESETS.find((p) => p.id === id);
}

export function getPresetsByCategory(category: string): BuiltInPreset[] {
	return BUILT_IN_PRESETS.filter((p) => p.category === category);
}

export function buildPresetScene(
	presetId: string,
	durationMs: number,
): TransitionScene | undefined {
	const preset = getPreset(presetId);
	if (!preset) return undefined;
	return preset.build(durationMs);
}
