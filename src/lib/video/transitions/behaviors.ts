import type {
	Behavior,
	Transform3D,
	SpinBehavior,
	ThrowBehavior,
	OscillateBehavior,
	DriftBehavior,
	PulseBehavior,
	OrbitBehavior,
	WiggleBehavior,
} from "./types";
import { getEasingFunction } from "./easing";

export interface TransformDelta {
	x: number;
	y: number;
	z: number;
	rotateX: number;
	rotateY: number;
	rotateZ: number;
	scale: number;
	opacity: number;
}

const ZERO_DELTA: TransformDelta = {
	x: 0, y: 0, z: 0,
	rotateX: 0, rotateY: 0, rotateZ: 0,
	scale: 0, opacity: 0,
};

function seededNoise(seed: number, t: number): number {
	const x = Math.sin(seed * 127.1 + t * 311.7) * 43758.5453;
	return x - Math.floor(x);
}

function smoothNoise(seed: number, t: number): number {
	const i = Math.floor(t);
	const f = t - i;
	const a = seededNoise(seed, i);
	const b = seededNoise(seed, i + 1);
	const u = f * f * (3 - 2 * f);
	return a + (b - a) * u;
}

function evalSpin(b: SpinBehavior, elapsedSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const degrees = b.speed * elapsedSec;
	if (b.axis === "x") delta.rotateX = degrees;
	else if (b.axis === "y") delta.rotateY = degrees;
	else delta.rotateZ = degrees;
	return delta;
}

function evalThrow(b: ThrowBehavior, elapsedSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const decay = Math.max(0, 1 - b.deceleration * elapsedSec);
	const effectiveTime = b.deceleration > 0
		? (1 - Math.exp(-b.deceleration * elapsedSec)) / b.deceleration
		: elapsedSec;
	delta.x = b.velocityX * effectiveTime * decay + b.velocityX * (effectiveTime - effectiveTime * decay);
	delta.y = b.velocityY * effectiveTime * decay + b.velocityY * (effectiveTime - effectiveTime * decay);
	if (b.deceleration > 0) {
		delta.x = b.velocityX * (1 - Math.exp(-b.deceleration * elapsedSec)) / b.deceleration;
		delta.y = b.velocityY * (1 - Math.exp(-b.deceleration * elapsedSec)) / b.deceleration;
	} else {
		delta.x = b.velocityX * elapsedSec;
		delta.y = b.velocityY * elapsedSec;
	}
	return delta;
}

function evalOscillate(b: OscillateBehavior, elapsedSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const val = b.amplitude * Math.sin(2 * Math.PI * b.frequency * elapsedSec + b.phase);
	switch (b.property) {
		case "x": delta.x = val; break;
		case "y": delta.y = val; break;
		case "scale": delta.scale = val; break;
		case "rotateZ": delta.rotateZ = val; break;
		case "opacity": delta.opacity = val; break;
	}
	return delta;
}

function evalDrift(b: DriftBehavior, elapsedSec: number, durationSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const radians = (b.directionDeg * Math.PI) / 180;
	const progress = durationSec > 0 ? Math.min(1, elapsedSec / durationSec) : 1;
	const easeFn = getEasingFunction(b.easing);
	const easedProgress = easeFn(progress);
	const distance = b.speed * durationSec * easedProgress;
	delta.x = Math.cos(radians) * distance;
	delta.y = Math.sin(radians) * distance;
	return delta;
}

function evalPulse(b: PulseBehavior, elapsedSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const t = (Math.sin(2 * Math.PI * b.frequency * elapsedSec) + 1) / 2;
	delta.scale = b.scaleMin + (b.scaleMax - b.scaleMin) * t - 1;
	return delta;
}

function evalOrbit(b: OrbitBehavior, elapsedSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const angle = 2 * Math.PI * b.speed * elapsedSec + b.phase;
	delta.x = Math.cos(angle) * b.radiusX;
	delta.y = Math.sin(angle) * b.radiusY;
	return delta;
}

function evalWiggle(b: WiggleBehavior, elapsedSec: number): TransformDelta {
	const delta = { ...ZERO_DELTA };
	const t = elapsedSec * b.frequency;
	const val = (smoothNoise(b.seed, t) - 0.5) * 2 * b.amount;
	switch (b.property) {
		case "x": delta.x = val; break;
		case "y": delta.y = val; break;
		case "rotateZ": delta.rotateZ = val; break;
		case "scale": delta.scale = val; break;
	}
	return delta;
}

export function evaluateBehavior(
	behavior: Behavior,
	timeMs: number,
	durationMs: number,
): TransformDelta {
	if (!behavior.enabled) return { ...ZERO_DELTA };

	const startMs = behavior.startMs;
	const endMs = behavior.endMs ?? durationMs;
	if (timeMs < startMs || timeMs > endMs) return { ...ZERO_DELTA };

	const elapsedSec = (timeMs - startMs) / 1000;
	const behaviorDurationSec = (endMs - startMs) / 1000;

	switch (behavior.type) {
		case "spin": return evalSpin(behavior, elapsedSec);
		case "throw": return evalThrow(behavior, elapsedSec);
		case "oscillate": return evalOscillate(behavior, elapsedSec);
		case "drift": return evalDrift(behavior, elapsedSec, behaviorDurationSec);
		case "pulse": return evalPulse(behavior, elapsedSec);
		case "orbit": return evalOrbit(behavior, elapsedSec);
		case "wiggle": return evalWiggle(behavior, elapsedSec);
	}
}

export function applyBehaviors(
	behaviors: Behavior[],
	baseTransform: Transform3D,
	timeMs: number,
	durationMs: number,
): Transform3D {
	const result = { ...baseTransform };

	for (const behavior of behaviors) {
		const delta = evaluateBehavior(behavior, timeMs, durationMs);
		result.x += delta.x;
		result.y += delta.y;
		result.z += delta.z;
		result.rotateX += delta.rotateX;
		result.rotateY += delta.rotateY;
		result.rotateZ += delta.rotateZ;
		result.scale += delta.scale;
		result.opacity = Math.max(0, Math.min(1, result.opacity + delta.opacity));
	}

	return result;
}
