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
