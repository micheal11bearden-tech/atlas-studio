import { describe, it, expect } from "vitest";
import {
	DEFAULT_TRANSFORM_3D,
	DEFAULT_EDGE_EFFECTS,
	createMaskShapeNode,
	createTextMaskNode,
	createParticleEmitterNode,
	createEffectLayerNode,
	createGroupNode,
	createTransitionScene,
} from "./types";
import type {
	Transform3D,
	EdgeEffects,
	TransitionScene,
	TransitionNode,
	MaskShapeNode,
	TextMaskNode,
	ParticleEmitterNode,
	EffectLayerNode,
	GroupNode,
	BlendMode,
} from "./types";

describe("DEFAULT_TRANSFORM_3D", () => {
	it("has correct default values", () => {
		expect(DEFAULT_TRANSFORM_3D).toEqual({
			x: 0,
			y: 0,
			z: 0,
			rotateX: 0,
			rotateY: 0,
			rotateZ: 0,
			scale: 1,
			perspective: 800,
			anchorX: 0.5,
			anchorY: 0.5,
			opacity: 1,
		});
	});

	it("is frozen", () => {
		expect(Object.isFrozen(DEFAULT_TRANSFORM_3D)).toBe(true);
	});
});

describe("DEFAULT_EDGE_EFFECTS", () => {
	it("has all effects disabled by default", () => {
		expect(DEFAULT_EDGE_EFFECTS.feather).toBe(0);
		expect(DEFAULT_EDGE_EFFECTS.glow.enabled).toBe(false);
		expect(DEFAULT_EDGE_EFFECTS.shadow.enabled).toBe(false);
		expect(DEFAULT_EDGE_EFFECTS.stroke.enabled).toBe(false);
		expect(DEFAULT_EDGE_EFFECTS.chromaticAberration.enabled).toBe(false);
		expect(DEFAULT_EDGE_EFFECTS.distortion.enabled).toBe(false);
	});

	it("is frozen (deep)", () => {
		expect(Object.isFrozen(DEFAULT_EDGE_EFFECTS)).toBe(true);
	});
});

describe("createMaskShapeNode", () => {
	it("creates a mask shape node with defaults", () => {
		const node = createMaskShapeNode("M 0 0 L 100 0 L 100 100 Z");
		expect(node.type).toBe("mask_shape");
		expect(node.path).toBe("M 0 0 L 100 0 L 100 100 Z");
		expect(node.pathSmoothing).toBe(0);
		expect(node.edge).toEqual(DEFAULT_EDGE_EFFECTS);
		expect(node.children).toEqual([]);
		expect(node.visible).toBe(true);
		expect(node.locked).toBe(false);
		expect(node.transform3d).toEqual(DEFAULT_TRANSFORM_3D);
		expect(node.keyframeTracks).toEqual([]);
		expect(node.id).toHaveLength(8);
	});

	it("creates unique IDs", () => {
		const a = createMaskShapeNode("M 0 0");
		const b = createMaskShapeNode("M 0 0");
		expect(a.id).not.toBe(b.id);
	});
});

describe("createTextMaskNode", () => {
	it("creates a text mask node with defaults", () => {
		const node = createTextMaskNode("HELLO");
		expect(node.type).toBe("text_mask");
		expect(node.text).toBe("HELLO");
		expect(node.fontFamily).toBe("Inter");
		expect(node.fontSize).toBe(120);
		expect(node.fontWeight).toBe(700);
		expect(node.letterSpacing).toBe(0);
		expect(node.edge).toEqual(DEFAULT_EDGE_EFFECTS);
	});
});

describe("createParticleEmitterNode", () => {
	it("creates a particle emitter with defaults", () => {
		const node = createParticleEmitterNode("edge", "src-node-id");
		expect(node.type).toBe("particle_emitter");
		expect(node.source).toBe("edge");
		expect(node.sourceNodeId).toBe("src-node-id");
		expect(node.particle.shape).toBe("circle");
		expect(node.particle.sizeMin).toBe(2);
		expect(node.particle.sizeMax).toBe(8);
		expect(node.emission.rate).toBe(60);
		expect(node.emission.burst).toBe(0);
	});
});

describe("createEffectLayerNode", () => {
	it("creates an effect layer node with defaults", () => {
		const node = createEffectLayerNode("blur");
		expect(node.type).toBe("effect_layer");
		expect(node.effectType).toBe("blur");
		expect(node.blendMode).toBe("normal");
		expect(node.blendOpacity).toBe(1);
		expect(node.params).toEqual({});
	});
});

describe("createGroupNode", () => {
	it("creates a group with empty children", () => {
		const node = createGroupNode();
		expect(node.type).toBe("group");
		expect(node.children).toEqual([]);
	});
});

describe("createTransitionScene", () => {
	it("creates a scene with defaults", () => {
		const scene = createTransitionScene();
		expect(scene.durationMs).toBe(1000);
		expect(scene.reveal).toBe("clipB_through_mask");
		expect(scene.nodes).toEqual([]);
		expect(scene.metadata.aiGenerated).toBe(false);
		expect(scene.metadata.tags).toEqual([]);
		expect(scene.id).toHaveLength(8);
	});

	it("accepts overrides", () => {
		const scene = createTransitionScene({
			name: "My Transition",
			durationMs: 2000,
			reveal: "both",
		});
		expect(scene.name).toBe("My Transition");
		expect(scene.durationMs).toBe(2000);
		expect(scene.reveal).toBe("both");
	});
});
