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
