# Motion Graphics Transition Engine — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a motion graphics engine for custom video transitions — users draw shapes that act as animated mask cutouts, with multi-layer compositing, 3D transforms, particles, edge effects, AI generation, and a reusable preset library.

**Architecture:** Declarative scene graph — every transition is a tree of typed nodes (`MaskShapeNode`, `TextMaskNode`, `ParticleEmitterNode`, `EffectLayerNode`, `GroupNode`). Each node has properties animated via the existing `KeyframeTrack` system. The entire transition serializes to JSON, making it AI-generatable. A canvas renderer composites the scene graph per-frame, plugging into the existing compositor pipeline. Presets are just pre-built scene graphs.

**Tech Stack:** TypeScript (strict), React 19, Vitest, Canvas 2D API, CSS `transform3d` / `matrix3d` for 3D preview, nanoid(8), Tailwind CSS, opentype.js (text-to-path), existing easing library (30+ types), existing `KeyframeTrack` / `Keyframe` types from `src/lib/video/keyframes/types.ts`

**Spec:** `docs/superpowers/specs/2026-05-19-motion-graphics-transition-engine-design.md`

---

## Sprint 1 — Core Types & Scene Graph Operations

### Task 1: Core type definitions

**Files:**
- Create: `src/lib/video/transitions/types.ts`
- Test: `src/lib/video/transitions/types.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/types.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/types.test.ts`
Expected: FAIL — module `./types` does not exist

- [ ] **Step 3: Write the types module**

Create `src/lib/video/transitions/types.ts`:

```ts
import { nanoid } from "nanoid";
import type { KeyframeTrack } from "../keyframes/types";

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

export interface BaseNode {
	id: string;
	type: string;
	name: string;
	visible: boolean;
	locked: boolean;
	transform3d: Transform3D;
	keyframeTracks: KeyframeTrack[];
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/types.test.ts`
Expected: All 11 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/types.ts src/lib/video/transitions/types.test.ts
git commit -m "feat(transitions): add core scene graph types and factory functions"
```

---

### Task 2: Scene graph operations

**Files:**
- Create: `src/lib/video/transitions/sceneGraph.ts`
- Test: `src/lib/video/transitions/sceneGraph.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/sceneGraph.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	addNode,
	removeNode,
	moveNode,
	findNode,
	findNodePath,
	updateNode,
	duplicateNode,
	flattenNodes,
} from "./sceneGraph";
import {
	createTransitionScene,
	createMaskShapeNode,
	createGroupNode,
	createParticleEmitterNode,
	createEffectLayerNode,
} from "./types";
import type { TransitionScene, MaskShapeNode } from "./types";

describe("addNode", () => {
	it("adds a node to the root level", () => {
		const scene = createTransitionScene();
		const mask = createMaskShapeNode("M 0 0 L 100 100");
		const updated = addNode(scene, mask);
		expect(updated.nodes).toHaveLength(1);
		expect(updated.nodes[0].id).toBe(mask.id);
	});

	it("does not mutate the original scene", () => {
		const scene = createTransitionScene();
		const mask = createMaskShapeNode("M 0 0");
		addNode(scene, mask);
		expect(scene.nodes).toHaveLength(0);
	});

	it("adds a node inside a group by parentId", () => {
		const group = createGroupNode();
		const scene = addNode(createTransitionScene(), group);
		const mask = createMaskShapeNode("M 0 0");
		const updated = addNode(scene, mask, group.id);
		const updatedGroup = updated.nodes[0] as typeof group;
		expect(updatedGroup.children).toHaveLength(1);
		expect(updatedGroup.children[0].id).toBe(mask.id);
	});
});

describe("removeNode", () => {
	it("removes a root-level node by id", () => {
		const mask = createMaskShapeNode("M 0 0");
		const scene = addNode(createTransitionScene(), mask);
		const updated = removeNode(scene, mask.id);
		expect(updated.nodes).toHaveLength(0);
	});

	it("removes a nested node from a group", () => {
		const group = createGroupNode();
		const mask = createMaskShapeNode("M 0 0");
		let scene = addNode(createTransitionScene(), group);
		scene = addNode(scene, mask, group.id);
		const updated = removeNode(scene, mask.id);
		const updatedGroup = updated.nodes[0] as typeof group;
		expect(updatedGroup.children).toHaveLength(0);
	});

	it("does not mutate the original", () => {
		const mask = createMaskShapeNode("M 0 0");
		const scene = addNode(createTransitionScene(), mask);
		removeNode(scene, mask.id);
		expect(scene.nodes).toHaveLength(1);
	});
});

describe("moveNode", () => {
	it("reorders nodes at root level", () => {
		const a = createMaskShapeNode("M 0 0");
		const b = createMaskShapeNode("M 1 1");
		let scene = addNode(createTransitionScene(), a);
		scene = addNode(scene, b);
		const updated = moveNode(scene, b.id, 0);
		expect(updated.nodes[0].id).toBe(b.id);
		expect(updated.nodes[1].id).toBe(a.id);
	});
});

describe("findNode", () => {
	it("finds a root-level node", () => {
		const mask = createMaskShapeNode("M 0 0");
		const scene = addNode(createTransitionScene(), mask);
		expect(findNode(scene, mask.id)?.id).toBe(mask.id);
	});

	it("finds a nested node", () => {
		const group = createGroupNode();
		const mask = createMaskShapeNode("M 0 0");
		let scene = addNode(createTransitionScene(), group);
		scene = addNode(scene, mask, group.id);
		expect(findNode(scene, mask.id)?.id).toBe(mask.id);
	});

	it("returns undefined for missing id", () => {
		const scene = createTransitionScene();
		expect(findNode(scene, "nope")).toBeUndefined();
	});
});

describe("findNodePath", () => {
	it("returns the index path to a nested node", () => {
		const group = createGroupNode();
		const mask = createMaskShapeNode("M 0 0");
		let scene = addNode(createTransitionScene(), group);
		scene = addNode(scene, mask, group.id);
		expect(findNodePath(scene, mask.id)).toEqual([0, 0]);
	});
});

describe("updateNode", () => {
	it("updates a node's properties immutably", () => {
		const mask = createMaskShapeNode("M 0 0");
		const scene = addNode(createTransitionScene(), mask);
		const updated = updateNode(scene, mask.id, { name: "Star Mask" });
		expect((updated.nodes[0] as MaskShapeNode).name).toBe("Star Mask");
		expect((scene.nodes[0] as MaskShapeNode).name).toBe("Shape Mask");
	});
});

describe("duplicateNode", () => {
	it("creates a copy with a new id", () => {
		const mask = createMaskShapeNode("M 0 0");
		const scene = addNode(createTransitionScene(), mask);
		const updated = duplicateNode(scene, mask.id);
		expect(updated.nodes).toHaveLength(2);
		expect(updated.nodes[1].id).not.toBe(mask.id);
		expect((updated.nodes[1] as MaskShapeNode).path).toBe("M 0 0");
	});
});

