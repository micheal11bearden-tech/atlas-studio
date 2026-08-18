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

export function nextNodeName(scene: TransitionScene, prefix: string): string {
	const all = flattenNodes(scene);
	const pattern = new RegExp(`^${prefix} (\\d+)$`);
	let max = 0;
	for (const node of all) {
		const match = node.name.match(pattern);
		if (match) max = Math.max(max, Number(match[1]));
	}
	return `${prefix} ${max + 1}`;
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
