import { useCallback } from "react";
import { nanoid } from "nanoid";
import type { TransitionScene, Behavior, BehaviorType, TransitionNode } from "../../lib/video/transitions/types";
import { findNode, updateNode } from "../../lib/video/transitions/sceneGraph";

interface TransitionBehaviorPanelProps {
	scene: TransitionScene;
	selectedNodeId: string | null;
	onSceneChange: (scene: TransitionScene) => void;
}

const BEHAVIOR_PRESETS: { type: BehaviorType; label: string; description: string }[] = [
	{ type: "spin", label: "Spin", description: "Continuous rotation around an axis" },
	{ type: "throw", label: "Throw", description: "Move with velocity and deceleration" },
	{ type: "oscillate", label: "Oscillate", description: "Sine wave on any property" },
	{ type: "drift", label: "Drift", description: "Smooth directional movement" },
	{ type: "pulse", label: "Pulse", description: "Rhythmic scale breathing" },
	{ type: "orbit", label: "Orbit", description: "Circular/elliptical motion path" },
	{ type: "wiggle", label: "Wiggle", description: "Random organic movement" },
];

function createDefaultBehavior(type: BehaviorType, durationMs: number): Behavior {
	const base = { id: nanoid(6), enabled: true, startMs: 0, endMs: null };
	switch (type) {
		case "spin":
			return { ...base, type: "spin", axis: "z", speed: 360 };
		case "throw":
			return { ...base, type: "throw", velocityX: 200, velocityY: 0, deceleration: 2 };
		case "oscillate":
			return { ...base, type: "oscillate", property: "x", amplitude: 50, frequency: 2, phase: 0 };
		case "drift":
			return { ...base, type: "drift", directionDeg: 0, speed: 100, easing: "easeInOutCubic" };
		case "pulse":
			return { ...base, type: "pulse", scaleMin: 0.8, scaleMax: 1.2, frequency: 2 };
		case "orbit":
			return { ...base, type: "orbit", radiusX: 80, radiusY: 80, speed: 1, phase: 0 };
		case "wiggle":
			return { ...base, type: "wiggle", property: "x", amount: 30, frequency: 8, seed: Math.floor(Math.random() * 9999) };
	}
}

export function TransitionBehaviorPanel({
	scene,
	selectedNodeId,
	onSceneChange,
}: TransitionBehaviorPanelProps) {
	const node = selectedNodeId ? findNode(scene, selectedNodeId) ?? null : null;
	const behaviors = node?.behaviors ?? [];

	const handleAdd = useCallback((type: BehaviorType) => {
		if (!selectedNodeId || !node) return;
		const newBehavior = createDefaultBehavior(type, scene.durationMs);
		const updated = [...behaviors, newBehavior];
		onSceneChange(updateNode(scene, selectedNodeId, { behaviors: updated }));
	}, [scene, selectedNodeId, node, behaviors, onSceneChange]);

	const handleRemove = useCallback((behaviorId: string) => {
		if (!selectedNodeId) return;
		const updated = behaviors.filter((b) => b.id !== behaviorId);
		onSceneChange(updateNode(scene, selectedNodeId, { behaviors: updated }));
	}, [scene, selectedNodeId, behaviors, onSceneChange]);

	const handleToggle = useCallback((behaviorId: string) => {
		if (!selectedNodeId) return;
		const updated = behaviors.map((b) =>
			b.id === behaviorId ? { ...b, enabled: !b.enabled } : b
		);
		onSceneChange(updateNode(scene, selectedNodeId, { behaviors: updated }));
	}, [scene, selectedNodeId, behaviors, onSceneChange]);

	const handleParamChange = useCallback((behaviorId: string, key: string, value: number | string) => {
		if (!selectedNodeId) return;
		const updated = behaviors.map((b) =>
			b.id === behaviorId ? { ...b, [key]: value } : b
		);
		onSceneChange(updateNode(scene, selectedNodeId, { behaviors: updated }));
	}, [scene, selectedNodeId, behaviors, onSceneChange]);

	if (!node) {
		return (
			<div className="text-xs text-zinc-500 text-center py-8">
				Select a layer to add behaviors
			</div>
		);
	}

	return (
		<div className="space-y-3">
			<div className="flex items-center justify-between">
				<span className="text-xs text-zinc-400 font-medium">Behaviors</span>
				<span className="text-[10px] text-zinc-600">{node.name}</span>
			</div>

			{behaviors.length > 0 && (
				<div className="space-y-2">
					{behaviors.map((b) => (
						<BehaviorCard
							key={b.id}
							behavior={b}
							onToggle={() => handleToggle(b.id)}
							onRemove={() => handleRemove(b.id)}
							onParamChange={(key, val) => handleParamChange(b.id, key, val)}
						/>
					))}
				</div>
			)}

			<div>
				<p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-2">Add Behavior</p>
				<div className="grid grid-cols-2 gap-1">
					{BEHAVIOR_PRESETS.map((preset) => (
						<button
							key={preset.type}
							onClick={() => handleAdd(preset.type)}
							className="text-left px-2 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded text-xs group"
							title={preset.description}
						>
							<span className="text-zinc-300 group-hover:text-white">{preset.label}</span>
						</button>
					))}
				</div>
			</div>
		</div>
	);
}