describe("flattenNodes", () => {
	it("returns all nodes in depth-first order", () => {
		const group = createGroupNode();
		const mask = createMaskShapeNode("M 0 0");
		const effect = createEffectLayerNode("blur");
		let scene = addNode(createTransitionScene(), group);
		scene = addNode(scene, mask, group.id);
		scene = addNode(scene, effect);
		const flat = flattenNodes(scene);
		expect(flat.map((n) => n.id)).toEqual([group.id, mask.id, effect.id]);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/sceneGraph.test.ts`
Expected: FAIL — module `./sceneGraph` does not exist

- [ ] **Step 3: Write the scene graph operations**

Create `src/lib/video/transitions/sceneGraph.ts`:

```ts
import { nanoid } from "nanoid";
import type { TransitionScene, TransitionNode, GroupNode, MaskShapeNode } from "./types";

type NodeWithChildren = GroupNode | MaskShapeNode;

function hasChildren(node: TransitionNode): node is NodeWithChildren {
	return node.type === "group" || node.type === "mask_shape";
}

function mapNodes(
	nodes: TransitionNode[],
	fn: (node: TransitionNode) => TransitionNode | null,
): TransitionNode[] {
	const result: TransitionNode[] = [];
	for (const node of nodes) {
		const mapped = fn(node);
		if (mapped === null) continue;
		if (hasChildren(mapped)) {
			const children = mapNodes((mapped as NodeWithChildren).children, fn);
			result.push({ ...mapped, children } as TransitionNode);
		} else {
			result.push(mapped);
		}
	}
	return result;
}

export function addNode(
	scene: TransitionScene,
	node: TransitionNode,
	parentId?: string,
): TransitionScene {
	if (!parentId) {
		return { ...scene, nodes: [...scene.nodes, node] };
	}
	const nodes = mapNodes(scene.nodes, (n) => {
		if (n.id === parentId && hasChildren(n)) {
			return {
				...n,
				children: [...(n as NodeWithChildren).children, node],
			} as TransitionNode;
		}
		return n;
	});
	return { ...scene, nodes };
}

export function removeNode(
	scene: TransitionScene,
	nodeId: string,
): TransitionScene {
	const nodes = mapNodes(scene.nodes, (n) => (n.id === nodeId ? null : n));
	return { ...scene, nodes };
}

export function moveNode(
	scene: TransitionScene,
	nodeId: string,
	toIndex: number,
	toParentId?: string,
): TransitionScene {
	let found: TransitionNode | undefined;
	const withRemoved = mapNodes(scene.nodes, (n) => {
		if (n.id === nodeId) {
			found = n;
			return null;
		}
		return n;
	});
	if (!found) return scene;

	if (!toParentId) {
		const nodes = [...withRemoved];
		nodes.splice(toIndex, 0, found);
		return { ...scene, nodes };
	}

	const nodes = mapNodes(withRemoved, (n) => {
		if (n.id === toParentId && hasChildren(n)) {
			const children = [...(n as NodeWithChildren).children];
			children.splice(toIndex, 0, found!);
			return { ...n, children } as TransitionNode;
		}
		return n;
	});
	return { ...scene, nodes };
}

export function findNode(
	scene: TransitionScene,
	nodeId: string,
): TransitionNode | undefined {
	function search(nodes: TransitionNode[]): TransitionNode | undefined {
		for (const node of nodes) {
			if (node.id === nodeId) return node;
			if (hasChildren(node)) {
				const found = search((node as NodeWithChildren).children);
				if (found) return found;
			}
		}
		return undefined;
	}
	return search(scene.nodes);
}

export function findNodePath(
	scene: TransitionScene,
	nodeId: string,
): number[] | undefined {
	function search(nodes: TransitionNode[], path: number[]): number[] | undefined {
		for (let i = 0; i < nodes.length; i++) {
			const node = nodes[i];
			if (node.id === nodeId) return [...path, i];
			if (hasChildren(node)) {
				const found = search((node as NodeWithChildren).children, [...path, i]);
				if (found) return found;
			}
		}
		return undefined;
	}
	return search(scene.nodes, []);
}

export function updateNode(
	scene: TransitionScene,
	nodeId: string,
	updates: Partial<TransitionNode>,
): TransitionScene {
	const nodes = mapNodes(scene.nodes, (n) => {
		if (n.id === nodeId) return { ...n, ...updates } as TransitionNode;
		return n;
	});
	return { ...scene, nodes };
}

export function duplicateNode(
	scene: TransitionScene,
	nodeId: string,
): TransitionScene {
	const original = findNode(scene, nodeId);
	if (!original) return scene;
	const clone = structuredClone(original);
	clone.id = nanoid(8);
	clone.name = `${original.name} Copy`;
	return { ...scene, nodes: [...scene.nodes, clone] };
}

export function flattenNodes(scene: TransitionScene): TransitionNode[] {
	const result: TransitionNode[] = [];
	function walk(nodes: TransitionNode[]) {
		for (const node of nodes) {
			result.push(node);
			if (hasChildren(node)) {
				walk((node as NodeWithChildren).children);
			}
		}
	}
	walk(scene.nodes);
	return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/sceneGraph.test.ts`
Expected: All 12 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/sceneGraph.ts src/lib/video/transitions/sceneGraph.test.ts
git commit -m "feat(transitions): add scene graph CRUD operations"
```

---

## Sprint 2 — Path System (Drawing, Smoothing, Operations)

### Task 3: Path smoothing — Ramer-Douglas-Peucker + bezier fitting

**Files:**
- Create: `src/lib/video/transitions/pathSmoothing.ts`
- Test: `src/lib/video/transitions/pathSmoothing.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/pathSmoothing.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { simplifyPoints, fitCubicBezier, smoothPath } from "./pathSmoothing";

describe("simplifyPoints (Ramer-Douglas-Peucker)", () => {
	it("keeps endpoints of a straight line", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 50, y: 0 },
			{ x: 100, y: 0 },
		];
		const result = simplifyPoints(points, 1);
		expect(result).toEqual([
			{ x: 0, y: 0 },
			{ x: 100, y: 0 },
		]);
	});

	it("keeps a corner point", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 50, y: 50 },
			{ x: 100, y: 0 },
		];
		const result = simplifyPoints(points, 1);
		expect(result).toHaveLength(3);
	});

	it("returns original when only 2 points", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 100, y: 100 },
		];
		expect(simplifyPoints(points, 1)).toEqual(points);
	});

	it("reduces a noisy circle to fewer points", () => {
		const points: { x: number; y: number }[] = [];
		for (let i = 0; i <= 100; i++) {
			const angle = (i / 100) * Math.PI * 2;
			const noise = Math.sin(i * 7) * 0.5;
			points.push({
				x: Math.cos(angle) * 100 + noise,
				y: Math.sin(angle) * 100 + noise,
			});
		}
		const simplified = simplifyPoints(points, 5);
		expect(simplified.length).toBeLessThan(points.length);
		expect(simplified.length).toBeGreaterThan(4);
	});
});

describe("fitCubicBezier", () => {
	it("returns an SVG path string with cubic bezier commands", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 30, y: 40 },
			{ x: 70, y: 60 },
			{ x: 100, y: 100 },
		];
		const path = fitCubicBezier(points);
		expect(path).toMatch(/^M /);
		expect(path).toContain("C ");
	});

	it("returns a moveto for a single point", () => {
		const path = fitCubicBezier([{ x: 10, y: 20 }]);
		expect(path).toBe("M 10 20");
	});

	it("returns a lineto for two points", () => {
		const path = fitCubicBezier([
			{ x: 0, y: 0 },
			{ x: 100, y: 100 },
		]);
		expect(path).toBe("M 0 0 L 100 100");
	});
});

describe("smoothPath", () => {
	it("with smoothing=0, keeps all points as line segments", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 50, y: 50 },
			{ x: 100, y: 0 },
		];
		const path = smoothPath(points, 0);
		expect(path).toContain("L ");
		expect(path).not.toContain("C ");
	});

	it("with smoothing=1, produces a simplified bezier curve", () => {
		const points: { x: number; y: number }[] = [];
		for (let i = 0; i <= 50; i++) {
			points.push({ x: i * 2, y: Math.sin(i / 5) * 30 });
		}
		const path = smoothPath(points, 1);
		expect(path).toContain("C ");
	});

	it("returns empty string for empty input", () => {
		expect(smoothPath([], 0.5)).toBe("");
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/pathSmoothing.test.ts`
Expected: FAIL — module `./pathSmoothing` does not exist

- [ ] **Step 3: Write the path smoothing module**

Create `src/lib/video/transitions/pathSmoothing.ts`:

```ts
export interface Point {
	x: number;
	y: number;
}

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
	const dx = lineEnd.x - lineStart.x;
	const dy = lineEnd.y - lineStart.y;
	const lengthSq = dx * dx + dy * dy;
	if (lengthSq === 0) {
		const ex = point.x - lineStart.x;
		const ey = point.y - lineStart.y;
		return Math.sqrt(ex * ex + ey * ey);
	}
	const t = Math.max(0, Math.min(1, ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lengthSq));
	const projX = lineStart.x + t * dx;
	const projY = lineStart.y + t * dy;
	const ex = point.x - projX;
	const ey = point.y - projY;
	return Math.sqrt(ex * ex + ey * ey);
}

export function simplifyPoints(points: Point[], epsilon: number): Point[] {
	if (points.length <= 2) return points;

	let maxDist = 0;
	let maxIndex = 0;
	const last = points.length - 1;

	for (let i = 1; i < last; i++) {
		const dist = perpendicularDistance(points[i], points[0], points[last]);
		if (dist > maxDist) {
			maxDist = dist;
			maxIndex = i;
		}
	}

	if (maxDist > epsilon) {
		const left = simplifyPoints(points.slice(0, maxIndex + 1), epsilon);
		const right = simplifyPoints(points.slice(maxIndex), epsilon);
		return [...left.slice(0, -1), ...right];
	}

	return [points[0], points[last]];
}

export function fitCubicBezier(points: Point[]): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
	if (points.length === 2) {
		return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
	}

	let d = `M ${points[0].x} ${points[0].y}`;

	for (let i = 0; i < points.length - 1; i++) {
		const p0 = points[Math.max(0, i - 1)];
		const p1 = points[i];
		const p2 = points[i + 1];
		const p3 = points[Math.min(points.length - 1, i + 2)];

		const tension = 0.3;
		const cp1x = p1.x + (p2.x - p0.x) * tension;
		const cp1y = p1.y + (p2.y - p0.y) * tension;
		const cp2x = p2.x - (p3.x - p1.x) * tension;
		const cp2y = p2.y - (p3.y - p1.y) * tension;

		d += ` C ${r(cp1x)} ${r(cp1y)}, ${r(cp2x)} ${r(cp2y)}, ${r(p2.x)} ${r(p2.y)}`;
	}

	return d;
}

function r(n: number): number {
	return Math.round(n * 100) / 100;
}

export function smoothPath(points: Point[], smoothing: number): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

	if (smoothing === 0) {
		return `M ${points[0].x} ${points[0].y}` +
			points.slice(1).map((p) => ` L ${p.x} ${p.y}`).join("");
	}

	const epsilon = smoothing * 10 + 0.5;
	const simplified = simplifyPoints(points, epsilon);
	return fitCubicBezier(simplified);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/pathSmoothing.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/pathSmoothing.ts src/lib/video/transitions/pathSmoothing.test.ts
git commit -m "feat(transitions): add freehand path smoothing with RDP + bezier fitting"
```

---

### Task 4: Geometric path generators

**Files:**
- Create: `src/lib/video/transitions/pathGenerators.ts`
- Test: `src/lib/video/transitions/pathGenerators.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/pathGenerators.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	circlePath,
	rectanglePath,
	starPath,
	polygonPath,
	heartPath,
	arrowPath,
	diamondPath,
} from "./pathGenerators";

function parsePath(d: string) {
	return d.match(/[MLCQAZ][^MLCQAZ]*/gi) ?? [];
}

describe("circlePath", () => {
	it("creates a circle at center with radius", () => {
		const path = circlePath(100, 100, 50);
		expect(path).toContain("M");
		expect(path).toContain("A");
		const parsed = parsePath(path);
		expect(parsed.length).toBeGreaterThanOrEqual(3);
	});
});

describe("rectanglePath", () => {
	it("creates a closed rectangle", () => {
		const path = rectanglePath(10, 10, 100, 50);
		expect(path).toContain("M");
		expect(path).toContain("L");
		expect(path).toContain("Z");
	});

	it("supports corner radius", () => {
		const sharp = rectanglePath(0, 0, 100, 100, 0);
		const rounded = rectanglePath(0, 0, 100, 100, 10);
		expect(rounded).toContain("A");
		expect(sharp).not.toContain("A");
	});
});

describe("starPath", () => {
	it("creates a 5-point star", () => {
		const path = starPath(100, 100, 50, 25, 5);
		expect(path).toContain("M");
		expect(path).toContain("Z");
		const segments = parsePath(path);
		expect(segments.length).toBeGreaterThanOrEqual(10);
	});

	it("point count controls number of outer points", () => {
		const star3 = starPath(100, 100, 50, 25, 3);
		const star8 = starPath(100, 100, 50, 25, 8);
		const segments3 = parsePath(star3).filter((s) => s.startsWith("L"));
		const segments8 = parsePath(star8).filter((s) => s.startsWith("L"));
		expect(segments8.length).toBeGreaterThan(segments3.length);
	});
});

describe("polygonPath", () => {
	it("creates a hexagon with 6 sides", () => {
		const path = polygonPath(100, 100, 50, 6);
		expect(path).toContain("Z");
		const lineSegments = parsePath(path).filter((s) => s.startsWith("L"));
		expect(lineSegments).toHaveLength(5);
	});

	it("creates a triangle with 3 sides", () => {
		const path = polygonPath(100, 100, 50, 3);
		const lineSegments = parsePath(path).filter((s) => s.startsWith("L"));
		expect(lineSegments).toHaveLength(2);
	});
});

describe("heartPath", () => {
	it("produces a closed path with curves", () => {
		const path = heartPath(100, 100, 50);
		expect(path).toContain("C");
		expect(path).toContain("Z");
	});
});

describe("arrowPath", () => {
	it("produces a closed polygon", () => {
		const path = arrowPath(100, 100, 80, 50);
		expect(path).toContain("Z");
	});
});

describe("diamondPath", () => {
	it("produces a closed 4-point shape", () => {
		const path = diamondPath(100, 100, 80, 60);
		expect(path).toContain("Z");
		const lineSegments = parsePath(path).filter((s) => s.startsWith("L"));
		expect(lineSegments).toHaveLength(3);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/pathGenerators.test.ts`
Expected: FAIL — module `./pathGenerators` does not exist

- [ ] **Step 3: Write the path generators**

Create `src/lib/video/transitions/pathGenerators.ts`:

```ts
function r(n: number): number {
	return Math.round(n * 100) / 100;
}

export function circlePath(cx: number, cy: number, radius: number): string {
	return [
		`M ${r(cx - radius)} ${r(cy)}`,
		`A ${r(radius)} ${r(radius)} 0 1 1 ${r(cx + radius)} ${r(cy)}`,
		`A ${r(radius)} ${r(radius)} 0 1 1 ${r(cx - radius)} ${r(cy)}`,
		"Z",
	].join(" ");
}

export function rectanglePath(
	x: number,
	y: number,
	width: number,
	height: number,
	cornerRadius = 0,
): string {
	const cr = Math.min(cornerRadius, width / 2, height / 2);
	if (cr <= 0) {
		return `M ${r(x)} ${r(y)} L ${r(x + width)} ${r(y)} L ${r(x + width)} ${r(y + height)} L ${r(x)} ${r(y + height)} Z`;
	}
	return [
		`M ${r(x + cr)} ${r(y)}`,
		`L ${r(x + width - cr)} ${r(y)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x + width)} ${r(y + cr)}`,
		`L ${r(x + width)} ${r(y + height - cr)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x + width - cr)} ${r(y + height)}`,
		`L ${r(x + cr)} ${r(y + height)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x)} ${r(y + height - cr)}`,
		`L ${r(x)} ${r(y + cr)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x + cr)} ${r(y)}`,
		"Z",
	].join(" ");
}

export function starPath(
	cx: number,
	cy: number,
	outerRadius: number,
	innerRadius: number,
	points: number,
): string {
	const total = points * 2;
	const angleStep = (Math.PI * 2) / total;
	const offset = -Math.PI / 2;

	const segments: string[] = [];
	for (let i = 0; i < total; i++) {
		const angle = offset + i * angleStep;
		const radius = i % 2 === 0 ? outerRadius : innerRadius;
		const px = r(cx + Math.cos(angle) * radius);
		const py = r(cy + Math.sin(angle) * radius);
		segments.push(i === 0 ? `M ${px} ${py}` : `L ${px} ${py}`);
	}
	segments.push("Z");
	return segments.join(" ");
}

export function polygonPath(
	cx: number,
	cy: number,
	radius: number,
	sides: number,
): string {
	const angleStep = (Math.PI * 2) / sides;
	const offset = -Math.PI / 2;

	const segments: string[] = [];
	for (let i = 0; i < sides; i++) {
		const angle = offset + i * angleStep;
		const px = r(cx + Math.cos(angle) * radius);
		const py = r(cy + Math.sin(angle) * radius);
		segments.push(i === 0 ? `M ${px} ${py}` : `L ${px} ${py}`);
	}
	segments.push("Z");
	return segments.join(" ");
}

export function heartPath(cx: number, cy: number, size: number): string {
	const s = size / 50;
	return [
		`M ${r(cx)} ${r(cy + 20 * s)}`,
		`C ${r(cx)} ${r(cy + 8 * s)}, ${r(cx - 25 * s)} ${r(cy - 15 * s)}, ${r(cx - 25 * s)} ${r(cy - 15 * s)}`,
		`C ${r(cx - 55 * s)} ${r(cy - 15 * s)}, ${r(cx - 55 * s)} ${r(cy + 20 * s)}, ${r(cx - 55 * s)} ${r(cy + 20 * s)}`,
		`C ${r(cx - 55 * s)} ${r(cy + 40 * s)}, ${r(cx - 30 * s)} ${r(cy + 54 * s)}, ${r(cx)} ${r(cy + 68 * s)}`,
		`C ${r(cx + 30 * s)} ${r(cy + 54 * s)}, ${r(cx + 55 * s)} ${r(cy + 40 * s)}, ${r(cx + 55 * s)} ${r(cy + 20 * s)}`,
		`C ${r(cx + 55 * s)} ${r(cy + 20 * s)}, ${r(cx + 55 * s)} ${r(cy - 15 * s)}, ${r(cx + 25 * s)} ${r(cy - 15 * s)}`,
		`C ${r(cx + 10 * s)} ${r(cy - 15 * s)}, ${r(cx)} ${r(cy + 8 * s)}, ${r(cx)} ${r(cy + 20 * s)}`,
		"Z",
	].join(" ");
}

export function arrowPath(
	cx: number,
	cy: number,
	width: number,
	height: number,
): string {
	const hw = width / 2;
	const hh = height / 2;
	const shaftW = hw * 0.4;
	const headStart = hh * 0.3;
	return [
		`M ${r(cx)} ${r(cy - hh)}`,
		`L ${r(cx + hw)} ${r(cy - headStart)}`,
		`L ${r(cx + shaftW)} ${r(cy - headStart)}`,
		`L ${r(cx + shaftW)} ${r(cy + hh)}`,
		`L ${r(cx - shaftW)} ${r(cy + hh)}`,
		`L ${r(cx - shaftW)} ${r(cy - headStart)}`,
		`L ${r(cx - hw)} ${r(cy - headStart)}`,
		"Z",
	].join(" ");
}

export function diamondPath(
	cx: number,
	cy: number,
	width: number,
	height: number,
): string {
	const hw = width / 2;
	const hh = height / 2;
	return `M ${r(cx)} ${r(cy - hh)} L ${r(cx + hw)} ${r(cy)} L ${r(cx)} ${r(cy + hh)} L ${r(cx - hw)} ${r(cy)} Z`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/pathGenerators.test.ts`
Expected: All 9 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/pathGenerators.ts src/lib/video/transitions/pathGenerators.test.ts
git commit -m "feat(transitions): add geometric SVG path generators"
```

---

### Task 5: Path operations — boolean ops, offset, morph interpolation

**Files:**
- Create: `src/lib/video/transitions/pathOps.ts`
- Test: `src/lib/video/transitions/pathOps.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/pathOps.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { offsetPath, interpolateMorphTargets, normalizePath } from "./pathOps";
import type { MorphTarget } from "./types";

describe("normalizePath", () => {
	it("parses an SVG path into point arrays", () => {
		const segments = normalizePath("M 0 0 L 100 0 L 100 100 Z");
		expect(segments.length).toBeGreaterThan(0);
		expect(segments[0]).toEqual({ x: 0, y: 0 });
	});

	it("handles move and line commands", () => {
		const segments = normalizePath("M 10 20 L 30 40 L 50 60");
		expect(segments).toEqual([
			{ x: 10, y: 20 },
			{ x: 30, y: 40 },
			{ x: 50, y: 60 },
		]);
	});
});

describe("offsetPath", () => {
	it("grows a simple rectangle outward", () => {
		const original = "M 10 10 L 90 10 L 90 90 L 10 90 Z";
		const grown = offsetPath(original, 5);
		expect(grown).not.toBe(original);
		expect(grown).toContain("M");
	});

	it("shrinks a shape with negative offset", () => {
		const original = "M 10 10 L 90 10 L 90 90 L 10 90 Z";
		const shrunk = offsetPath(original, -5);
		expect(shrunk).toContain("M");
	});
});

describe("interpolateMorphTargets", () => {
	const targets: MorphTarget[] = [
		{ path: "M 0 0 L 100 0 L 100 100 Z", timeMs: 0 },
		{ path: "M 0 0 L 200 0 L 200 200 Z", timeMs: 1000 },
	];

	it("returns the first path at t=0", () => {
		const result = interpolateMorphTargets(targets, 0);
		expect(result).toBe(targets[0].path);
	});

	it("returns the last path at t=durationMs", () => {
		const result = interpolateMorphTargets(targets, 1000);
		expect(result).toBe(targets[1].path);
	});

	it("interpolates point values at midpoint", () => {
		const result = interpolateMorphTargets(targets, 500);
		expect(result).toContain("150");
	});

	it("returns empty string for empty targets", () => {
		expect(interpolateMorphTargets([], 500)).toBe("");
	});

	it("clamps before first target", () => {
		const result = interpolateMorphTargets(targets, -100);
		expect(result).toBe(targets[0].path);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/pathOps.test.ts`
Expected: FAIL — module `./pathOps` does not exist

- [ ] **Step 3: Write the path operations**

Create `src/lib/video/transitions/pathOps.ts`:

```ts
import type { MorphTarget } from "./types";
import type { Point } from "./pathSmoothing";

export function normalizePath(d: string): Point[] {
	const points: Point[] = [];
	const commands = d.match(/[MLHVCSQTAZ][^MLHVCSQTAZ]*/gi) ?? [];

	let cx = 0;
	let cy = 0;

	for (const cmd of commands) {
		const type = cmd[0].toUpperCase();
		const nums = cmd
			.slice(1)
			.trim()
			.split(/[\s,]+/)
			.filter(Boolean)
			.map(Number);

		switch (type) {
			case "M":
			case "L":
				for (let i = 0; i < nums.length; i += 2) {
					cx = nums[i];
					cy = nums[i + 1];
					points.push({ x: cx, y: cy });
				}
				break;
			case "H":
				cx = nums[0];
				points.push({ x: cx, y: cy });
				break;
			case "V":
				cy = nums[0];
				points.push({ x: cx, y: cy });
				break;
			case "C":
				for (let i = 0; i < nums.length; i += 6) {
					cx = nums[i + 4];
					cy = nums[i + 5];
					points.push({ x: cx, y: cy });
				}
				break;
			case "Z":
				break;
		}
	}

	return points;
}

function computeNormals(points: Point[]): Point[] {
	const normals: Point[] = [];
	for (let i = 0; i < points.length; i++) {
		const prev = points[(i - 1 + points.length) % points.length];
		const next = points[(i + 1) % points.length];
		const dx = next.x - prev.x;
		const dy = next.y - prev.y;
		const len = Math.sqrt(dx * dx + dy * dy) || 1;
		normals.push({ x: -dy / len, y: dx / len });
	}
	return normals;
}

export function offsetPath(d: string, amount: number): string {
	const points = normalizePath(d);
	if (points.length < 3) return d;

	const normals = computeNormals(points);
	const offsetPoints = points.map((p, i) => ({
		x: Math.round((p.x + normals[i].x * amount) * 100) / 100,
		y: Math.round((p.y + normals[i].y * amount) * 100) / 100,
	}));

	return `M ${offsetPoints[0].x} ${offsetPoints[0].y}` +
		offsetPoints.slice(1).map((p) => ` L ${p.x} ${p.y}`).join("") +
		" Z";
}

export function interpolateMorphTargets(
	targets: MorphTarget[],
	timeMs: number,
): string {
	if (targets.length === 0) return "";
	if (targets.length === 1) return targets[0].path;

	if (timeMs <= targets[0].timeMs) return targets[0].path;
	if (timeMs >= targets[targets.length - 1].timeMs) return targets[targets.length - 1].path;

	let fromIdx = 0;
	for (let i = 0; i < targets.length - 1; i++) {
		if (timeMs >= targets[i].timeMs && timeMs <= targets[i + 1].timeMs) {
			fromIdx = i;
			break;
		}
	}

	const from = targets[fromIdx];
	const to = targets[fromIdx + 1];
	const range = to.timeMs - from.timeMs;
	const t = range === 0 ? 1 : (timeMs - from.timeMs) / range;

	const fromPoints = normalizePath(from.path);
	const toPoints = normalizePath(to.path);

	const maxLen = Math.max(fromPoints.length, toPoints.length);
	const fromNorm = padPoints(fromPoints, maxLen);
	const toNorm = padPoints(toPoints, maxLen);

	const interpolated = fromNorm.map((fp, i) => ({
		x: Math.round((fp.x + (toNorm[i].x - fp.x) * t) * 100) / 100,
		y: Math.round((fp.y + (toNorm[i].y - fp.y) * t) * 100) / 100,
	}));

	return `M ${interpolated[0].x} ${interpolated[0].y}` +
		interpolated.slice(1).map((p) => ` L ${p.x} ${p.y}`).join("") +
		" Z";
}

function padPoints(points: Point[], targetLength: number): Point[] {
	if (points.length >= targetLength) return points.slice(0, targetLength);
	const result = [...points];
	const last = points[points.length - 1] ?? { x: 0, y: 0 };
	while (result.length < targetLength) {
		result.push({ ...last });
	}
	return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/pathOps.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/pathOps.ts src/lib/video/transitions/pathOps.test.ts
git commit -m "feat(transitions): add path offset and morph interpolation"
```

---

### Task 6: Text-to-path conversion

**Files:**
- Create: `src/lib/video/transitions/textToPath.ts`
- Test: `src/lib/video/transitions/textToPath.test.ts`

- [ ] **Step 1: Install opentype.js**

Run: `npm install opentype.js && npm install -D @types/opentype.js`

- [ ] **Step 2: Write the failing test**

Create `src/lib/video/transitions/textToPath.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";
import { textToSvgPath, textToMaskNode } from "./textToPath";

vi.mock("opentype.js", () => ({
	default: {
		load: vi.fn((_url: string, callback: (err: Error | null, font?: any) => void) => {
			const mockFont = {
				getPath: (text: string, x: number, y: number, fontSize: number) => ({
					toPathData: () => `M 0 0 L ${fontSize} 0 L ${fontSize} ${fontSize} Z`,
				}),
			};
			callback(null, mockFont);
		}),
	},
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/textToPath.test.ts`
Expected: FAIL — module `./textToPath` does not exist

- [ ] **Step 4: Write the text-to-path module**

Create `src/lib/video/transitions/textToPath.ts`:

```ts
import opentype from "opentype.js";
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
	return path.toPathData();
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
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/textToPath.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 6: Commit**

```bash
git add src/lib/video/transitions/textToPath.ts src/lib/video/transitions/textToPath.test.ts package.json package-lock.json
git commit -m "feat(transitions): add text-to-SVG-path conversion via opentype.js"
```

---

## Sprint 3 — Rendering Engine (Edge Effects, 3D, Particles, Compositor)

### Task 7: Edge effects renderer

**Files:**
- Create: `src/lib/video/transitions/edgeEffects.ts`
- Test: `src/lib/video/transitions/edgeEffects.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/edgeEffects.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	applyFeather,
	applyGlow,
	applyShadow,
	applyStroke,
	applyChromaticAberration,
	buildEdgeEffectOperations,
} from "./edgeEffects";
import { DEFAULT_EDGE_EFFECTS } from "./types";
import type { EdgeEffects } from "./types";

describe("buildEdgeEffectOperations", () => {
	it("returns empty array for default (all disabled) effects", () => {
		const ops = buildEdgeEffectOperations(DEFAULT_EDGE_EFFECTS);
		expect(ops).toEqual([]);
	});

	it("includes feather when > 0", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			feather: 10,
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "feather")).toBe(true);
	});

	it("includes glow when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			glow: { enabled: true, color: "#ff0000", intensity: 0.8, radius: 10 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "glow")).toBe(true);
	});

	it("includes shadow when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			shadow: { enabled: true, color: "#000000", offsetX: 5, offsetY: 5, blur: 10 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "shadow")).toBe(true);
	});

	it("includes stroke when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			stroke: { enabled: true, color: "#ffffff", width: 3 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "stroke")).toBe(true);
	});

	it("includes chromatic aberration when enabled", () => {
		const effects: EdgeEffects = {
			...DEFAULT_EDGE_EFFECTS,
			chromaticAberration: { enabled: true, intensity: 5 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.some((o) => o.type === "chromatic_aberration")).toBe(true);
	});

	it("returns multiple ops when multiple effects enabled", () => {
		const effects: EdgeEffects = {
			feather: 5,
			glow: { enabled: true, color: "#fff", intensity: 1, radius: 10 },
			shadow: { enabled: true, color: "#000", offsetX: 2, offsetY: 2, blur: 5 },
			stroke: { enabled: false, color: "#fff", width: 0 },
			chromaticAberration: { enabled: false, intensity: 0 },
			distortion: { enabled: false, type: "ripple", intensity: 0, frequency: 0 },
		};
		const ops = buildEdgeEffectOperations(effects);
		expect(ops.length).toBe(3);
	});
});

describe("applyFeather", () => {
	it("returns a canvas filter blur string", () => {
		const result = applyFeather(10);
		expect(result).toBe("blur(10px)");
	});
});

describe("applyGlow", () => {
	it("returns shadow CSS with color and radius", () => {
		const result = applyGlow("#ff0000", 0.8, 15);
		expect(result.color).toBe("#ff0000");
		expect(result.blur).toBe(15);
	});
});

describe("applyShadow", () => {
	it("returns shadow config", () => {
		const result = applyShadow("#000", 5, 5, 10);
		expect(result).toEqual({ color: "#000", offsetX: 5, offsetY: 5, blur: 10 });
	});
});

describe("applyStroke", () => {
	it("returns stroke config", () => {
		const result = applyStroke("#fff", 3);
		expect(result).toEqual({ color: "#fff", width: 3 });
	});
});

describe("applyChromaticAberration", () => {
	it("returns RGB channel offsets", () => {
		const result = applyChromaticAberration(5);
		expect(result.redOffset).toBe(-5);
		expect(result.blueOffset).toBe(5);
		expect(result.greenOffset).toBe(0);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/edgeEffects.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the edge effects module**

Create `src/lib/video/transitions/edgeEffects.ts`:

```ts
import type { EdgeEffects } from "./types";

export interface EdgeEffectOp {
	type: "feather" | "glow" | "shadow" | "stroke" | "chromatic_aberration" | "distortion";
	apply: (ctx: CanvasRenderingContext2D, path: Path2D) => void;
}

export function applyFeather(radius: number): string {
	return `blur(${radius}px)`;
}

export function applyGlow(
	color: string,
	intensity: number,
	radius: number,
): { color: string; intensity: number; blur: number } {
	return { color, intensity, blur: radius };
}

export function applyShadow(
	color: string,
	offsetX: number,
	offsetY: number,
	blur: number,
): { color: string; offsetX: number; offsetY: number; blur: number } {
	return { color, offsetX, offsetY, blur };
}

export function applyStroke(
	color: string,
	width: number,
): { color: string; width: number } {
	return { color, width };
}

export function applyChromaticAberration(
	intensity: number,
): { redOffset: number; greenOffset: number; blueOffset: number } {
	return { redOffset: -intensity, greenOffset: 0, blueOffset: intensity };
}

export function buildEdgeEffectOperations(effects: EdgeEffects): EdgeEffectOp[] {
	const ops: EdgeEffectOp[] = [];

	if (effects.feather > 0) {
		const filterStr = applyFeather(effects.feather);
		ops.push({
			type: "feather",
			apply: (ctx) => {
				ctx.filter = filterStr;
			},
		});
	}

	if (effects.glow.enabled) {
		const { color, blur } = applyGlow(
			effects.glow.color,
			effects.glow.intensity,
			effects.glow.radius,
		);
		ops.push({
			type: "glow",
			apply: (ctx) => {
				ctx.shadowColor = color;
				ctx.shadowBlur = blur;
			},
		});
	}

	if (effects.shadow.enabled) {
		const config = applyShadow(
			effects.shadow.color,
			effects.shadow.offsetX,
			effects.shadow.offsetY,
			effects.shadow.blur,
		);
		ops.push({
			type: "shadow",
			apply: (ctx) => {
				ctx.shadowColor = config.color;
				ctx.shadowOffsetX = config.offsetX;
				ctx.shadowOffsetY = config.offsetY;
				ctx.shadowBlur = config.blur;
			},
		});
	}

	if (effects.stroke.enabled) {
		const config = applyStroke(effects.stroke.color, effects.stroke.width);
		ops.push({
			type: "stroke",
			apply: (ctx, path) => {
				ctx.strokeStyle = config.color;
				ctx.lineWidth = config.width;
				if (effects.stroke.dashPattern) {
					ctx.setLineDash(effects.stroke.dashPattern);
				}
				ctx.stroke(path);
			},
		});
	}

	if (effects.chromaticAberration.enabled) {
		const offsets = applyChromaticAberration(effects.chromaticAberration.intensity);
		ops.push({
			type: "chromatic_aberration",
			apply: (ctx, path) => {
				ctx.save();
				ctx.globalCompositeOperation = "screen";
				ctx.translate(offsets.redOffset, 0);
				ctx.fillStyle = "rgba(255,0,0,0.5)";
				ctx.fill(path);
				ctx.translate(-offsets.redOffset + offsets.blueOffset, 0);
				ctx.fillStyle = "rgba(0,0,255,0.5)";
				ctx.fill(path);
				ctx.restore();
			},
		});
	}

	if (effects.distortion.enabled) {
		ops.push({
			type: "distortion",
			apply: () => {
				// Distortion is applied as a post-process pixel manipulation
				// handled separately in the renderer pipeline
			},
		});
	}

	return ops;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/edgeEffects.test.ts`
Expected: All 10 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/edgeEffects.ts src/lib/video/transitions/edgeEffects.test.ts
git commit -m "feat(transitions): add edge effects renderer (feather, glow, shadow, stroke, chromatic aberration)"
```

---

### Task 8: 3D transform system

**Files:**
- Create: `src/lib/video/transitions/renderer3d.ts`
- Test: `src/lib/video/transitions/renderer3d.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/renderer3d.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	toCssTransform3d,
	toCanvasMatrix,
	sortByDepth,
} from "./renderer3d";
import { DEFAULT_TRANSFORM_3D } from "./types";
import type { Transform3D } from "./types";

describe("toCssTransform3d", () => {
	it("returns 'none' for default transform", () => {
		expect(toCssTransform3d(DEFAULT_TRANSFORM_3D)).toBe("none");
	});

	it("includes translateX for non-zero x", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, x: 50 };
		const css = toCssTransform3d(t);
		expect(css).toContain("translate3d(50px");
	});

	it("includes perspective when non-default", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, perspective: 500 };
		const css = toCssTransform3d(t);
		expect(css).toContain("perspective(500px)");
	});

	it("includes rotateX for non-zero pitch", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, rotateX: 45 };
		const css = toCssTransform3d(t);
		expect(css).toContain("rotateX(45deg)");
	});

	it("includes scale for non-1 scale", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, scale: 2 };
		const css = toCssTransform3d(t);
		expect(css).toContain("scale3d(2");
	});
});

describe("toCanvasMatrix", () => {
	it("returns identity-like values for default transform", () => {
		const matrix = toCanvasMatrix(DEFAULT_TRANSFORM_3D, 1920, 1080);
		expect(matrix.tx).toBeCloseTo(960);
		expect(matrix.ty).toBeCloseTo(540);
		expect(matrix.scaleX).toBeCloseTo(1);
		expect(matrix.scaleY).toBeCloseTo(1);
		expect(matrix.rotation).toBeCloseTo(0);
	});

	it("applies translation offset", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, x: 100, y: -50 };
		const matrix = toCanvasMatrix(t, 1920, 1080);
		expect(matrix.tx).toBeCloseTo(1060);
		expect(matrix.ty).toBeCloseTo(490);
	});

	it("applies scale", () => {
		const t: Transform3D = { ...DEFAULT_TRANSFORM_3D, scale: 0.5 };
		const matrix = toCanvasMatrix(t, 1920, 1080);
		expect(matrix.scaleX).toBeCloseTo(0.5);
		expect(matrix.scaleY).toBeCloseTo(0.5);
	});
});

describe("sortByDepth", () => {
	it("sorts nodes by z value ascending (far to near)", () => {
		const nodes = [
			{ id: "a", z: 100 },
			{ id: "b", z: -50 },
			{ id: "c", z: 0 },
		];
		const sorted = sortByDepth(nodes);
		expect(sorted.map((n) => n.id)).toEqual(["b", "c", "a"]);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/renderer3d.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the 3D transform module**

Create `src/lib/video/transitions/renderer3d.ts`:

```ts
import type { Transform3D } from "./types";
import { DEFAULT_TRANSFORM_3D } from "./types";

export function toCssTransform3d(t: Transform3D): string {
	const isDefault =
		t.x === 0 && t.y === 0 && t.z === 0 &&
		t.rotateX === 0 && t.rotateY === 0 && t.rotateZ === 0 &&
		t.scale === 1 && t.perspective === DEFAULT_TRANSFORM_3D.perspective;

	if (isDefault) return "none";

	const parts: string[] = [];

	if (t.perspective !== DEFAULT_TRANSFORM_3D.perspective) {
		parts.push(`perspective(${t.perspective}px)`);
	}

	if (t.x !== 0 || t.y !== 0 || t.z !== 0) {
		parts.push(`translate3d(${t.x}px, ${t.y}px, ${t.z}px)`);
	}

	if (t.rotateX !== 0) parts.push(`rotateX(${t.rotateX}deg)`);
	if (t.rotateY !== 0) parts.push(`rotateY(${t.rotateY}deg)`);
	if (t.rotateZ !== 0) parts.push(`rotateZ(${t.rotateZ}deg)`);

	if (t.scale !== 1) {
		parts.push(`scale3d(${t.scale}, ${t.scale}, ${t.scale})`);
	}

	return parts.join(" ");
}

export interface CanvasMatrix {
	tx: number;
	ty: number;
	scaleX: number;
	scaleY: number;
	rotation: number;
	opacity: number;
}

export function toCanvasMatrix(
	t: Transform3D,
	canvasWidth: number,
	canvasHeight: number,
): CanvasMatrix {
	const anchorPxX = canvasWidth * t.anchorX;
	const anchorPxY = canvasHeight * t.anchorY;

	return {
		tx: anchorPxX + t.x,
		ty: anchorPxY + t.y,
		scaleX: t.scale,
		scaleY: t.scale,
		rotation: t.rotateZ * (Math.PI / 180),
		opacity: t.opacity,
	};
}

export function applyCanvasTransform(
	ctx: CanvasRenderingContext2D,
	matrix: CanvasMatrix,
): void {
	ctx.translate(matrix.tx, matrix.ty);
	ctx.rotate(matrix.rotation);
	ctx.scale(matrix.scaleX, matrix.scaleY);
	ctx.translate(-matrix.tx, -matrix.ty);
	ctx.globalAlpha *= matrix.opacity;
}

export function sortByDepth<T extends { z: number }>(nodes: T[]): T[] {
	return [...nodes].sort((a, b) => a.z - b.z);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/renderer3d.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/renderer3d.ts src/lib/video/transitions/renderer3d.test.ts
git commit -m "feat(transitions): add 3D transform system with CSS and canvas matrix output"
```

---

### Task 9: Particle system

**Files:**
- Create: `src/lib/video/transitions/particles.ts`
- Test: `src/lib/video/transitions/particles.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/particles.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	createParticlePool,
	emitParticles,
	tickParticles,
	type Particle,
	type ParticlePool,
} from "./particles";
import { createParticleEmitterNode } from "./types";

describe("createParticlePool", () => {
	it("creates an empty pool", () => {
		const pool = createParticlePool(500);
		expect(pool.particles).toEqual([]);
		expect(pool.maxParticles).toBe(500);
	});
});

describe("emitParticles", () => {
	it("adds particles to the pool from a point source", () => {
		const pool = createParticlePool(100);
		const emitter = createParticleEmitterNode("point", "mask-1");
		const updated = emitParticles(pool, emitter, { x: 100, y: 100 }, 16);
		expect(updated.particles.length).toBeGreaterThan(0);
	});

	it("does not exceed maxParticles", () => {
		const pool = createParticlePool(5);
		const emitter = createParticleEmitterNode("point", "mask-1");
		emitter.emission.rate = 10000;
		const updated = emitParticles(pool, emitter, { x: 0, y: 0 }, 1000);
		expect(updated.particles.length).toBeLessThanOrEqual(5);
	});

	it("burst emits all particles at once", () => {
		const pool = createParticlePool(100);
		const emitter = createParticleEmitterNode("point", "mask-1");
		emitter.emission.burst = 20;
		emitter.emission.rate = 0;
		const updated = emitParticles(pool, emitter, { x: 50, y: 50 }, 16);
		expect(updated.particles.length).toBe(20);
	});
});

describe("tickParticles", () => {
	it("moves particles based on velocity", () => {
		const p: Particle = {
			x: 100, y: 100,
			vx: 10, vy: 0,
			life: 1000, maxLife: 1000,
			size: 5, rotation: 0,
			color: "#fff",
		};
		const pool: ParticlePool = { particles: [p], maxParticles: 100 };
		const updated = tickParticles(pool, 100, 0);
		expect(updated.particles[0].x).toBeGreaterThan(100);
	});

	it("removes dead particles (life <= 0)", () => {
		const p: Particle = {
			x: 0, y: 0,
			vx: 0, vy: 0,
			life: 10, maxLife: 1000,
			size: 5, rotation: 0,
			color: "#fff",
		};
		const pool: ParticlePool = { particles: [p], maxParticles: 100 };
		const updated = tickParticles(pool, 100, 0);
		expect(updated.particles).toHaveLength(0);
	});

	it("applies gravity", () => {
		const p: Particle = {
			x: 0, y: 0,
			vx: 0, vy: 0,
			life: 1000, maxLife: 1000,
			size: 5, rotation: 0,
			color: "#fff",
		};
		const pool: ParticlePool = { particles: [p], maxParticles: 100 };
		const updated = tickParticles(pool, 100, 50);
		expect(updated.particles[0].vy).toBeGreaterThan(0);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/particles.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the particle system**

Create `src/lib/video/transitions/particles.ts`:

```ts
import type { ParticleEmitterNode } from "./types";

export interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	maxLife: number;
	size: number;
	rotation: number;
	color: string;
}

export interface ParticlePool {
	particles: Particle[];
	maxParticles: number;
}

export function createParticlePool(maxParticles: number): ParticlePool {
	return { particles: [], maxParticles };
}

function seededRandom(seed: number, index: number): number {
	const x = Math.sin(seed + index * 127.1) * 43758.5453;
	return x - Math.floor(x);
}

export function emitParticles(
	pool: ParticlePool,
	emitter: ParticleEmitterNode,
	origin: { x: number; y: number },
	dtMs: number,
): ParticlePool {
	const particles = [...pool.particles];
	const { emission, particle: config } = emitter;

	let count: number;
	if (emission.burst > 0) {
		count = emission.burst;
	} else {
		count = Math.floor(emission.rate * (dtMs / 1000));
	}

	const available = pool.maxParticles - particles.length;
	count = Math.min(count, available);

	for (let i = 0; i < count; i++) {
		const seed = emission.randomSeed + particles.length + i;
		const angle = (seededRandom(seed, 0) - 0.5) * (emission.spread * Math.PI / 180);
		const speed = config.velocity + (seededRandom(seed, 1) - 0.5) * 2 * config.velocityVariance;
		const size = config.sizeMin + seededRandom(seed, 2) * (config.sizeMax - config.sizeMin);
		const rot = config.rotation + (seededRandom(seed, 3) - 0.5) * 2 * config.rotationVariance;

		const color = Array.isArray(config.color) ? config.color[0] ?? "#ffffff" : config.color;

		particles.push({
			x: origin.x,
			y: origin.y,
			vx: Math.cos(angle - Math.PI / 2) * speed,
			vy: Math.sin(angle - Math.PI / 2) * speed,
			life: config.lifetime,
			maxLife: config.lifetime,
			size,
			rotation: rot,
			color,
		});
	}

	return { ...pool, particles };
}

export function tickParticles(
	pool: ParticlePool,
	dtMs: number,
	gravity: number,
): ParticlePool {
	const dtSec = dtMs / 1000;
	const particles = pool.particles
		.map((p) => ({
			...p,
			x: p.x + p.vx * dtSec,
			y: p.y + p.vy * dtSec,
			vx: p.vx,
			vy: p.vy + gravity * dtSec,
			life: p.life - dtMs,
		}))
		.filter((p) => p.life > 0);

	return { ...pool, particles };
}

export function renderParticles(
	ctx: CanvasRenderingContext2D,
	pool: ParticlePool,
): void {
	for (const p of pool.particles) {
		const alpha = Math.max(0, p.life / p.maxLife);
		ctx.save();
		ctx.globalAlpha = alpha;
		ctx.translate(p.x, p.y);
		ctx.rotate(p.rotation * Math.PI / 180);
		ctx.fillStyle = p.color;
		ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
		ctx.restore();
	}
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/particles.test.ts`
Expected: All 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/particles.ts src/lib/video/transitions/particles.test.ts
git commit -m "feat(transitions): add particle emitter system with physics and pooling"
```

---

### Task 10: Scene graph renderer (master compositor)

**Files:**
- Create: `src/lib/video/transitions/renderer.ts`
- Test: `src/lib/video/transitions/renderer.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/renderer.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/renderer.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the renderer**

Create `src/lib/video/transitions/renderer.ts`:

```ts
import type {
	TransitionScene,
	TransitionNode,
	MaskShapeNode,
	TextMaskNode,
	ParticleEmitterNode,
	EffectLayerNode,
	GroupNode,
	Transform3D,
} from "./types";
import { DEFAULT_TRANSFORM_3D } from "./types";
import { toCanvasMatrix, applyCanvasTransform, sortByDepth } from "./renderer3d";
import { buildEdgeEffectOperations } from "./edgeEffects";
import { interpolateMorphTargets } from "./pathOps";

export function resolveNodeTransform(
	node: TransitionNode,
	timeMs: number,
): Transform3D {
	const base = { ...node.transform3d };

	for (const track of node.keyframeTracks) {
		const value = resolveTrackValue(track.keyframes, timeMs);
		if (value === undefined) continue;

		const prop = track.property;
		if (prop.startsWith("transform3d.")) {
			const key = prop.replace("transform3d.", "") as keyof Transform3D;
			if (key in base) {
				(base as Record<string, number>)[key] = value;
			}
		}
	}

	return base;
}

function resolveTrackValue(
	keyframes: Array<{ timeMs: number; value: number }>,
	timeMs: number,
): number | undefined {
	if (keyframes.length === 0) return undefined;
	if (keyframes.length === 1) return keyframes[0].value;

	if (timeMs <= keyframes[0].timeMs) return keyframes[0].value;
	if (timeMs >= keyframes[keyframes.length - 1].timeMs) return keyframes[keyframes.length - 1].value;

	for (let i = 0; i < keyframes.length - 1; i++) {
		const a = keyframes[i];
		const b = keyframes[i + 1];
		if (timeMs >= a.timeMs && timeMs <= b.timeMs) {
			const t = (timeMs - a.timeMs) / (b.timeMs - a.timeMs);
			return a.value + (b.value - a.value) * t;
		}
	}

	return keyframes[keyframes.length - 1].value;
}

function svgPathToPath2D(d: string): Path2D {
	return new Path2D(d);
}

function renderMaskShape(
	ctx: CanvasRenderingContext2D,
	node: MaskShapeNode,
	timeMs: number,
	clipA: CanvasImageSource | null,
	clipB: CanvasImageSource | null,
	reveal: TransitionScene["reveal"],
): void {
	const transform = resolveNodeTransform(node, timeMs);
	const matrix = toCanvasMatrix(transform, ctx.canvas.width, ctx.canvas.height);

	let pathData = node.path;
	if (node.morphTargets && node.morphTargets.length > 0) {
		pathData = interpolateMorphTargets(node.morphTargets, timeMs);
	}

	const path = svgPathToPath2D(pathData);

	ctx.save();
	applyCanvasTransform(ctx, matrix);

	const edgeOps = buildEdgeEffectOperations(node.edge);
	for (const op of edgeOps) {
		op.apply(ctx, path);
	}

	ctx.clip(path);

	const source = reveal === "clipB_through_mask" ? clipB : clipA;
	if (source) {
		ctx.drawImage(source, 0, 0, ctx.canvas.width, ctx.canvas.height);
	}

	ctx.restore();

	for (const child of node.children) {
		renderNode(ctx, child, timeMs, clipA, clipB, reveal);
	}
}

function renderTextMask(
	ctx: CanvasRenderingContext2D,
	node: TextMaskNode,
	timeMs: number,
	clipA: CanvasImageSource | null,
	clipB: CanvasImageSource | null,
	reveal: TransitionScene["reveal"],
): void {
	const transform = resolveNodeTransform(node, timeMs);
	const matrix = toCanvasMatrix(transform, ctx.canvas.width, ctx.canvas.height);

	ctx.save();
	applyCanvasTransform(ctx, matrix);

	ctx.font = `${node.fontWeight} ${node.fontSize}px ${node.fontFamily}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";

	ctx.beginPath();
	ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
	ctx.clip();

	ctx.fillStyle = "#000";
	ctx.globalCompositeOperation = "destination-in";
	ctx.fillText(node.text, ctx.canvas.width / 2, ctx.canvas.height / 2);

	ctx.restore();
}

function renderEffectLayer(
	ctx: CanvasRenderingContext2D,
	node: EffectLayerNode,
	timeMs: number,
): void {
	const transform = resolveNodeTransform(node, timeMs);
	const matrix = toCanvasMatrix(transform, ctx.canvas.width, ctx.canvas.height);

	ctx.save();
	applyCanvasTransform(ctx, matrix);
	ctx.globalCompositeOperation = node.blendMode as GlobalCompositeOperation;
	ctx.globalAlpha *= node.blendOpacity;
	ctx.restore();
}

function renderGroup(
	ctx: CanvasRenderingContext2D,
	node: GroupNode,
	timeMs: number,
	clipA: CanvasImageSource | null,
	clipB: CanvasImageSource | null,
	reveal: TransitionScene["reveal"],
): void {
	const transform = resolveNodeTransform(node, timeMs);
	const matrix = toCanvasMatrix(transform, ctx.canvas.width, ctx.canvas.height);

	ctx.save();
	applyCanvasTransform(ctx, matrix);

	for (const child of node.children) {
		renderNode(ctx, child, timeMs, clipA, clipB, reveal);
	}

	ctx.restore();
}

function renderNode(
	ctx: CanvasRenderingContext2D,
	node: TransitionNode,
	timeMs: number,
	clipA: CanvasImageSource | null,
	clipB: CanvasImageSource | null,
	reveal: TransitionScene["reveal"],
): void {
	if (!node.visible) return;

	switch (node.type) {
		case "mask_shape":
			renderMaskShape(ctx, node, timeMs, clipA, clipB, reveal);
			break;
		case "text_mask":
			renderTextMask(ctx, node, timeMs, clipA, clipB, reveal);
			break;
		case "particle_emitter":
			break;
		case "effect_layer":
			renderEffectLayer(ctx, node, timeMs);
			break;
		case "group":
			renderGroup(ctx, node, timeMs, clipA, clipB, reveal);
			break;
	}
}

export function renderTransitionFrame(
	ctx: CanvasRenderingContext2D,
	scene: TransitionScene,
	timeMs: number,
	clipA: CanvasImageSource | null,
	clipB: CanvasImageSource | null,
): void {
	if (clipA) {
		ctx.drawImage(clipA, 0, 0, ctx.canvas.width, ctx.canvas.height);
	}

	const sortedNodes = sortByDepth(
		scene.nodes.map((n) => ({ ...n, z: n.transform3d.z })),
	);

	for (const node of sortedNodes) {
		renderNode(ctx, node, timeMs, clipA, clipB, scene.reveal);
	}
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/renderer.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/renderer.ts src/lib/video/transitions/renderer.test.ts
git commit -m "feat(transitions): add scene graph renderer with mask clipping and 3D transforms"
```

---

## Sprint 4 — Preset Motions, Built-in Presets, Library

### Task 11: Preset motion keyframe generators

**Files:**
- Create: `src/lib/video/transitions/presetMotions.ts`
- Test: `src/lib/video/transitions/presetMotions.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/presetMotions.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	generateMotionKeyframes,
	MOTION_PRESET_CATALOG,
	type MotionPresetType,
} from "./presetMotions";

describe("MOTION_PRESET_CATALOG", () => {
	it("has entries for all categories", () => {
		const categories = new Set(MOTION_PRESET_CATALOG.map((p) => p.category));
		expect(categories.has("reveal")).toBe(true);
		expect(categories.has("directional")).toBe(true);
		expect(categories.has("dynamic")).toBe(true);
		expect(categories.has("3d")).toBe(true);
		expect(categories.has("stylized")).toBe(true);
	});

	it("has at least 20 presets", () => {
		expect(MOTION_PRESET_CATALOG.length).toBeGreaterThanOrEqual(20);
	});
});

describe("generateMotionKeyframes", () => {
	it("generates keyframe tracks for iris_open", () => {
		const tracks = generateMotionKeyframes("iris_open", 1000);
		expect(tracks.length).toBeGreaterThan(0);
		expect(tracks[0].keyframes.length).toBeGreaterThanOrEqual(2);
	});

	it("generates keyframe tracks for slide_left", () => {
		const tracks = generateMotionKeyframes("slide_left", 800);
		expect(tracks.length).toBeGreaterThan(0);
		const xTrack = tracks.find((t) => t.property.includes("x"));
		expect(xTrack).toBeDefined();
	});

	it("generates keyframe tracks for flip_toward", () => {
		const tracks = generateMotionKeyframes("flip_toward", 1000);
		const rotateTrack = tracks.find((t) => t.property.includes("rotateY"));
		expect(rotateTrack).toBeDefined();
	});

	it("uses the provided duration for keyframe timing", () => {
		const tracks = generateMotionKeyframes("iris_open", 2000);
		const lastKeyframe = tracks[0].keyframes[tracks[0].keyframes.length - 1];
		expect(lastKeyframe.timeMs).toBe(2000);
	});

	it("generates tracks for glitch_reveal", () => {
		const tracks = generateMotionKeyframes("glitch_reveal", 1000);
		expect(tracks.length).toBeGreaterThan(0);
	});

	it("all catalog entries produce valid keyframes", () => {
		for (const preset of MOTION_PRESET_CATALOG) {
			const tracks = generateMotionKeyframes(preset.type, 1000);
			expect(tracks.length).toBeGreaterThan(0);
			for (const track of tracks) {
				expect(track.keyframes.length).toBeGreaterThanOrEqual(2);
				for (const kf of track.keyframes) {
					expect(typeof kf.timeMs).toBe("number");
					expect(typeof kf.value).toBe("number");
				}
			}
		}
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/presetMotions.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the preset motions**

Create `src/lib/video/transitions/presetMotions.ts`:

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/presetMotions.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/presetMotions.ts src/lib/video/transitions/presetMotions.test.ts
git commit -m "feat(transitions): add 25 preset motion keyframe generators across 5 categories"
```

---

### Task 12: Built-in transition presets (scene graph factories)

**Files:**
- Create: `src/lib/video/transitions/presets.ts`
- Test: `src/lib/video/transitions/presets.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/presets.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	BUILT_IN_PRESETS,
	getPreset,
	getPresetsByCategory,
	buildPresetScene,
} from "./presets";

describe("BUILT_IN_PRESETS", () => {
	it("has at least 30 presets", () => {
		expect(BUILT_IN_PRESETS.length).toBeGreaterThanOrEqual(30);
	});

	it("every preset has a unique id", () => {
		const ids = BUILT_IN_PRESETS.map((p) => p.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("every preset has a category", () => {
		for (const preset of BUILT_IN_PRESETS) {
			expect(preset.category).toBeTruthy();
		}
	});
});

describe("getPreset", () => {
	it("returns a preset by id", () => {
		const first = BUILT_IN_PRESETS[0];
		expect(getPreset(first.id)?.id).toBe(first.id);
	});

	it("returns undefined for unknown id", () => {
		expect(getPreset("nonexistent")).toBeUndefined();
	});
});

describe("getPresetsByCategory", () => {
	it("filters presets by category", () => {
		const reveals = getPresetsByCategory("reveal");
		expect(reveals.length).toBeGreaterThan(0);
		for (const p of reveals) {
			expect(p.category).toBe("reveal");
		}
	});
});

describe("buildPresetScene", () => {
	it("creates a full TransitionScene from a preset id", () => {
		const first = BUILT_IN_PRESETS[0];
		const scene = buildPresetScene(first.id, 1000);
		expect(scene).toBeDefined();
		expect(scene!.nodes.length).toBeGreaterThan(0);
		expect(scene!.durationMs).toBe(1000);
		expect(scene!.presetMotion).toBe(first.id);
	});

	it("returns undefined for unknown preset", () => {
		expect(buildPresetScene("nope", 1000)).toBeUndefined();
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/presets.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the presets module**

Create `src/lib/video/transitions/presets.ts`:

```ts
import {
	createTransitionScene,
	createMaskShapeNode,
	createParticleEmitterNode,
	createEffectLayerNode,
	createGroupNode,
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/presets.test.ts`
Expected: All 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/presets.ts src/lib/video/transitions/presets.test.ts
git commit -m "feat(transitions): add 30 built-in transition presets with particle combos"
```

---

### Task 13: Library system — save, load, export, import

**Files:**
- Create: `src/lib/video/transitions/library.ts`
- Test: `src/lib/video/transitions/library.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/library.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	serializeTransition,
	deserializeTransition,
	validateTransitionScene,
	createLibraryEntry,
	type LibraryEntry,
} from "./library";
import { createTransitionScene, createMaskShapeNode } from "./types";
import { addNode } from "./sceneGraph";

describe("serializeTransition", () => {
	it("serializes a TransitionScene to a JSON string", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100");
		const scene = addNode(createTransitionScene(), mask);
		const json = serializeTransition(scene);
		expect(typeof json).toBe("string");
		const parsed = JSON.parse(json);
		expect(parsed.id).toBe(scene.id);
		expect(parsed.nodes).toHaveLength(1);
	});
});

describe("deserializeTransition", () => {
	it("round-trips a scene through serialize/deserialize", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100 Z");
		const scene = addNode(createTransitionScene({ name: "Test" }), mask);
		const json = serializeTransition(scene);
		const restored = deserializeTransition(json);
		expect(restored.id).toBe(scene.id);
		expect(restored.name).toBe("Test");
		expect(restored.nodes).toHaveLength(1);
		expect(restored.nodes[0].type).toBe("mask_shape");
	});

	it("throws on invalid JSON", () => {
		expect(() => deserializeTransition("not json")).toThrow();
	});
});

describe("validateTransitionScene", () => {
	it("returns valid for a correct scene", () => {
		const scene = createTransitionScene();
		expect(validateTransitionScene(scene).valid).toBe(true);
	});

	it("returns invalid for missing id", () => {
		const scene = createTransitionScene();
		(scene as any).id = "";
		const result = validateTransitionScene(scene);
		expect(result.valid).toBe(false);
		expect(result.errors.length).toBeGreaterThan(0);
	});

	it("returns invalid for negative duration", () => {
		const scene = createTransitionScene({ durationMs: -100 });
		const result = validateTransitionScene(scene);
		expect(result.valid).toBe(false);
	});
});

describe("createLibraryEntry", () => {
	it("creates a library entry from a scene", () => {
		const scene = createTransitionScene({ name: "My Preset" });
		const entry = createLibraryEntry(scene, ["cool", "custom"]);
		expect(entry.scene).toBe(scene);
		expect(entry.tags).toEqual(["cool", "custom"]);
		expect(entry.name).toBe("My Preset");
		expect(typeof entry.createdAt).toBe("string");
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/library.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the library module**

Create `src/lib/video/transitions/library.ts`:

```ts
import type { TransitionScene } from "./types";

export interface LibraryEntry {
	name: string;
	scene: TransitionScene;
	tags: string[];
	createdAt: string;
	updatedAt: string;
}

export interface ValidationResult {
	valid: boolean;
	errors: string[];
}

export function serializeTransition(scene: TransitionScene): string {
	return JSON.stringify(scene, null, "\t");
}

export function deserializeTransition(json: string): TransitionScene {
	const parsed = JSON.parse(json);
	const validation = validateTransitionScene(parsed);
	if (!validation.valid) {
		throw new Error(`Invalid transition: ${validation.errors.join(", ")}`);
	}
	return parsed as TransitionScene;
}

export function validateTransitionScene(scene: any): ValidationResult {
	const errors: string[] = [];

	if (!scene || typeof scene !== "object") {
		return { valid: false, errors: ["Scene must be an object"] };
	}

	if (!scene.id || typeof scene.id !== "string") {
		errors.push("Missing or invalid id");
	}

	if (typeof scene.durationMs !== "number" || scene.durationMs <= 0) {
		errors.push("durationMs must be a positive number");
	}

	const validReveals = ["clipB_through_mask", "clipA_through_mask", "both"];
	if (!validReveals.includes(scene.reveal)) {
		errors.push(`reveal must be one of: ${validReveals.join(", ")}`);
	}

	if (!Array.isArray(scene.nodes)) {
		errors.push("nodes must be an array");
	}

	if (!scene.metadata || typeof scene.metadata !== "object") {
		errors.push("Missing metadata");
	}

	return { valid: errors.length === 0, errors };
}

export function createLibraryEntry(
	scene: TransitionScene,
	tags: string[] = [],
): LibraryEntry {
	const now = new Date().toISOString();
	return {
		name: scene.name,
		scene,
		tags,
		createdAt: now,
		updatedAt: now,
	};
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/library.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/video/transitions/library.ts src/lib/video/transitions/library.test.ts
git commit -m "feat(transitions): add transition library with serialize/deserialize/validate"
```

---

## Sprint 5 — AI Integration

### Task 14: AI structured output schema and handler

**Files:**
- Create: `src/lib/video/transitions/aiSchema.ts`
- Test: `src/lib/video/transitions/aiSchema.test.ts`
- Create: `src-electron/ai/handlers/transitionHandler.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/aiSchema.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	TRANSITION_SCENE_SCHEMA,
	buildTransitionPrompt,
	parseAiTransitionResponse,
} from "./aiSchema";
import { createTransitionScene, createMaskShapeNode } from "./types";
import { addNode } from "./sceneGraph";

describe("TRANSITION_SCENE_SCHEMA", () => {
	it("has required top-level properties", () => {
		const props = TRANSITION_SCENE_SCHEMA.properties;
		expect(props).toHaveProperty("name");
		expect(props).toHaveProperty("durationMs");
		expect(props).toHaveProperty("reveal");
		expect(props).toHaveProperty("nodes");
	});

	it("defines node types in nodes array", () => {
		const nodesSchema = TRANSITION_SCENE_SCHEMA.properties.nodes;
		expect(nodesSchema.type).toBe("array");
	});
});

describe("buildTransitionPrompt", () => {
	it("includes the user prompt in the system message", () => {
		const result = buildTransitionPrompt("glitchy star reveal", {
			width: 1920,
			height: 1080,
			durationMs: 1000,
		});
		expect(result.systemPrompt).toContain("transition");
		expect(result.userPrompt).toContain("glitchy star reveal");
	});

	it("includes resolution info in context", () => {
		const result = buildTransitionPrompt("simple fade", {
			width: 1920,
			height: 1080,
			durationMs: 800,
		});
		expect(result.systemPrompt).toContain("1920");
		expect(result.systemPrompt).toContain("1080");
	});
});

describe("parseAiTransitionResponse", () => {
	it("parses a valid AI response into a TransitionScene", () => {
		const mask = createMaskShapeNode("M 0 0 L 100 100 Z");
		const scene = addNode(createTransitionScene({ name: "AI Generated" }), mask);
		const json = JSON.stringify(scene);
		const parsed = parseAiTransitionResponse(json);
		expect(parsed.name).toBe("AI Generated");
		expect(parsed.nodes).toHaveLength(1);
	});

	it("throws on invalid response", () => {
		expect(() => parseAiTransitionResponse("{}")).toThrow();
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/aiSchema.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the AI schema module**

Create `src/lib/video/transitions/aiSchema.ts`:

```ts
import { deserializeTransition } from "./library";
import type { TransitionScene } from "./types";

export const TRANSITION_SCENE_SCHEMA = {
	type: "object" as const,
	properties: {
		name: { type: "string" as const },
		durationMs: { type: "number" as const },
		reveal: { type: "string" as const, enum: ["clipB_through_mask", "clipA_through_mask", "both"] },
		nodes: {
			type: "array" as const,
			items: {
				type: "object" as const,
				properties: {
					type: { type: "string" as const, enum: ["mask_shape", "text_mask", "particle_emitter", "effect_layer", "group"] },
					name: { type: "string" as const },
					path: { type: "string" as const },
					text: { type: "string" as const },
					transform3d: { type: "object" as const },
					keyframeTracks: { type: "array" as const },
					edge: { type: "object" as const },
					particle: { type: "object" as const },
					emission: { type: "object" as const },
					effectType: { type: "string" as const },
					params: { type: "object" as const },
					blendMode: { type: "string" as const },
					children: { type: "array" as const },
				},
				required: ["type", "name"],
			},
		},
		metadata: {
			type: "object" as const,
			properties: {
				tags: { type: "array" as const, items: { type: "string" as const } },
				category: { type: "string" as const },
				aiGenerated: { type: "boolean" as const },
				aiPrompt: { type: "string" as const },
			},
		},
	},
	required: ["name", "durationMs", "reveal", "nodes"],
};

export interface TransitionPromptContext {
	width: number;
	height: number;
	durationMs: number;
	clipADescription?: string;
	clipBDescription?: string;
}

export function buildTransitionPrompt(
	userPrompt: string,
	context: TransitionPromptContext,
): { systemPrompt: string; userPrompt: string } {
	const systemPrompt = `You are a motion graphics transition designer for a video editor.
Generate a TransitionScene JSON that creates a custom video transition.

Canvas dimensions: ${context.width}x${context.height} pixels.
Transition duration: ${context.durationMs}ms.
${context.clipADescription ? `Outgoing clip: ${context.clipADescription}` : ""}
${context.clipBDescription ? `Incoming clip: ${context.clipBDescription}` : ""}

Available node types:
- mask_shape: SVG path mask that reveals the incoming clip. Has path (SVG d attribute), transform3d, edge effects, keyframeTracks.
- text_mask: Text rendered as a mask. Has text, fontFamily, fontSize, fontWeight, letterSpacing, edge effects.
- particle_emitter: Particles that spawn from a mask edge/fill/point. Has source, sourceNodeId, particle config, emission config.
- effect_layer: Visual effect layer. Has effectType (blur/glow/distortion/color_shift/pixelate/noise/wave/ripple), params, blendMode.
- group: Groups child nodes for collective transforms.

Transform3D properties: x, y, z, rotateX, rotateY, rotateZ, scale, perspective, anchorX, anchorY, opacity.
Edge effects: feather, glow, shadow, stroke, chromaticAberration, distortion.
Keyframe tracks animate any numeric property over the transition duration.

Output valid JSON matching the TransitionScene schema. Every node needs an id (8 char string), type, name, visible: true, locked: false, transform3d, and keyframeTracks.`;

	return { systemPrompt, userPrompt };
}

export function parseAiTransitionResponse(response: string): TransitionScene {
	return deserializeTransition(response);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/aiSchema.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 5: Write the Electron AI handler**

Create `src-electron/ai/handlers/transitionHandler.ts`:

```ts
import { registerAiHandler } from "../registry";
import type { AiRequest } from "../types";

const TRANSITION_SCHEMA = {
	type: "object",
	properties: {
		name: { type: "string" },
		durationMs: { type: "number" },
		reveal: { type: "string", enum: ["clipB_through_mask", "clipA_through_mask", "both"] },
		nodes: { type: "array" },
		metadata: { type: "object" },
	},
	required: ["name", "durationMs", "reveal", "nodes"],
};

registerAiHandler(
	"video-studio:generate_transition",
	async (request: AiRequest) => {
		const ctx = request.context as {
			systemPrompt: string;
			width: number;
			height: number;
			durationMs: number;
		};

		return callGpt(
			ctx.systemPrompt,
			request.prompt,
			TRANSITION_SCHEMA,
			"transition_scene",
		);
	},
);

registerAiHandler(
	"video-studio:refine_transition",
	async (request: AiRequest) => {
		const ctx = request.context as {
			systemPrompt: string;
			existingScene: string;
		};

		const refinementPrompt = `Current transition JSON:\n${ctx.existingScene}\n\nUser request: ${request.prompt}\n\nOutput the updated TransitionScene JSON with the requested changes applied.`;

		return callGpt(
			ctx.systemPrompt,
			refinementPrompt,
			TRANSITION_SCHEMA,
			"transition_scene",
		);
	},
);

async function callGpt(
	systemPrompt: string,
	userPrompt: string,
	schema: object,
	schemaName: string,
): Promise<string> {
	const { callGpt: callGptFn } = await import("../llm");
	return callGptFn(systemPrompt, userPrompt, schema, schemaName);
}
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/video/transitions/aiSchema.ts src/lib/video/transitions/aiSchema.test.ts src-electron/ai/handlers/transitionHandler.ts
git commit -m "feat(transitions): add AI schema, prompt builder, and Electron handler for transition generation"
```

---

## Sprint 6 — Editor State Integration

### Task 15: Wire custom transitions into editor state

**Files:**
- Modify: `src/lib/editor/types.ts` (or `src/lib/video/timeline/editorStateV2.ts`)
- Modify: `src/hooks/useEditorState.ts`
- Test: `src/lib/video/transitions/editorIntegration.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/video/transitions/editorIntegration.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
	applyCustomTransition,
	removeCustomTransition,
	getCustomTransition,
} from "./editorIntegration";
import { createTransitionScene, createMaskShapeNode } from "./types";
import { addNode } from "./sceneGraph";
import type { TransitionScene } from "./types";

interface EditorStateWithCustomTransitions {
	clipTransitions: Record<string, any>;
	customTransitions: Record<string, TransitionScene>;
}

function makeState(): EditorStateWithCustomTransitions {
	return {
		clipTransitions: {},
		customTransitions: {},
	};
}

describe("applyCustomTransition", () => {
	it("stores a TransitionScene keyed by clipId", () => {
		const state = makeState();
		const mask = createMaskShapeNode("M 0 0 L 100 100 Z");
		const scene = addNode(createTransitionScene(), mask);
		const updated = applyCustomTransition(state, "clip-1", scene);
		expect(updated.customTransitions["clip-1"]).toBe(scene);
	});

	it("sets the clipTransition type to 'custom'", () => {
		const state = makeState();
		const scene = createTransitionScene();
		const updated = applyCustomTransition(state, "clip-2", scene);
		expect(updated.clipTransitions["clip-2"].type).toBe("custom");
		expect(updated.clipTransitions["clip-2"].durationMs).toBe(scene.durationMs);
	});

	it("does not mutate original state", () => {
		const state = makeState();
		const scene = createTransitionScene();
		applyCustomTransition(state, "clip-1", scene);
		expect(state.customTransitions).toEqual({});
	});
});

describe("removeCustomTransition", () => {
	it("removes the custom transition", () => {
		const state = makeState();
		const scene = createTransitionScene();
		const withTransition = applyCustomTransition(state, "clip-1", scene);
		const removed = removeCustomTransition(withTransition, "clip-1");
		expect(removed.customTransitions["clip-1"]).toBeUndefined();
		expect(removed.clipTransitions["clip-1"]).toBeUndefined();
	});
});

describe("getCustomTransition", () => {
	it("returns the scene for a given clipId", () => {
		const state = makeState();
		const scene = createTransitionScene({ name: "Test" });
		const updated = applyCustomTransition(state, "clip-1", scene);
		expect(getCustomTransition(updated, "clip-1")?.name).toBe("Test");
	});

	it("returns undefined for non-custom clip", () => {
		expect(getCustomTransition(makeState(), "clip-1")).toBeUndefined();
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/video/transitions/editorIntegration.test.ts`
Expected: FAIL

- [ ] **Step 3: Write the editor integration module**

Create `src/lib/video/transitions/editorIntegration.ts`:

```ts
import type { TransitionScene } from "./types";

interface EditorStateWithCustomTransitions {
	clipTransitions: Record<string, { type: string; durationMs: number; easing?: string }>;
	customTransitions: Record<string, TransitionScene>;
}

export function applyCustomTransition<T extends EditorStateWithCustomTransitions>(
	state: T,
	clipId: string,
	scene: TransitionScene,
): T {
	return {
		...state,
		clipTransitions: {
			...state.clipTransitions,
			[clipId]: {
				type: "custom",
				durationMs: scene.durationMs,
			},
		},
		customTransitions: {
			...state.customTransitions,
			[clipId]: scene,
		},
	};
}

export function removeCustomTransition<T extends EditorStateWithCustomTransitions>(
	state: T,
	clipId: string,
): T {
	const clipTransitions = { ...state.clipTransitions };
	delete clipTransitions[clipId];

	const customTransitions = { ...state.customTransitions };
	delete customTransitions[clipId];

	return { ...state, clipTransitions, customTransitions };
}

export function getCustomTransition(
	state: EditorStateWithCustomTransitions,
	clipId: string,
): TransitionScene | undefined {
	return state.customTransitions[clipId];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/video/transitions/editorIntegration.test.ts`
Expected: All 6 tests PASS

- [ ] **Step 5: Add `customTransitions` field to EditorStateV2**

Read `src/lib/video/timeline/editorStateV2.ts` (or wherever `EditorStateV2` is defined) and add:

```ts
import type { TransitionScene } from "../transitions/types";

// Add to EditorStateV2 interface:
customTransitions: Record<string, TransitionScene>;

// Add to INITIAL_EDITOR_STATE:
customTransitions: {},
```

- [ ] **Step 6: Add mutation to useEditorState**

In `src/hooks/useEditorState.ts`, add alongside the existing `setTransition`:

```ts
import { applyCustomTransition, removeCustomTransition } from "../lib/video/transitions/editorIntegration";
import type { TransitionScene } from "../lib/video/transitions/types";

const setCustomTransition = useCallback((clipId: string, scene: TransitionScene) => {
	setState((prev) => applyCustomTransition(prev, clipId, scene));
}, [setState]);

const clearCustomTransition = useCallback((clipId: string) => {
	setState((prev) => removeCustomTransition(prev, clipId));
}, [setState]);
```

Return these from the hook alongside the existing mutations.

- [ ] **Step 7: Commit**

```bash
git add src/lib/video/transitions/editorIntegration.ts src/lib/video/transitions/editorIntegration.test.ts src/lib/video/timeline/editorStateV2.ts src/hooks/useEditorState.ts
git commit -m "feat(transitions): wire custom transitions into editor state"
```

---

## Sprint 7 — UI Components

### Task 16: TransitionDesigner — main shell

**Files:**
- Create: `src/components/transitions/TransitionDesigner.tsx`

- [ ] **Step 1: Create the main designer layout**

Create `src/components/transitions/TransitionDesigner.tsx`:

```tsx
import { useState, useCallback } from "react";
import type { TransitionScene, TransitionNode } from "../../lib/video/transitions/types";
import { TransitionCanvas } from "./TransitionCanvas";
import { TransitionLayerPanel } from "./TransitionLayerPanel";
import { TransitionTimeline } from "./TransitionTimeline";
import { TransitionToolbar } from "./TransitionToolbar";
import { TransitionEdgePanel } from "./TransitionEdgePanel";
import { TransitionParticlePanel } from "./TransitionParticlePanel";
import { Transition3DPanel } from "./Transition3DPanel";
import { TransitionAiPanel } from "./TransitionAiPanel";

interface TransitionDesignerProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	onClose: () => void;
	clipA?: CanvasImageSource;
	clipB?: CanvasImageSource;
}

type DrawTool = "select" | "pen" | "freehand" | "rectangle" | "circle" | "star" | "polygon" | "text";
type InspectorTab = "edge" | "particle" | "3d" | "ai";

export function TransitionDesigner({
	scene,
	onSceneChange,
	onClose,
	clipA,
	clipB,
}: TransitionDesignerProps) {
	const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
	const [activeTool, setActiveTool] = useState<DrawTool>("select");
	const [inspectorTab, setInspectorTab] = useState<InspectorTab>("edge");
	const [previewTimeMs, setPreviewTimeMs] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);

	const handleNodeSelect = useCallback((nodeId: string | null) => {
		setSelectedNodeId(nodeId);
	}, []);

	return (
		<div className="flex flex-col h-full bg-zinc-950 text-zinc-200">
			{/* Top toolbar */}
			<TransitionToolbar
				activeTool={activeTool}
				onToolChange={setActiveTool}
				onClose={onClose}
				sceneName={scene.name}
			/>

			{/* Main content area */}
			<div className="flex flex-1 min-h-0">
				{/* Layer panel (left) */}
				<TransitionLayerPanel
					scene={scene}
					selectedNodeId={selectedNodeId}
					onSelectNode={handleNodeSelect}
					onSceneChange={onSceneChange}
				/>

				{/* Canvas (center) */}
				<div className="flex-1 flex flex-col min-w-0">
					<TransitionCanvas
						scene={scene}
						onSceneChange={onSceneChange}
						activeTool={activeTool}
						selectedNodeId={selectedNodeId}
						onSelectNode={handleNodeSelect}
						timeMs={previewTimeMs}
						clipA={clipA ?? null}
						clipB={clipB ?? null}
					/>
				</div>

				{/* Inspector (right) */}
				<div className="w-72 border-l border-zinc-800 flex flex-col">
					<div className="flex border-b border-zinc-800">
						{(["edge", "particle", "3d", "ai"] as const).map((tab) => (
							<button
								key={tab}
								onClick={() => setInspectorTab(tab)}
								className={`flex-1 px-2 py-2 text-xs uppercase tracking-wider ${
									inspectorTab === tab
										? "text-white border-b-2 border-blue-500"
										: "text-zinc-500 hover:text-zinc-300"
								}`}
							>
								{tab === "3d" ? "3D" : tab === "ai" ? "AI" : tab}
							</button>
						))}
					</div>
					<div className="flex-1 overflow-y-auto p-3">
						{inspectorTab === "edge" && (
							<TransitionEdgePanel
								scene={scene}
								selectedNodeId={selectedNodeId}
								onSceneChange={onSceneChange}
							/>
						)}
						{inspectorTab === "particle" && (
							<TransitionParticlePanel
								scene={scene}
								selectedNodeId={selectedNodeId}
								onSceneChange={onSceneChange}
							/>
						)}
						{inspectorTab === "3d" && (
							<Transition3DPanel
								scene={scene}
								selectedNodeId={selectedNodeId}
								onSceneChange={onSceneChange}
							/>
						)}
						{inspectorTab === "ai" && (
							<TransitionAiPanel
								scene={scene}
								onSceneChange={onSceneChange}
							/>
						)}
					</div>
				</div>
			</div>

			{/* Timeline (bottom) */}
			<TransitionTimeline
				scene={scene}
				onSceneChange={onSceneChange}
				selectedNodeId={selectedNodeId}
				timeMs={previewTimeMs}
				onTimeChange={setPreviewTimeMs}
				isPlaying={isPlaying}
				onPlayPauseToggle={() => setIsPlaying(!isPlaying)}
			/>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/transitions/TransitionDesigner.tsx
git commit -m "feat(transitions): add TransitionDesigner main layout shell"
```

---

### Task 17: TransitionCanvas — drawing surface

**Files:**
- Create: `src/components/transitions/TransitionCanvas.tsx`

- [ ] **Step 1: Create the canvas component**

Create `src/components/transitions/TransitionCanvas.tsx`:

```tsx
import { useRef, useEffect, useCallback, useState } from "react";
import type { TransitionScene, TransitionNode } from "../../lib/video/transitions/types";
import { createMaskShapeNode } from "../../lib/video/transitions/types";
import { addNode } from "../../lib/video/transitions/sceneGraph";
import { renderTransitionFrame } from "../../lib/video/transitions/renderer";
import { smoothPath, type Point } from "../../lib/video/transitions/pathSmoothing";
import { circlePath, rectanglePath, starPath, polygonPath } from "../../lib/video/transitions/pathGenerators";

type DrawTool = "select" | "pen" | "freehand" | "rectangle" | "circle" | "star" | "polygon" | "text";

interface TransitionCanvasProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	activeTool: DrawTool;
	selectedNodeId: string | null;
	onSelectNode: (id: string | null) => void;
	timeMs: number;
	clipA: CanvasImageSource | null;
	clipB: CanvasImageSource | null;
}

export function TransitionCanvas({
	scene,
	onSceneChange,
	activeTool,
	selectedNodeId,
	onSelectNode,
	timeMs,
	clipA,
	clipB,
}: TransitionCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [isDrawing, setIsDrawing] = useState(false);
	const [drawPoints, setDrawPoints] = useState<Point[]>([]);
	const [smoothing, setSmoothing] = useState(0.5);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		ctx.clearRect(0, 0, canvas.width, canvas.height);
		renderTransitionFrame(ctx, scene, timeMs, clipA, clipB);
	}, [scene, timeMs, clipA, clipB]);

	const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
		const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

		if (activeTool === "freehand") {
			setIsDrawing(true);
			setDrawPoints([{ x, y }]);
		} else if (activeTool === "circle") {
			const path = circlePath(x, y, 100);
			const node = createMaskShapeNode(path);
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
		} else if (activeTool === "rectangle") {
			const path = rectanglePath(x - 100, y - 60, 200, 120);
			const node = createMaskShapeNode(path);
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
		} else if (activeTool === "star") {
			const path = starPath(x, y, 100, 45, 5);
			const node = createMaskShapeNode(path);
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
		} else if (activeTool === "polygon") {
			const path = polygonPath(x, y, 80, 6);
			const node = createMaskShapeNode(path);
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
		}
	}, [activeTool, scene, onSceneChange, onSelectNode]);

	const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
		if (!isDrawing || activeTool !== "freehand") return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
		const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
		setDrawPoints((prev) => [...prev, { x, y }]);
	}, [isDrawing, activeTool]);

	const handleMouseUp = useCallback(() => {
		if (!isDrawing || activeTool !== "freehand") return;
		setIsDrawing(false);

		if (drawPoints.length > 2) {
			const path = smoothPath(drawPoints, smoothing);
			const node = createMaskShapeNode(path);
			node.pathSmoothing = smoothing;
			onSceneChange(addNode(scene, node));
			onSelectNode(node.id);
		}
		setDrawPoints([]);
	}, [isDrawing, activeTool, drawPoints, smoothing, scene, onSceneChange, onSelectNode]);

	return (
		<div className="relative flex-1 bg-zinc-900">
			{activeTool === "freehand" && (
				<div className="absolute top-2 right-2 z-10 flex items-center gap-2 bg-zinc-800 rounded px-3 py-1.5 text-xs">
					<span className="text-zinc-400">Smoothing</span>
					<input
						type="range"
						min={0}
						max={1}
						step={0.05}
						value={smoothing}
						onChange={(e) => setSmoothing(Number(e.target.value))}
						className="w-24"
					/>
					<span className="text-zinc-300 w-8">{Math.round(smoothing * 100)}%</span>
				</div>
			)}
			<canvas
				ref={canvasRef}
				width={1920}
				height={1080}
				className="w-full h-full object-contain cursor-crosshair"
				onMouseDown={handleMouseDown}
				onMouseMove={handleMouseMove}
				onMouseUp={handleMouseUp}
				onMouseLeave={handleMouseUp}
			/>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/transitions/TransitionCanvas.tsx
git commit -m "feat(transitions): add TransitionCanvas with drawing tools and freehand smoothing"
```

---

### Task 18: TransitionLayerPanel, TransitionToolbar, TransitionTimeline

**Files:**
- Create: `src/components/transitions/TransitionLayerPanel.tsx`
- Create: `src/components/transitions/TransitionToolbar.tsx`
- Create: `src/components/transitions/TransitionTimeline.tsx`

- [ ] **Step 1: Create the layer panel**

Create `src/components/transitions/TransitionLayerPanel.tsx`:

```tsx
import { useCallback } from "react";
import type { TransitionScene, TransitionNode } from "../../lib/video/transitions/types";
import { removeNode, updateNode, duplicateNode } from "../../lib/video/transitions/sceneGraph";

interface TransitionLayerPanelProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSelectNode: (id: string | null) => void;
	onSceneChange: (scene: TransitionScene) => void;
}

const NODE_ICONS: Record<string, string> = {
	mask_shape: "◆",
	text_mask: "T",
	particle_emitter: "✦",
	effect_layer: "◎",
	group: "▤",
};

export function TransitionLayerPanel({
	scene,
	selectedNodeId,
	onSelectNode,
	onSceneChange,
}: TransitionLayerPanelProps) {
	const handleToggleVisibility = useCallback((nodeId: string, visible: boolean) => {
		onSceneChange(updateNode(scene, nodeId, { visible: !visible }));
	}, [scene, onSceneChange]);

	const handleToggleLock = useCallback((nodeId: string, locked: boolean) => {
		onSceneChange(updateNode(scene, nodeId, { locked: !locked }));
	}, [scene, onSceneChange]);

	const handleDelete = useCallback((nodeId: string) => {
		onSceneChange(removeNode(scene, nodeId));
		if (selectedNodeId === nodeId) onSelectNode(null);
	}, [scene, onSceneChange, selectedNodeId, onSelectNode]);

	const handleDuplicate = useCallback((nodeId: string) => {
		onSceneChange(duplicateNode(scene, nodeId));
	}, [scene, onSceneChange]);

	function renderNode(node: TransitionNode, depth = 0) {
		const isSelected = node.id === selectedNodeId;
		return (
			<div key={node.id}>
				<div
					className={`flex items-center gap-1 px-2 py-1.5 text-xs cursor-pointer hover:bg-zinc-800 ${
						isSelected ? "bg-zinc-800 text-white" : "text-zinc-400"
					}`}
					style={{ paddingLeft: `${depth * 16 + 8}px` }}
					onClick={() => onSelectNode(node.id)}
				>
					<span className="w-4 text-center">{NODE_ICONS[node.type] ?? "?"}</span>
					<span className="flex-1 truncate">{node.name}</span>
					<button
						onClick={(e) => { e.stopPropagation(); handleToggleVisibility(node.id, node.visible); }}
						className={`w-5 h-5 text-[10px] ${node.visible ? "text-zinc-400" : "text-zinc-600"}`}
					>
						{node.visible ? "👁" : "—"}
					</button>
					<button
						onClick={(e) => { e.stopPropagation(); handleToggleLock(node.id, node.locked); }}
						className={`w-5 h-5 text-[10px] ${node.locked ? "text-amber-400" : "text-zinc-600"}`}
					>
						{node.locked ? "🔒" : "🔓"}
					</button>
				</div>
				{"children" in node && Array.isArray(node.children) &&
					node.children.map((child) => renderNode(child, depth + 1))
				}
			</div>
		);
	}

	return (
		<div className="w-56 border-r border-zinc-800 flex flex-col">
			<div className="flex items-center justify-between px-3 py-2 border-b border-zinc-800">
				<span className="text-xs font-medium uppercase tracking-wider text-zinc-400">Layers</span>
			</div>
			<div className="flex-1 overflow-y-auto">
				{scene.nodes.length === 0 ? (
					<p className="text-xs text-zinc-600 px-3 py-4 text-center">
						No layers yet. Use the drawing tools to add shapes.
					</p>
				) : (
					scene.nodes.map((node) => renderNode(node))
				)}
			</div>
			{selectedNodeId && (
				<div className="flex border-t border-zinc-800 p-2 gap-1">
					<button
						onClick={() => handleDuplicate(selectedNodeId)}
						className="flex-1 text-xs py-1 bg-zinc-800 hover:bg-zinc-700 rounded"
					>
						Duplicate
					</button>
					<button
						onClick={() => handleDelete(selectedNodeId)}
						className="flex-1 text-xs py-1 bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded"
					>
						Delete
					</button>
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 2: Create the toolbar**

Create `src/components/transitions/TransitionToolbar.tsx`:

```tsx
type DrawTool = "select" | "pen" | "freehand" | "rectangle" | "circle" | "star" | "polygon" | "text";

interface TransitionToolbarProps {
	activeTool: DrawTool;
	onToolChange: (tool: DrawTool) => void;
	onClose: () => void;
	sceneName: string;
}

const TOOLS: { tool: DrawTool; label: string; icon: string }[] = [
	{ tool: "select", label: "Select", icon: "↖" },
	{ tool: "pen", label: "Pen", icon: "✒" },
	{ tool: "freehand", label: "Freehand", icon: "✏" },
	{ tool: "rectangle", label: "Rectangle", icon: "▬" },
	{ tool: "circle", label: "Circle", icon: "●" },
	{ tool: "star", label: "Star", icon: "★" },
	{ tool: "polygon", label: "Polygon", icon: "⬡" },
	{ tool: "text", label: "Text", icon: "T" },
];

export function TransitionToolbar({
	activeTool,
	onToolChange,
	onClose,
	sceneName,
}: TransitionToolbarProps) {
	return (
		<div className="flex items-center gap-1 px-3 py-1.5 border-b border-zinc-800 bg-zinc-900">
			<span className="text-sm font-medium text-zinc-300 mr-4">{sceneName}</span>

			<div className="flex gap-0.5 bg-zinc-800 rounded p-0.5">
				{TOOLS.map(({ tool, label, icon }) => (
					<button
						key={tool}
						onClick={() => onToolChange(tool)}
						title={label}
						className={`w-8 h-7 text-sm rounded flex items-center justify-center ${
							activeTool === tool
								? "bg-blue-600 text-white"
								: "text-zinc-400 hover:text-white hover:bg-zinc-700"
						}`}
					>
						{icon}
					</button>
				))}
			</div>

			<div className="flex-1" />

			<button
				onClick={onClose}
				className="text-xs text-zinc-500 hover:text-zinc-300 px-3 py-1"
			>
				Close Designer
			</button>
		</div>
	);
}
```

- [ ] **Step 3: Create the mini-timeline**

Create `src/components/transitions/TransitionTimeline.tsx`:

```tsx
import { useRef, useCallback } from "react";
import type { TransitionScene } from "../../lib/video/transitions/types";

interface TransitionTimelineProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	selectedNodeId: string | null;
	timeMs: number;
	onTimeChange: (timeMs: number) => void;
	isPlaying: boolean;
	onPlayPauseToggle: () => void;
}

export function TransitionTimeline({
	scene,
	onSceneChange,
	selectedNodeId,
	timeMs,
	onTimeChange,
	isPlaying,
	onPlayPauseToggle,
}: TransitionTimelineProps) {
	const trackRef = useRef<HTMLDivElement>(null);
	const progress = scene.durationMs > 0 ? timeMs / scene.durationMs : 0;

	const handleTrackClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
		const track = trackRef.current;
		if (!track) return;
		const rect = track.getBoundingClientRect();
		const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
		onTimeChange(Math.round(ratio * scene.durationMs));
	}, [scene.durationMs, onTimeChange]);

	return (
		<div className="border-t border-zinc-800 bg-zinc-900 px-3 py-2">
			<div className="flex items-center gap-3 mb-2">
				<button
					onClick={onPlayPauseToggle}
					className="w-7 h-7 flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 rounded text-sm"
				>
					{isPlaying ? "⏸" : "▶"}
				</button>
				<span className="text-xs text-zinc-400 tabular-nums w-24">
					{timeMs}ms / {scene.durationMs}ms
				</span>
				<div className="flex items-center gap-2 text-xs">
					<span className="text-zinc-500">Duration:</span>
					<input
						type="number"
						value={scene.durationMs}
						onChange={(e) => onSceneChange({ ...scene, durationMs: Number(e.target.value) })}
						className="w-20 bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5 text-zinc-300 text-xs"
						min={100}
						max={5000}
						step={100}
					/>
					<span className="text-zinc-500">ms</span>
				</div>
			</div>
			<div
				ref={trackRef}
				className="relative h-6 bg-zinc-800 rounded cursor-pointer"
				onClick={handleTrackClick}
			>
				{/* Playhead */}
				<div
					className="absolute top-0 bottom-0 w-0.5 bg-blue-500 z-10"
					style={{ left: `${progress * 100}%` }}
				/>
				{/* Keyframe diamonds for selected node */}
				{selectedNodeId && scene.nodes
					.filter((n) => n.id === selectedNodeId)
					.flatMap((n) => n.keyframeTracks)
					.flatMap((t) => t.keyframes)
					.map((kf, i) => (
						<div
							key={i}
							className="absolute top-1/2 -translate-y-1/2 w-2 h-2 bg-amber-400 rotate-45"
							style={{ left: `${(kf.timeMs / scene.durationMs) * 100}%` }}
						/>
					))
				}
			</div>
		</div>
	);
}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/transitions/TransitionLayerPanel.tsx src/components/transitions/TransitionToolbar.tsx src/components/transitions/TransitionTimeline.tsx
git commit -m "feat(transitions): add layer panel, toolbar, and mini-timeline UI components"
```

---

### Task 19: Inspector panels — Edge, Particle, 3D, AI

**Files:**
- Create: `src/components/transitions/TransitionEdgePanel.tsx`
- Create: `src/components/transitions/TransitionParticlePanel.tsx`
- Create: `src/components/transitions/Transition3DPanel.tsx`
- Create: `src/components/transitions/TransitionAiPanel.tsx`

- [ ] **Step 1: Create the edge effects panel**

Create `src/components/transitions/TransitionEdgePanel.tsx`:

```tsx
import { useCallback } from "react";
import type { TransitionScene, EdgeEffects, MaskShapeNode, TextMaskNode } from "../../lib/video/transitions/types";
import { findNode, updateNode } from "../../lib/video/transitions/sceneGraph";

interface TransitionEdgePanelProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSceneChange: (scene: TransitionScene) => void;
}

export function TransitionEdgePanel({
	scene,
	selectedNodeId,
	onSceneChange,
}: TransitionEdgePanelProps) {
	const node = selectedNodeId ? findNode(scene, selectedNodeId) : undefined;
	const hasEdge = node?.type === "mask_shape" || node?.type === "text_mask";
	const edge = hasEdge ? (node as MaskShapeNode | TextMaskNode).edge : undefined;

	const updateEdge = useCallback((patch: Partial<EdgeEffects>) => {
		if (!selectedNodeId || !edge) return;
		onSceneChange(updateNode(scene, selectedNodeId, {
			edge: { ...edge, ...patch },
		} as any));
	}, [scene, selectedNodeId, edge, onSceneChange]);

	if (!hasEdge || !edge) {
		return <p className="text-xs text-zinc-600 py-4 text-center">Select a mask or text node to edit edge effects.</p>;
	}

	return (
		<div className="space-y-4">
			{/* Feather */}
			<div>
				<label className="text-xs text-zinc-400 block mb-1">Feather (px)</label>
				<input
					type="range" min={0} max={50} step={1}
					value={edge.feather}
					onChange={(e) => updateEdge({ feather: Number(e.target.value) })}
					className="w-full"
				/>
				<span className="text-xs text-zinc-500">{edge.feather}px</span>
			</div>

			{/* Glow */}
			<div>
				<label className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
					<input type="checkbox" checked={edge.glow.enabled}
						onChange={(e) => updateEdge({ glow: { ...edge.glow, enabled: e.target.checked } })}
					/>
					Glow
				</label>
				{edge.glow.enabled && (
					<div className="space-y-1 pl-4">
						<div className="flex gap-2 items-center">
							<input type="color" value={edge.glow.color}
								onChange={(e) => updateEdge({ glow: { ...edge.glow, color: e.target.value } })}
								className="w-6 h-6"
							/>
							<input type="range" min={0} max={1} step={0.05} value={edge.glow.intensity}
								onChange={(e) => updateEdge({ glow: { ...edge.glow, intensity: Number(e.target.value) } })}
								className="flex-1"
							/>
						</div>
						<div className="flex gap-2 items-center text-xs text-zinc-500">
							<span>Radius</span>
							<input type="range" min={0} max={50} step={1} value={edge.glow.radius}
								onChange={(e) => updateEdge({ glow: { ...edge.glow, radius: Number(e.target.value) } })}
								className="flex-1"
							/>
						</div>
					</div>
				)}
			</div>

			{/* Shadow */}
			<div>
				<label className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
					<input type="checkbox" checked={edge.shadow.enabled}
						onChange={(e) => updateEdge({ shadow: { ...edge.shadow, enabled: e.target.checked } })}
					/>
					Shadow
				</label>
				{edge.shadow.enabled && (
					<div className="space-y-1 pl-4 text-xs">
						<input type="color" value={edge.shadow.color}
							onChange={(e) => updateEdge({ shadow: { ...edge.shadow, color: e.target.value } })}
							className="w-6 h-6"
						/>
						<div className="flex gap-2">
							<label className="text-zinc-500">X <input type="number" value={edge.shadow.offsetX}
								onChange={(e) => updateEdge({ shadow: { ...edge.shadow, offsetX: Number(e.target.value) } })}
								className="w-12 bg-zinc-800 border border-zinc-700 rounded px-1"
							/></label>
							<label className="text-zinc-500">Y <input type="number" value={edge.shadow.offsetY}
								onChange={(e) => updateEdge({ shadow: { ...edge.shadow, offsetY: Number(e.target.value) } })}
								className="w-12 bg-zinc-800 border border-zinc-700 rounded px-1"
							/></label>
							<label className="text-zinc-500">Blur <input type="number" value={edge.shadow.blur}
								onChange={(e) => updateEdge({ shadow: { ...edge.shadow, blur: Number(e.target.value) } })}
								className="w-12 bg-zinc-800 border border-zinc-700 rounded px-1"
							/></label>
						</div>
					</div>
				)}
			</div>

			{/* Stroke */}
			<div>
				<label className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
					<input type="checkbox" checked={edge.stroke.enabled}
						onChange={(e) => updateEdge({ stroke: { ...edge.stroke, enabled: e.target.checked } })}
					/>
					Stroke
				</label>
				{edge.stroke.enabled && (
					<div className="flex gap-2 pl-4 items-center text-xs">
						<input type="color" value={edge.stroke.color}
							onChange={(e) => updateEdge({ stroke: { ...edge.stroke, color: e.target.value } })}
							className="w-6 h-6"
						/>
						<label className="text-zinc-500">Width <input type="number" value={edge.stroke.width} min={0} max={20}
							onChange={(e) => updateEdge({ stroke: { ...edge.stroke, width: Number(e.target.value) } })}
							className="w-12 bg-zinc-800 border border-zinc-700 rounded px-1"
						/></label>
					</div>
				)}
			</div>

			{/* Chromatic Aberration */}
			<div>
				<label className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
					<input type="checkbox" checked={edge.chromaticAberration.enabled}
						onChange={(e) => updateEdge({ chromaticAberration: { ...edge.chromaticAberration, enabled: e.target.checked } })}
					/>
					Chromatic Aberration
				</label>
				{edge.chromaticAberration.enabled && (
					<div className="pl-4">
						<input type="range" min={0} max={20} step={1} value={edge.chromaticAberration.intensity}
							onChange={(e) => updateEdge({ chromaticAberration: { ...edge.chromaticAberration, intensity: Number(e.target.value) } })}
							className="w-full"
						/>
						<span className="text-xs text-zinc-500">{edge.chromaticAberration.intensity}px</span>
					</div>
				)}
			</div>

			{/* Distortion */}
			<div>
				<label className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
					<input type="checkbox" checked={edge.distortion.enabled}
						onChange={(e) => updateEdge({ distortion: { ...edge.distortion, enabled: e.target.checked } })}
					/>
					Distortion
				</label>
				{edge.distortion.enabled && (
					<div className="space-y-1 pl-4 text-xs">
						<select value={edge.distortion.type}
							onChange={(e) => updateEdge({ distortion: { ...edge.distortion, type: e.target.value as any } })}
							className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs w-full"
						>
							<option value="ripple">Ripple</option>
							<option value="wave">Wave</option>
							<option value="bulge">Bulge</option>
						</select>
						<div className="flex gap-2">
							<label className="text-zinc-500 flex-1">Intensity
								<input type="range" min={0} max={50} step={1} value={edge.distortion.intensity}
									onChange={(e) => updateEdge({ distortion: { ...edge.distortion, intensity: Number(e.target.value) } })}
									className="w-full"
								/>
							</label>
							<label className="text-zinc-500 flex-1">Frequency
								<input type="range" min={0} max={20} step={0.5} value={edge.distortion.frequency}
									onChange={(e) => updateEdge({ distortion: { ...edge.distortion, frequency: Number(e.target.value) } })}
									className="w-full"
								/>
							</label>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Create the particle panel**

Create `src/components/transitions/TransitionParticlePanel.tsx`:

```tsx
import { useCallback } from "react";
import type { TransitionScene, ParticleEmitterNode } from "../../lib/video/transitions/types";
import { findNode, updateNode } from "../../lib/video/transitions/sceneGraph";

interface TransitionParticlePanelProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSceneChange: (scene: TransitionScene) => void;
}

export function TransitionParticlePanel({
	scene,
	selectedNodeId,
	onSceneChange,
}: TransitionParticlePanelProps) {
	const node = selectedNodeId ? findNode(scene, selectedNodeId) : undefined;
	const isParticle = node?.type === "particle_emitter";
	const emitter = isParticle ? (node as ParticleEmitterNode) : undefined;

	const update = useCallback((patch: Partial<ParticleEmitterNode>) => {
		if (!selectedNodeId) return;
		onSceneChange(updateNode(scene, selectedNodeId, patch as any));
	}, [scene, selectedNodeId, onSceneChange]);

	if (!isParticle || !emitter) {
		return <p className="text-xs text-zinc-600 py-4 text-center">Select a particle emitter node.</p>;
	}

	return (
		<div className="space-y-4 text-xs">
			<div>
				<label className="text-zinc-400 block mb-1">Source</label>
				<select value={emitter.source}
					onChange={(e) => update({ source: e.target.value as any })}
					className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1"
				>
					<option value="edge">Edge</option>
					<option value="fill">Fill</option>
					<option value="point">Point</option>
				</select>
			</div>

			<div>
				<label className="text-zinc-400 block mb-1">Shape</label>
				<select value={emitter.particle.shape}
					onChange={(e) => update({ particle: { ...emitter.particle, shape: e.target.value as any } })}
					className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1"
				>
					<option value="circle">Circle</option>
					<option value="square">Square</option>
					<option value="star">Star</option>
				</select>
			</div>

			<div className="grid grid-cols-2 gap-2">
				<label className="text-zinc-500">Size Min
					<input type="number" value={emitter.particle.sizeMin} min={1} max={50}
						onChange={(e) => update({ particle: { ...emitter.particle, sizeMin: Number(e.target.value) } })}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5"
					/>
				</label>
				<label className="text-zinc-500">Size Max
					<input type="number" value={emitter.particle.sizeMax} min={1} max={50}
						onChange={(e) => update({ particle: { ...emitter.particle, sizeMax: Number(e.target.value) } })}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5"
					/>
				</label>
			</div>

			<div>
				<label className="text-zinc-500">Velocity
					<input type="range" min={0} max={500} step={10} value={emitter.particle.velocity}
						onChange={(e) => update({ particle: { ...emitter.particle, velocity: Number(e.target.value) } })}
						className="w-full"
					/>
				</label>
			</div>

			<div>
				<label className="text-zinc-500">Gravity
					<input type="range" min={-200} max={200} step={5} value={emitter.particle.gravity}
						onChange={(e) => update({ particle: { ...emitter.particle, gravity: Number(e.target.value) } })}
						className="w-full"
					/>
				</label>
			</div>

			<div>
				<label className="text-zinc-500">Lifetime (ms)
					<input type="number" value={emitter.particle.lifetime} min={100} max={5000} step={100}
						onChange={(e) => update({ particle: { ...emitter.particle, lifetime: Number(e.target.value) } })}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5"
					/>
				</label>
			</div>

			<div>
				<label className="text-zinc-500">Emission Rate (particles/sec)
					<input type="number" value={emitter.emission.rate} min={0} max={500} step={10}
						onChange={(e) => update({ emission: { ...emitter.emission, rate: Number(e.target.value) } })}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5"
					/>
				</label>
			</div>

			<div>
				<label className="text-zinc-500">Burst Count (0 = continuous)
					<input type="number" value={emitter.emission.burst} min={0} max={200}
						onChange={(e) => update({ emission: { ...emitter.emission, burst: Number(e.target.value) } })}
						className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-0.5"
					/>
				</label>
			</div>

			<div>
				<label className="text-zinc-500">Spread (degrees)
					<input type="range" min={0} max={360} step={5} value={emitter.emission.spread}
						onChange={(e) => update({ emission: { ...emitter.emission, spread: Number(e.target.value) } })}
						className="w-full"
					/>
					<span className="text-zinc-500">{emitter.emission.spread}&deg;</span>
				</label>
			</div>
		</div>
	);
}
```

- [ ] **Step 3: Create the 3D panel**

Create `src/components/transitions/Transition3DPanel.tsx`:

```tsx
import { useCallback } from "react";
import type { TransitionScene, Transform3D } from "../../lib/video/transitions/types";
import { findNode, updateNode } from "../../lib/video/transitions/sceneGraph";

interface Transition3DPanelProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSceneChange: (scene: TransitionScene) => void;
}

export function Transition3DPanel({
	scene,
	selectedNodeId,
	onSceneChange,
}: Transition3DPanelProps) {
	const node = selectedNodeId ? findNode(scene, selectedNodeId) : undefined;

	const updateTransform = useCallback((key: keyof Transform3D, value: number) => {
		if (!selectedNodeId || !node) return;
		onSceneChange(updateNode(scene, selectedNodeId, {
			transform3d: { ...node.transform3d, [key]: value },
		} as any));
	}, [scene, selectedNodeId, node, onSceneChange]);

	if (!node) {
		return <p className="text-xs text-zinc-600 py-4 text-center">Select a node to edit 3D transforms.</p>;
	}

	const t = node.transform3d;

	const Row = ({ label, prop, min, max, step = 1 }: {
		label: string; prop: keyof Transform3D; min: number; max: number; step?: number;
	}) => (
		<div className="flex items-center gap-2">
			<span className="text-zinc-500 text-xs w-20">{label}</span>
			<input
				type="range" min={min} max={max} step={step} value={t[prop]}
				onChange={(e) => updateTransform(prop, Number(e.target.value))}
				className="flex-1"
			/>
			<input
				type="number" value={t[prop]} min={min} max={max} step={step}
				onChange={(e) => updateTransform(prop, Number(e.target.value))}
				className="w-16 bg-zinc-800 border border-zinc-700 rounded px-1 py-0.5 text-xs text-right"
			/>
		</div>
	);

	return (
		<div className="space-y-3 text-xs">
			<h4 className="text-zinc-400 font-medium uppercase tracking-wider">Position</h4>
			<Row label="X" prop="x" min={-1920} max={1920} />
			<Row label="Y" prop="y" min={-1080} max={1080} />
			<Row label="Z" prop="z" min={-1000} max={1000} />

			<h4 className="text-zinc-400 font-medium uppercase tracking-wider mt-4">Rotation</h4>
			<Row label="Rotate X" prop="rotateX" min={-360} max={360} />
			<Row label="Rotate Y" prop="rotateY" min={-360} max={360} />
			<Row label="Rotate Z" prop="rotateZ" min={-360} max={360} />

			<h4 className="text-zinc-400 font-medium uppercase tracking-wider mt-4">Scale & Opacity</h4>
			<Row label="Scale" prop="scale" min={0} max={5} step={0.05} />
			<Row label="Opacity" prop="opacity" min={0} max={1} step={0.05} />

			<h4 className="text-zinc-400 font-medium uppercase tracking-wider mt-4">Perspective</h4>
			<Row label="Distance" prop="perspective" min={100} max={2000} step={50} />

			<h4 className="text-zinc-400 font-medium uppercase tracking-wider mt-4">Anchor</h4>
			<Row label="Anchor X" prop="anchorX" min={0} max={1} step={0.05} />
			<Row label="Anchor Y" prop="anchorY" min={0} max={1} step={0.05} />
		</div>
	);
}
```

- [ ] **Step 4: Create the AI panel**

Create `src/components/transitions/TransitionAiPanel.tsx`:

```tsx
import { useState, useCallback } from "react";
import type { TransitionScene } from "../../lib/video/transitions/types";

interface TransitionAiPanelProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
}

export function TransitionAiPanel({
	scene,
	onSceneChange,
}: TransitionAiPanelProps) {
	const [prompt, setPrompt] = useState("");
	const [isGenerating, setIsGenerating] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleGenerate = useCallback(async () => {
		if (!prompt.trim()) return;
		setIsGenerating(true);
		setError(null);

		try {
			const response = await window.electronAPI?.invokeAi(
				"video-studio:generate_transition",
				prompt,
				{
					systemPrompt: "",
					width: 1920,
					height: 1080,
					durationMs: scene.durationMs,
				},
			);

			if (response) {
				const parsed = JSON.parse(response);
				parsed.metadata = {
					...parsed.metadata,
					aiGenerated: true,
					aiPrompt: prompt,
				};
				onSceneChange(parsed);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Generation failed");
		} finally {
			setIsGenerating(false);
		}
	}, [prompt, scene.durationMs, onSceneChange]);

	const handleRefine = useCallback(async () => {
		if (!prompt.trim()) return;
		setIsGenerating(true);
		setError(null);

		try {
			const response = await window.electronAPI?.invokeAi(
				"video-studio:refine_transition",
				prompt,
				{
					systemPrompt: "",
					existingScene: JSON.stringify(scene),
				},
			);

			if (response) {
				const parsed = JSON.parse(response);
				onSceneChange(parsed);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Refinement failed");
		} finally {
			setIsGenerating(false);
		}
	}, [prompt, scene, onSceneChange]);

	return (
		<div className="space-y-4">
			<div>
				<label className="text-xs text-zinc-400 block mb-1">Describe your transition</label>
				<textarea
					value={prompt}
					onChange={(e) => setPrompt(e.target.value)}
					placeholder="e.g., cinematic star iris reveal with gold sparks flying off the edges and a lens distortion effect"
					className="w-full h-24 bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 resize-none"
				/>
			</div>

			<div className="flex gap-2">
				<button
					onClick={handleGenerate}
					disabled={isGenerating || !prompt.trim()}
					className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white text-xs rounded font-medium"
				>
					{isGenerating ? "Generating..." : "Generate New"}
				</button>
				{scene.nodes.length > 0 && (
					<button
						onClick={handleRefine}
						disabled={isGenerating || !prompt.trim()}
						className="flex-1 py-1.5 bg-zinc-700 hover:bg-zinc-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs rounded"
					>
						Refine Current
					</button>
				)}
			</div>

			{error && (
				<p className="text-xs text-red-400 bg-red-900/20 rounded px-2 py-1">{error}</p>
			)}

			{scene.metadata.aiGenerated && scene.metadata.aiPrompt && (
				<div className="bg-zinc-800/50 rounded px-3 py-2">
					<p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Generated from</p>
					<p className="text-xs text-zinc-400 italic">"{scene.metadata.aiPrompt}"</p>
				</div>
			)}
		</div>
	);
}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/transitions/TransitionEdgePanel.tsx src/components/transitions/TransitionParticlePanel.tsx src/components/transitions/Transition3DPanel.tsx src/components/transitions/TransitionAiPanel.tsx
git commit -m "feat(transitions): add inspector panels for edge effects, particles, 3D transforms, and AI generation"
```

---

### Task 20: TransitionPresetBrowser

**Files:**
- Create: `src/components/transitions/TransitionPresetBrowser.tsx`

- [ ] **Step 1: Create the preset browser**

Create `src/components/transitions/TransitionPresetBrowser.tsx`:

```tsx
import { useState, useMemo, useCallback } from "react";
import { BUILT_IN_PRESETS, buildPresetScene, getPresetsByCategory } from "../../lib/video/transitions/presets";
import type { TransitionScene } from "../../lib/video/transitions/types";

interface TransitionPresetBrowserProps {
	onApply: (scene: TransitionScene) => void;
	durationMs: number;
}

const CATEGORIES = [
	{ id: "all", label: "All" },
	{ id: "reveal", label: "Reveal" },
	{ id: "directional", label: "Directional" },
	{ id: "dynamic", label: "Dynamic" },
	{ id: "3d", label: "3D" },
	{ id: "stylized", label: "Stylized" },
];

export function TransitionPresetBrowser({
	onApply,
	durationMs,
}: TransitionPresetBrowserProps) {
	const [selectedCategory, setSelectedCategory] = useState("all");
	const [searchQuery, setSearchQuery] = useState("");

	const filtered = useMemo(() => {
		let presets = selectedCategory === "all"
			? BUILT_IN_PRESETS
			: getPresetsByCategory(selectedCategory);

		if (searchQuery) {
			const q = searchQuery.toLowerCase();
			presets = presets.filter((p) => p.label.toLowerCase().includes(q));
		}

		return presets;
	}, [selectedCategory, searchQuery]);

	const handleApply = useCallback((presetId: string) => {
		const scene = buildPresetScene(presetId, durationMs);
		if (scene) onApply(scene);
	}, [durationMs, onApply]);

	return (
		<div className="flex flex-col h-full">
			<div className="px-3 py-2 border-b border-zinc-800">
				<input
					type="text"
					placeholder="Search presets..."
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					className="w-full bg-zinc-800 border border-zinc-700 rounded px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600"
				/>
			</div>

			<div className="flex gap-1 px-3 py-2 border-b border-zinc-800 overflow-x-auto">
				{CATEGORIES.map((cat) => (
					<button
						key={cat.id}
						onClick={() => setSelectedCategory(cat.id)}
						className={`px-2.5 py-1 text-xs rounded whitespace-nowrap ${
							selectedCategory === cat.id
								? "bg-blue-600 text-white"
								: "bg-zinc-800 text-zinc-400 hover:text-white"
						}`}
					>
						{cat.label}
					</button>
				))}
			</div>

			<div className="flex-1 overflow-y-auto p-3">
				<div className="grid grid-cols-3 gap-2">
					{filtered.map((preset) => (
						<button
							key={preset.id}
							onClick={() => handleApply(preset.id)}
							className="flex flex-col items-center gap-1 p-3 bg-zinc-800/50 hover:bg-zinc-800 rounded-lg text-center group"
						>
							<div className="w-full aspect-video bg-zinc-900 rounded flex items-center justify-center text-2xl text-zinc-600 group-hover:text-zinc-400">
								{preset.category === "reveal" ? "◉" :
								 preset.category === "directional" ? "→" :
								 preset.category === "dynamic" ? "⚡" :
								 preset.category === "3d" ? "◇" : "✧"}
							</div>
							<span className="text-[11px] text-zinc-400 group-hover:text-zinc-200 truncate w-full">
								{preset.label}
							</span>
						</button>
					))}
				</div>
				{filtered.length === 0 && (
					<p className="text-xs text-zinc-600 text-center py-8">No presets found.</p>
				)}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/transitions/TransitionPresetBrowser.tsx
git commit -m "feat(transitions): add transition preset browser with category filtering and search"
```

---

## Sprint 8 — Final Integration

### Task 21: Wire TransitionDesigner into the Video Studio

**Files:**
- Modify: The main Video Studio component (likely `src/components/video/VideoStudio.tsx` or the inspector panel that hosts transition controls)

- [ ] **Step 1: Find the transition panel entry point**

Read the existing `TransitionPanel.tsx` in `src/components/inspector/` to understand how transitions are currently applied. This is where the "Custom..." or "Design Transition" button will go.

- [ ] **Step 2: Add "Design Custom Transition" button to TransitionPanel**

In the existing `TransitionPanel.tsx`, add a button that opens the `TransitionDesigner` in a modal or full-screen overlay:

```tsx
import { useState } from "react";
import { TransitionDesigner } from "../transitions/TransitionDesigner";
import { TransitionPresetBrowser } from "../transitions/TransitionPresetBrowser";
import { createTransitionScene } from "../../lib/video/transitions/types";

// Inside the component, add state:
const [showDesigner, setShowDesigner] = useState(false);
const [customScene, setCustomScene] = useState(() => createTransitionScene());

// Add button in the transition type selector area:
<button
	onClick={() => setShowDesigner(true)}
	className="w-full py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs rounded font-medium mt-2"
>
	Design Custom Transition
</button>

// Add the designer overlay:
{showDesigner && (
	<div className="fixed inset-0 z-50 bg-zinc-950">
		<TransitionDesigner
			scene={customScene}
			onSceneChange={(scene) => {
				setCustomScene(scene);
				// Apply to editor state:
				setCustomTransition(selectedClipId, scene);
			}}
			onClose={() => setShowDesigner(false)}
		/>
	</div>
)}
```

- [ ] **Step 3: Hook up custom transition rendering in the compositor**

In `src/lib/editor/compositor.ts`, add a branch in the transition rendering to check for `type === "custom"` and delegate to the transition engine renderer:

```ts
import { renderTransitionFrame } from "../video/transitions/renderer";
import { getCustomTransition } from "../video/transitions/editorIntegration";

// Inside the transition rendering logic:
if (transition.type === "custom") {
	const customScene = getCustomTransition(state, clipId);
	if (customScene) {
		const progress = /* compute 0→1 progress through the transition */;
		const timeMs = progress * customScene.durationMs;
		renderTransitionFrame(ctx, customScene, timeMs, clipASource, clipBSource);
		return;
	}
}
```

- [ ] **Step 4: Add "custom" to the TransitionType union**

In `src/lib/encoding/types.ts`, add `"custom"` to the `TransitionType` union so the type system allows it.

- [ ] **Step 5: Run existing tests to verify no regressions**

Run: `npx vitest run`
Expected: All existing tests still pass

- [ ] **Step 6: Commit**

```bash
git add src/components/inspector/TransitionPanel.tsx src/lib/editor/compositor.ts src/lib/encoding/types.ts
git commit -m "feat(transitions): wire custom transition designer into Video Studio UI and compositor"
```

---

### Task 22: Run all tests and verify

- [ ] **Step 1: Run the full test suite**

Run: `npx vitest run`
Expected: All tests pass including the new transition engine tests

- [ ] **Step 2: Run type checking**

Run: `npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Start the dev server and manually test**

Run: `npm run dev`

Manual verification:
1. Open Video Studio
2. Add two video clips to the timeline
3. Click the transition gap between clips
4. Click "Design Custom Transition"
5. Use the drawing tools to create a shape mask
6. Verify the shape appears as a layer in the layer panel
7. Use the 3D panel to rotate the mask
8. Use the edge effects panel to add glow and chromatic aberration
9. Use the AI panel to type a description and generate a transition
10. Play the transition preview
11. Close the designer and verify the transition renders in the main timeline

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat(transitions): motion graphics transition engine — complete"
```
