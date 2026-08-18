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