interface BehaviorCardProps {
	behavior: Behavior;
	onToggle: () => void;
	onRemove: () => void;
	onParamChange: (key: string, value: number | string) => void;
}

function BehaviorCard({ behavior, onToggle, onRemove, onParamChange }: BehaviorCardProps) {
	return (
		<div className={`bg-zinc-800 rounded px-2.5 py-2 ${!behavior.enabled ? "opacity-50" : ""}`}>
			<div className="flex items-center justify-between mb-1.5">
				<div className="flex items-center gap-2">
					<button
						onClick={onToggle}
						className={`w-3 h-3 rounded-sm border ${behavior.enabled ? "bg-blue-500 border-blue-500" : "border-zinc-600"}`}
					/>
					<span className="text-xs text-zinc-200 font-medium capitalize">{behavior.type}</span>
				</div>
				<button onClick={onRemove} className="text-zinc-600 hover:text-red-400 text-xs">×</button>
			</div>
			<BehaviorParams behavior={behavior} onParamChange={onParamChange} />
		</div>
	);
}

function BehaviorParams({ behavior, onParamChange }: { behavior: Behavior; onParamChange: (key: string, value: number | string) => void }) {
	const numField = (label: string, key: string, value: number, step = 1, min?: number, max?: number) => (
		<div className="flex items-center gap-1">
			<span className="text-[10px] text-zinc-500 w-12">{label}</span>
			<input
				type="number"
				value={value}
				onChange={(e) => onParamChange(key, Number(e.target.value))}
				className="w-16 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-zinc-300"
				step={step}
				min={min}
				max={max}
			/>
		</div>
	);

	const selectField = (label: string, key: string, value: string, options: string[]) => (
		<div className="flex items-center gap-1">
			<span className="text-[10px] text-zinc-500 w-12">{label}</span>
			<select
				value={value}
				onChange={(e) => onParamChange(key, e.target.value)}
				className="bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-[11px] text-zinc-300"
			>
				{options.map((o) => <option key={o} value={o}>{o}</option>)}
			</select>
		</div>
	);

	switch (behavior.type) {
		case "spin":
			return (
				<div className="grid grid-cols-2 gap-1">
					{selectField("Axis", "axis", behavior.axis, ["x", "y", "z"])}
					{numField("Speed", "speed", behavior.speed, 15)}
				</div>
			);
		case "throw":
			return (
				<div className="grid grid-cols-2 gap-1">
					{numField("Vel X", "velocityX", behavior.velocityX, 10)}
					{numField("Vel Y", "velocityY", behavior.velocityY, 10)}
					{numField("Decel", "deceleration", behavior.deceleration, 0.5, 0)}
				</div>
			);
		case "oscillate":
			return (
				<div className="grid grid-cols-2 gap-1">
					{selectField("Prop", "property", behavior.property, ["x", "y", "scale", "rotateZ", "opacity"])}
					{numField("Amp", "amplitude", behavior.amplitude, 5)}
					{numField("Freq", "frequency", behavior.frequency, 0.5, 0.1)}
					{numField("Phase", "phase", behavior.phase, 0.1)}
				</div>
			);
		case "drift":
			return (
				<div className="grid grid-cols-2 gap-1">
					{numField("Dir°", "directionDeg", behavior.directionDeg, 15, 0, 360)}
					{numField("Speed", "speed", behavior.speed, 10)}
				</div>
			);
		case "pulse":
			return (
				<div className="grid grid-cols-2 gap-1">
					{numField("Min", "scaleMin", behavior.scaleMin, 0.05, 0.1)}
					{numField("Max", "scaleMax", behavior.scaleMax, 0.05, 0.5)}
					{numField("Freq", "frequency", behavior.frequency, 0.5, 0.1)}
				</div>
			);
		case "orbit":
			return (
				<div className="grid grid-cols-2 gap-1">
					{numField("Rad X", "radiusX", behavior.radiusX, 10, 0)}
					{numField("Rad Y", "radiusY", behavior.radiusY, 10, 0)}
					{numField("Speed", "speed", behavior.speed, 0.25)}
					{numField("Phase", "phase", behavior.phase, 0.1)}
				</div>
			);
		case "wiggle":
			return (
				<div className="grid grid-cols-2 gap-1">
					{selectField("Prop", "property", behavior.property, ["x", "y", "rotateZ", "scale"])}
					{numField("Amt", "amount", behavior.amount, 5)}
					{numField("Freq", "frequency", behavior.frequency, 1, 1)}
				</div>
			);
	}
}
