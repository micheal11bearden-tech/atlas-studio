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
