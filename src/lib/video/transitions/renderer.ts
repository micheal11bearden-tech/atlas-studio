import type {
	TransitionScene,
	TransitionNode,
	MaskShapeNode,
	TextMaskNode,
	ParticleEmitterNode,
	EffectLayerNode,
	GroupNode,
	Transform3D,
	Keyframe,
} from "./types";
import { toCanvasMatrix, applyCanvasTransform, sortByDepth } from "./renderer3d";
import { buildEdgeEffectOperations } from "./edgeEffects";
import { interpolateMorphTargets } from "./pathOps";
import { getEasingFunction } from "./easing";
import { createParticlePool, emitParticles, tickParticles, renderParticles, type ParticlePool } from "./particles";
import { applyBehaviors } from "./behaviors";
import { compileExpression, evaluateExpression, type CompiledExpression } from "./expressions";

const particlePools = new Map<string, ParticlePool>();
const expressionCache = new Map<string, CompiledExpression>();
let lastRenderTimeMs = 0;
let currentDurationMs = 1000;

export function resetParticleState(): void {
	particlePools.clear();
	lastRenderTimeMs = 0;
}

export function resolveNodeTransform(
	node: TransitionNode,
	timeMs: number,
	durationMs?: number,
): Transform3D {
	const base = { ...node.transform3d };

	for (const track of node.keyframeTracks) {
		let value: number | undefined;

		if (track.expression) {
			let compiled = expressionCache.get(track.id);
			if (!compiled || compiled.source !== track.expression) {
				try {
					compiled = compileExpression(track.expression);
					expressionCache.set(track.id, compiled);
				} catch {
					compiled = undefined;
				}
			}
			if (compiled) {
				const dur = durationMs ?? currentDurationMs;
				value = evaluateExpression(compiled, {
					time: timeMs / 1000,
					progress: dur > 0 ? timeMs / dur : 0,
					frame: Math.floor(timeMs / (1000 / 60)),
					index: 0,
					value: resolveTrackValue(track.keyframes, timeMs) ?? 0,
					duration: dur / 1000,
				});
			}
		} else {
			value = resolveTrackValue(track.keyframes, timeMs);
		}

		if (value === undefined) continue;

		const prop = track.property;
		if (prop.startsWith("transform3d.")) {
			const key = prop.replace("transform3d.", "") as keyof Transform3D;
			if (key in base) {
				(base as Record<string, number>)[key] = value;
			}
		}
	}

	if (node.behaviors && node.behaviors.length > 0) {
		const dur = durationMs ?? currentDurationMs;
		return applyBehaviors(node.behaviors, base, timeMs, dur);
	}

	return base;
}

function resolveTrackValue(
	keyframes: Keyframe[],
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
			const linearT = (timeMs - a.timeMs) / (b.timeMs - a.timeMs);
			const easeFn = getEasingFunction(b.easing);
			const t = easeFn(linearT);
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

	const w = ctx.canvas.width;
	const h = ctx.canvas.height;
	const offscreen = new OffscreenCanvas(w, h);
	const offCtx = offscreen.getContext("2d") as unknown as CanvasRenderingContext2D;
	if (!offCtx) return;

	const source = reveal === "clipB_through_mask" ? clipB : clipA;
	if (source) {
		offCtx.drawImage(source, 0, 0, w, h);
	}

	offCtx.save();
	applyCanvasTransform(offCtx, matrix);
	offCtx.font = `${node.fontWeight} ${node.fontSize}px ${node.fontFamily}`;
	offCtx.textAlign = "center";
	offCtx.textBaseline = "middle";

	offCtx.globalCompositeOperation = "destination-in";
	offCtx.fillStyle = "#000";
	offCtx.fillText(node.text, w / 2, h / 2);
	offCtx.restore();

	const edgeOps = buildEdgeEffectOperations(node.edge);
	if (edgeOps.length > 0) {
		const textPath = new Path2D();
		offCtx.save();
		applyCanvasTransform(offCtx, matrix);
		for (const op of edgeOps) {
			op.apply(offCtx, textPath);
		}
		offCtx.restore();
	}

	ctx.drawImage(offscreen, 0, 0);
}

