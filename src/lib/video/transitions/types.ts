import { nanoid } from "nanoid";

// ---------- Keyframe types (defined locally — no existing keyframe module yet) ----------

export interface Keyframe {
	timeMs: number;
	value: number;
	easing?: string;
}

export interface KeyframeTrack {
	id: string;
	property: string;
	keyframes: Keyframe[];
	expression?: string;
}

// ---------- Transform3D ----------

export interface Transform3D {
	x: number;
	y: number;
	z: number;
	rotateX: number;
	rotateY: number;
	rotateZ: number;
	scale: number;
	perspective: number;
	anchorX: number;
	anchorY: number;
	opacity: number;
}

export const DEFAULT_TRANSFORM_3D: Readonly<Transform3D> = Object.freeze({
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

// ---------- Edge Effects ----------

export interface EdgeEffects {
	feather: number;
	glow: {
		enabled: boolean;
		color: string;
		intensity: number;
		radius: number;
	};
	shadow: {
		enabled: boolean;
		color: string;
		offsetX: number;
		offsetY: number;
		blur: number;
	};
	stroke: {
		enabled: boolean;
		color: string;
		width: number;
		dashPattern?: number[];
	};
	chromaticAberration: {
		enabled: boolean;
		intensity: number;
	};
	distortion: {
		enabled: boolean;
		type: "ripple" | "wave" | "bulge";
		intensity: number;
		frequency: number;
	};
}

export const DEFAULT_EDGE_EFFECTS: Readonly<EdgeEffects> = Object.freeze({
	feather: 0,
	glow: Object.freeze({ enabled: false, color: "#ffffff", intensity: 0, radius: 0 }),
	shadow: Object.freeze({ enabled: false, color: "#000000", offsetX: 0, offsetY: 0, blur: 0 }),
	stroke: Object.freeze({ enabled: false, color: "#ffffff", width: 0 }),
	chromaticAberration: Object.freeze({ enabled: false, intensity: 0 }),
	distortion: Object.freeze({ enabled: false, type: "ripple" as const, intensity: 0, frequency: 0 }),
});

// ---------- Blend Modes ----------

export type BlendMode =
	| "normal" | "multiply" | "screen" | "overlay"
	| "darken" | "lighten" | "color_dodge" | "color_burn"
	| "hard_light" | "soft_light" | "difference" | "exclusion";

// ---------- Base Node ----------

export type ColorLabel = "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink" | "none";

export interface BaseNode {
	id: string;
	type: string;
	name: string;
	visible: boolean;
	locked: boolean;
	colorLabel?: ColorLabel;
	transform3d: Transform3D;
	keyframeTracks: KeyframeTrack[];
	behaviors?: Behavior[];
}

// ---------- Node Types ----------

export interface MaskShapeNode extends BaseNode {
	type: "mask_shape";
	path: string;
	pathSmoothing: number;
	edge: EdgeEffects;
	children: TransitionNode[];
	morphTargets?: MorphTarget[];
}

export interface TextMaskNode extends BaseNode {
	type: "text_mask";
	text: string;
	fontFamily: string;
	fontSize: number;
	fontWeight: number;
	letterSpacing: number;
	edge: EdgeEffects;
}

export interface ParticleEmitterNode extends BaseNode {
	type: "particle_emitter";
	source: "edge" | "fill" | "point";
	sourceNodeId: string;
	particle: ParticleConfig;
	emission: EmissionConfig;
}

export interface ParticleConfig {
	shape: "circle" | "square" | "star" | "custom";
	customPath?: string;
	sizeMin: number;
	sizeMax: number;
	color: string | string[];
	lifetime: number;
	velocity: number;
	velocityVariance: number;
	gravity: number;
	drag: number;
	rotation: number;
	rotationVariance: number;
}

export interface EmissionConfig {
	rate: number;
	burst: number;
	spread: number;
	randomSeed: number;
}

export interface EffectLayerNode extends BaseNode {
	type: "effect_layer";
	effectType: "blur" | "glow" | "distortion" | "color_shift" | "pixelate" | "noise" | "wave" | "ripple";
	params: Record<string, number>;
	blendMode: BlendMode;
	blendOpacity: number;
}

export interface GroupNode extends BaseNode {
	type: "group";
	children: TransitionNode[];
}

export type TransitionNode =
	| MaskShapeNode
	| TextMaskNode
	| ParticleEmitterNode
	| EffectLayerNode
	| GroupNode;

// ---------- Behaviors (procedural, keyframe-free animation) ----------

export type BehaviorType = "spin" | "throw" | "oscillate" | "drift" | "pulse" | "orbit" | "wiggle";

export interface BehaviorBase {
	id: string;
	type: BehaviorType;
	enabled: boolean;
	startMs: number;
	endMs: number | null;
}

export interface SpinBehavior extends BehaviorBase {
	type: "spin";
	axis: "x" | "y" | "z";
	speed: number;
}

export interface ThrowBehavior extends BehaviorBase {
	type: "throw";
	velocityX: number;
	velocityY: number;
	deceleration: number;
}

export interface OscillateBehavior extends BehaviorBase {
	type: "oscillate";
	property: "x" | "y" | "scale" | "rotateZ" | "opacity";
	amplitude: number;
	frequency: number;
	phase: number;
}

export interface DriftBehavior extends BehaviorBase {
	type: "drift";
	directionDeg: number;
	speed: number;
	easing: string;
}

export interface PulseBehavior extends BehaviorBase {
	type: "pulse";
	scaleMin: number;
	scaleMax: number;
	frequency: number;
}

export interface OrbitBehavior extends BehaviorBase {
	type: "orbit";
	radiusX: number;
	radiusY: number;
	speed: number;
	phase: number;
}

export interface WiggleBehavior extends BehaviorBase {
	type: "wiggle";
	property: "x" | "y" | "rotateZ" | "scale";
	amount: number;
	frequency: number;
	seed: number;
}

export type Behavior =
	| SpinBehavior
	| ThrowBehavior
	| OscillateBehavior
	| DriftBehavior
	| PulseBehavior
	| OrbitBehavior
	| WiggleBehavior;

// ---------- Morph Targets ----------

export interface MorphTarget {
	path: string;
	timeMs: number;
}

// ---------- TransitionScene ----------

export interface TransitionSceneMetadata {
	tags: string[];
	category: string;
	thumbnail?: string;
	createdAt: string;
	updatedAt: string;
	aiGenerated: boolean;
	aiPrompt?: string;
}

export interface TransitionScene {
	id: string;
	name: string;
	durationMs: number;
	reveal: "clipB_through_mask" | "clipA_through_mask" | "both";
	presetMotion?: string;
	nodes: TransitionNode[];
	metadata: TransitionSceneMetadata;
}

// ---------- Factory Functions ----------

function baseNodeDefaults(name: string): Omit<BaseNode, "type"> {
	return {
		id: nanoid(8),
		name,
		visible: true,
		locked: false,
		transform3d: { ...DEFAULT_TRANSFORM_3D },
		keyframeTracks: [],
	};
}

export function createMaskShapeNode(path: string, name = "Shape Mask"): MaskShapeNode {
	return {
		...baseNodeDefaults(name),
		type: "mask_shape",
		path,
		pathSmoothing: 0,
		edge: structuredClone(DEFAULT_EDGE_EFFECTS) as EdgeEffects,
		children: [],
	};
}

export function createTextMaskNode(text: string, name = "Text Mask"): TextMaskNode {
	return {
		...baseNodeDefaults(name),
		type: "text_mask",
		text,
		fontFamily: "Inter",
		fontSize: 120,
		fontWeight: 700,
		letterSpacing: 0,
		edge: structuredClone(DEFAULT_EDGE_EFFECTS) as EdgeEffects,
	};
}

export function createParticleEmitterNode(
	source: "edge" | "fill" | "point",
	sourceNodeId: string,
	name = "Particles",
): ParticleEmitterNode {
	return {
		...baseNodeDefaults(name),
		type: "particle_emitter",
		source,
		sourceNodeId,
		particle: {
			shape: "circle",
			sizeMin: 2,
			sizeMax: 8,
			color: "#ffffff",
			lifetime: 1000,
			velocity: 100,
			velocityVariance: 30,
			gravity: 50,
			drag: 0.02,
			rotation: 0,
			rotationVariance: 180,
		},
		emission: {
			rate: 60,
			burst: 0,
			spread: 360,
			randomSeed: Math.floor(Math.random() * 99999),
		},
	};
}

export function createEffectLayerNode(
	effectType: EffectLayerNode["effectType"],
	name = "Effect",
): EffectLayerNode {
	return {
		...baseNodeDefaults(name),
		type: "effect_layer",
		effectType,
		params: {},
		blendMode: "normal",
		blendOpacity: 1,
	};
}

export function createGroupNode(name = "Group"): GroupNode {
	return {
		...baseNodeDefaults(name),
		type: "group",
		children: [],
	};
}

export function createTransitionScene(
	overrides: Partial<Pick<TransitionScene, "name" | "durationMs" | "reveal">> = {},
): TransitionScene {
	const now = new Date().toISOString();
	return {
		id: nanoid(8),
		name: overrides.name ?? "Custom Transition",
		durationMs: overrides.durationMs ?? 1000,
		reveal: overrides.reveal ?? "clipB_through_mask",
		nodes: [],
		metadata: {
			tags: [],
			category: "custom",
			createdAt: now,
			updatedAt: now,
			aiGenerated: false,
		},
	};
}