function renderParticleEmitter(
	ctx: CanvasRenderingContext2D,
	node: ParticleEmitterNode,
	timeMs: number,
	dtMs: number,
): void {
	const transform = resolveNodeTransform(node, timeMs);

	let pool = particlePools.get(node.id) ?? createParticlePool(500);

	const origin = { x: transform.x, y: transform.y };
	pool = emitParticles(pool, node, origin, dtMs);
	pool = tickParticles(pool, dtMs, node.particle.gravity, node.particle.drag);

	particlePools.set(node.id, pool);

	ctx.save();
	ctx.globalAlpha *= transform.opacity;
	renderParticles(ctx, pool);
	ctx.restore();
}

function renderEffectLayer(
	ctx: CanvasRenderingContext2D,
	node: EffectLayerNode,
	timeMs: number,
): void {
	const w = ctx.canvas.width;
	const h = ctx.canvas.height;
	const transform = resolveNodeTransform(node, timeMs);
	const radius = node.params.radius ?? 0;
	const intensity = node.params.intensity ?? 0.5;
	const frequency = node.params.frequency ?? 10;

	switch (node.effectType) {
		case "blur": {
			if (radius <= 0) break;
			const snapshot = ctx.getImageData(0, 0, w, h);
			const offscreen = new OffscreenCanvas(w, h);
			const offCtx = offscreen.getContext("2d")!;
			offCtx.putImageData(snapshot, 0, 0);
			ctx.save();
			ctx.globalCompositeOperation = node.blendMode as GlobalCompositeOperation;
			ctx.globalAlpha = node.blendOpacity;
			ctx.filter = `blur(${radius}px)`;
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(offscreen, 0, 0);
			ctx.filter = "none";
			ctx.restore();
			break;
		}
		case "glow": {
			const glowRadius = radius || 20;
			const color = node.params.colorR !== undefined
				? `rgba(${node.params.colorR ?? 255}, ${node.params.colorG ?? 255}, ${node.params.colorB ?? 255}, ${node.blendOpacity})`
				: `rgba(255, 255, 255, ${node.blendOpacity})`;
			const snapshot = ctx.getImageData(0, 0, w, h);
			const offscreen = new OffscreenCanvas(w, h);
			const offCtx = offscreen.getContext("2d")!;
			offCtx.putImageData(snapshot, 0, 0);
			const glowCanvas = new OffscreenCanvas(w, h);
			const glowCtx = glowCanvas.getContext("2d")!;
			glowCtx.fillStyle = color;
			glowCtx.fillRect(0, 0, w, h);
			glowCtx.globalCompositeOperation = "destination-in";
			glowCtx.drawImage(offscreen, 0, 0);
			ctx.save();
			ctx.globalCompositeOperation = "lighter";
			ctx.globalAlpha = node.blendOpacity;
			ctx.filter = `blur(${glowRadius}px) brightness(${1 + intensity})`;
			ctx.drawImage(glowCanvas, 0, 0);
			ctx.filter = "none";
			ctx.restore();
			break;
		}
		case "pixelate": {
			const blockSize = Math.max(2, Math.round(radius || 8));
			const smallW = Math.ceil(w / blockSize);
			const smallH = Math.ceil(h / blockSize);
			const offscreen = new OffscreenCanvas(smallW, smallH);
			const offCtx = offscreen.getContext("2d")!;
			offCtx.drawImage(ctx.canvas, 0, 0, smallW, smallH);
			ctx.save();
			ctx.imageSmoothingEnabled = false;
			ctx.globalCompositeOperation = node.blendMode as GlobalCompositeOperation;
			ctx.globalAlpha = node.blendOpacity;
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(offscreen, 0, 0, w, h);
			ctx.imageSmoothingEnabled = true;
			ctx.restore();
			break;
		}
		case "noise": {
			const noiseCanvas = new OffscreenCanvas(w, h);
			const noiseCtx = noiseCanvas.getContext("2d")!;
			const imageData = noiseCtx.createImageData(w, h);
			const data = imageData.data;
			const seed = (timeMs * 127) | 0;
			for (let i = 0; i < data.length; i += 4) {
				const v = ((Math.sin(seed + i * 0.01) * 43758.5453) % 1) * 255;
				data[i] = v;
				data[i + 1] = v;
				data[i + 2] = v;
				data[i + 3] = intensity * 255;
			}
			noiseCtx.putImageData(imageData, 0, 0);
			ctx.save();
			ctx.globalCompositeOperation = node.blendMode as GlobalCompositeOperation;
			ctx.globalAlpha = node.blendOpacity;
			ctx.drawImage(noiseCanvas, 0, 0);
			ctx.restore();
			break;
		}
		case "wave": {
			const imageData = ctx.getImageData(0, 0, w, h);
			const src = imageData.data;
			const output = ctx.createImageData(w, h);
			const dst = output.data;
			const amp = intensity * 20;
			const freq = frequency * 0.02;
			const phase = timeMs * 0.003;
			for (let y = 0; y < h; y++) {
				const offset = Math.round(Math.sin(y * freq + phase) * amp);
				for (let x = 0; x < w; x++) {
					const srcX = Math.min(w - 1, Math.max(0, x + offset));
					const si = (y * w + srcX) * 4;
					const di = (y * w + x) * 4;
					dst[di] = src[si];
					dst[di + 1] = src[si + 1];
					dst[di + 2] = src[si + 2];
					dst[di + 3] = src[si + 3];
				}
			}
			ctx.putImageData(output, 0, 0);
			break;
		}
		case "ripple": {
			const imageData = ctx.getImageData(0, 0, w, h);
			const src = imageData.data;
			const output = ctx.createImageData(w, h);
			const dst = output.data;
			const centerX = transform.x || w / 2;
			const centerY = transform.y || h / 2;
			const amp = intensity * 15;
			const freq = frequency * 0.1;
			const phase = timeMs * 0.005;
			for (let y = 0; y < h; y++) {
				for (let x = 0; x < w; x++) {
					const dx = x - centerX;
					const dy = y - centerY;
					const dist = Math.sqrt(dx * dx + dy * dy);
					const displacement = Math.sin(dist * freq - phase) * amp;
					const angle = Math.atan2(dy, dx);
					const srcX = Math.min(w - 1, Math.max(0, Math.round(x + Math.cos(angle) * displacement)));
					const srcY = Math.min(h - 1, Math.max(0, Math.round(y + Math.sin(angle) * displacement)));
					const si = (srcY * w + srcX) * 4;
					const di = (y * w + x) * 4;
					dst[di] = src[si];
					dst[di + 1] = src[si + 1];
					dst[di + 2] = src[si + 2];
					dst[di + 3] = src[si + 3];
				}
			}
			ctx.putImageData(output, 0, 0);
			break;
		}
		case "distortion":
		case "color_shift": {
			const imageData = ctx.getImageData(0, 0, w, h);
			const data = imageData.data;
			const shift = Math.round(intensity * 10);
			for (let i = 0; i < data.length; i += 4) {
				const ri = Math.min(data.length - 4, i + shift * 4);
				const bi = Math.max(0, i - shift * 4);
				data[i] = data[ri] ?? data[i];
				data[i + 2] = data[bi + 2] ?? data[i + 2];
			}
			ctx.putImageData(imageData, 0, 0);
			break;
		}
	}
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

	const dtMs = timeMs - lastRenderTimeMs;

	switch (node.type) {
		case "mask_shape":
			renderMaskShape(ctx, node, timeMs, clipA, clipB, reveal);
			break;
		case "text_mask":
			renderTextMask(ctx, node, timeMs, clipA, clipB, reveal);
			break;
		case "particle_emitter":
			renderParticleEmitter(ctx, node, timeMs, Math.max(0, dtMs));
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
	currentDurationMs = scene.durationMs;

	if (clipA) {
		ctx.drawImage(clipA, 0, 0, ctx.canvas.width, ctx.canvas.height);
	}

	const sortedNodes = sortByDepth(
		scene.nodes.map((n) => ({ ...n, z: n.transform3d.z })),
	);

	for (const node of sortedNodes) {
		renderNode(ctx, node, timeMs, clipA, clipB, scene.reveal);
	}

	lastRenderTimeMs = timeMs;
}
