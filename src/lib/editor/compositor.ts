import type { ResolvedState, ResolvedFrame } from "./clipResolver";
import type { TransitionType } from "../encoding/types";
import type { EffectInstance } from "../video/effects/types";
import { buildCssFilter, buildCanvasOperations, applyPostOps } from "../video/effects/apply";
import type { EasingType } from "./easings";

export interface MediaSource {
	element: HTMLVideoElement | HTMLImageElement;
	naturalWidth: number;
	naturalHeight: number;
}

export type MediaSourceMap = Record<string, MediaSource>;

// --- CSS filter from clip effects ---

function effectsFilter(effects: EffectInstance[]): string {
	return buildCssFilter(effects);
}

// --- Cover-fit: fill canvas, center-crop excess ---

function drawFit(
	ctx: CanvasRenderingContext2D,
	el: HTMLVideoElement | HTMLImageElement,
	nw: number,
	nh: number,
	cw: number,
	ch: number,
): void {
	if (nw === 0 || nh === 0) return;
	const sa = nw / nh;
	const da = cw / ch;
	let sx = 0, sy = 0, sw = nw, sh = nh;
	if (sa > da) {
		sw = nh * da;
		sx = (nw - sw) / 2;
	} else {
		sh = nw / da;
		sy = (nh - sh) / 2;
	}
	ctx.drawImage(el, sx, sy, sw, sh, 0, 0, cw, ch);
}

function drawFrameSource(
	ctx: CanvasRenderingContext2D,
	frame: ResolvedFrame,
	sources: MediaSourceMap,
	cw: number,
	ch: number,
): boolean {
	const src = sources[frame.clip.mediaItemId];
	if (!src) return false;
	ctx.save();
	ctx.filter = effectsFilter(frame.clip.effects);
	drawFit(ctx, src.element, src.naturalWidth, src.naturalHeight, cw, ch);
	ctx.restore();
	const postOps = buildCanvasOperations(frame.clip.effects);
	if (postOps.length > 0) applyPostOps(ctx, postOps);
	return true;
}

// --- Easing (JS equivalents of the FFmpeg easing expressions, t ∈ [0,1]) ---

function bounceOut(t: number): number {
	if (t < 1 / 2.75) return 7.5625 * t * t;
	if (t < 2 / 2.75) { const u = t - 1.5 / 2.75; return 7.5625 * u * u + 0.75; }
	if (t < 2.5 / 2.75) { const u = t - 2.25 / 2.75; return 7.5625 * u * u + 0.9375; }
	const u = t - 2.625 / 2.75;
	return 7.5625 * u * u + 0.984375;
}

function applyEasing(t: number, easing?: EasingType): number {
	if (!easing || easing === "linear") return t;
	switch (easing) {
		case "quadratic_in": return t * t;
		case "quadratic_out": return t * (2 - t);
		case "quadratic_in_out": return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
		case "cubic_in": return t ** 3;
		case "cubic_out": return 1 - (1 - t) ** 3;
		case "cubic_in_out": return t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
		case "quartic_in": return t ** 4;
		case "quartic_out": return 1 - (1 - t) ** 4;
		case "quartic_in_out": return t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
		case "quintic_in": return t ** 5;
		case "quintic_out": return 1 - (1 - t) ** 5;
		case "quintic_in_out": return t < 0.5 ? 16 * t ** 5 : 1 - 16 * (1 - t) ** 5;
		case "sinusoidal_in": return 1 - Math.cos(t * Math.PI / 2);
		case "sinusoidal_out": return Math.sin(t * Math.PI / 2);
		case "sinusoidal_in_out": return -(Math.cos(Math.PI * t) - 1) / 2;
		case "exponential_in": return t === 0 ? 0 : 2 ** (10 * t - 10);
		case "exponential_out": return t === 1 ? 1 : 1 - 2 ** (-10 * t);
		case "exponential_in_out":
			if (t === 0 || t === 1) return t;
			return t < 0.5 ? 2 ** (20 * t - 11) : 1 - 2 ** (9 - 20 * t);
		case "circular_in": return 1 - Math.sqrt(1 - t * t);
		case "circular_out": return Math.sqrt((2 - t) * t);
		case "circular_in_out":
			return t < 0.5
				? (1 - Math.sqrt(1 - 4 * t * t)) / 2
				: (1 + Math.sqrt(4 * (2 - t) * t - 3)) / 2;
		case "back_in": {
			const c = 1.70158;
			return (c + 1) * t ** 3 - c * t * t;
		}
		case "back_out": {
			const c = 1.70158;
			return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
		}
		case "back_in_out": {
			const c = 1.70158 * 1.525;
			return t < 0.5
				? ((2 * t) ** 2 * ((c + 1) * 2 * t - c)) / 2
				: (((2 * t - 2) ** 2 * ((c + 1) * (2 * t - 2) + c)) + 2) / 2;
		}
		case "elastic_in": {
			if (t === 0 || t === 1) return t;
			return -(2 ** (10 * t - 10)) * Math.sin((t * 10 - 10.75) * (2 * Math.PI / 3));
		}
		case "elastic_out": {
			if (t === 0 || t === 1) return t;
			return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
		}
		case "elastic_in_out": {
			if (t === 0 || t === 1) return t;
			const c = (2 * Math.PI) / 4.5;
			return t < 0.5
				? -(2 ** (20 * t - 10) * Math.sin((20 * t - 11.125) * c)) / 2
				: (2 ** (-20 * t + 10) * Math.sin((20 * t - 11.125) * c)) / 2 + 1;
		}
		case "bounce_out": return bounceOut(t);
		case "bounce_in": return 1 - bounceOut(1 - t);
		case "bounce_in_out":
			return t < 0.5
				? (1 - bounceOut(1 - 2 * t)) / 2
				: (1 + bounceOut(2 * t - 1)) / 2;
		default: return t;
	}
}

// --- Transition renderers ---

function renderAlphaBlend(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	cw: number,
	ch: number,
	throughColor?: string,
): void {
	if (throughColor) {
		if (p < 0.5) {
			drawFrameSource(ctx, a, sources, cw, ch);
			ctx.globalAlpha = p * 2;
			ctx.fillStyle = throughColor;
			ctx.fillRect(0, 0, cw, ch);
		} else {
			ctx.fillStyle = throughColor;
			ctx.fillRect(0, 0, cw, ch);
			ctx.globalAlpha = (p - 0.5) * 2;
			drawFrameSource(ctx, b, sources, cw, ch);
		}
		ctx.globalAlpha = 1;
	} else {
		drawFrameSource(ctx, a, sources, cw, ch);
		ctx.globalAlpha = p;
		drawFrameSource(ctx, b, sources, cw, ch);
		ctx.globalAlpha = 1;
	}
}

function renderWipe(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	type: TransitionType,
	cw: number,
	ch: number,
): void {
	drawFrameSource(ctx, a, sources, cw, ch);

	ctx.save();
	ctx.beginPath();
	switch (type) {
		case "wipe_left": ctx.rect(0, 0, cw * p, ch); break;
		case "wipe_right": ctx.rect(cw * (1 - p), 0, cw * p, ch); break;
		case "wipe_up": ctx.rect(0, 0, cw, ch * p); break;
		case "wipe_down": ctx.rect(0, ch * (1 - p), cw, ch * p); break;
		case "wipe_tl": ctx.rect(0, 0, cw * p, ch * p); break;
		case "wipe_tr": ctx.rect(cw * (1 - p), 0, cw * p, ch * p); break;
		case "wipe_bl": ctx.rect(0, ch * (1 - p), cw * p, ch * p); break;
		case "wipe_br": ctx.rect(cw * (1 - p), ch * (1 - p), cw * p, ch * p); break;
		case "diag_tl":
			ctx.moveTo(0, 0);
			ctx.lineTo(Math.min(cw, cw * p * 2), 0);
			ctx.lineTo(0, Math.min(ch, ch * p * 2));
			ctx.closePath();
			break;
		case "diag_tr":
			ctx.moveTo(cw, 0);
			ctx.lineTo(Math.max(0, cw - cw * p * 2), 0);
			ctx.lineTo(cw, Math.min(ch, ch * p * 2));
			ctx.closePath();
			break;
		case "diag_bl":
			ctx.moveTo(0, ch);
			ctx.lineTo(Math.min(cw, cw * p * 2), ch);
			ctx.lineTo(0, Math.max(0, ch - ch * p * 2));
			ctx.closePath();
			break;
		case "diag_br":
			ctx.moveTo(cw, ch);
			ctx.lineTo(Math.max(0, cw - cw * p * 2), ch);
			ctx.lineTo(cw, Math.max(0, ch - ch * p * 2));
			ctx.closePath();
			break;
		default: ctx.rect(0, 0, cw, ch);
	}
	ctx.clip();
	drawFrameSource(ctx, b, sources, cw, ch);
	ctx.restore();
}

function renderSlideFamily(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	type: TransitionType,
	cw: number,
	ch: number,
): void {
	const srcA = sources[a.clip.mediaItemId];
	const srcB = sources[b.clip.mediaItemId];
	if (!srcA || !srcB) return;

	const isSlide = type.startsWith("slide_");
	const isReveal = type.startsWith("reveal_");
	const dir = type.replace(/^(slide|cover|reveal)_/, "");

	let dx = 0, dy = 0;
	switch (dir) {
		case "left": dx = -1; break;
		case "right": dx = 1; break;
		case "up": dy = -1; break;
		case "down": dy = 1; break;
	}

	if (isReveal) {
		// B is underneath, A slides away
		ctx.save();
		ctx.filter = effectsFilter(b.clip.effects);
		drawFit(ctx, srcB.element, srcB.naturalWidth, srcB.naturalHeight, cw, ch);
		ctx.restore();

		ctx.save();
		ctx.filter = effectsFilter(a.clip.effects);
		ctx.translate(dx * cw * p, dy * ch * p);
		drawFit(ctx, srcA.element, srcA.naturalWidth, srcA.naturalHeight, cw, ch);
		ctx.restore();
	} else {
		// A stays (cover) or moves (slide), B slides in
		ctx.save();
		ctx.filter = effectsFilter(a.clip.effects);
		if (isSlide) ctx.translate(dx * cw * p, dy * ch * p);
		drawFit(ctx, srcA.element, srcA.naturalWidth, srcA.naturalHeight, cw, ch);
		ctx.restore();

		ctx.save();
		ctx.filter = effectsFilter(b.clip.effects);
		ctx.translate(dx * cw * (p - 1), dy * ch * (p - 1));
		drawFit(ctx, srcB.element, srcB.naturalWidth, srcB.naturalHeight, cw, ch);
		ctx.restore();
	}
}

function renderCircle(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	opening: boolean,
	cw: number,
	ch: number,
): void {
	const maxR = Math.hypot(cw / 2, ch / 2);
	const r = opening ? maxR * p : maxR * (1 - p);

	drawFrameSource(ctx, opening ? a : b, sources, cw, ch);
	ctx.save();
	ctx.beginPath();
	ctx.arc(cw / 2, ch / 2, Math.max(0, r), 0, Math.PI * 2);
	ctx.clip();
	drawFrameSource(ctx, opening ? b : a, sources, cw, ch);
	ctx.restore();
}

function renderZoom(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	cw: number,
	ch: number,
): void {
	drawFrameSource(ctx, b, sources, cw, ch);
	const scale = 1 + p * 0.5;
	ctx.save();
	ctx.globalAlpha = 1 - p;
	ctx.translate(cw / 2, ch / 2);
	ctx.scale(scale, scale);
	ctx.translate(-cw / 2, -ch / 2);
	drawFrameSource(ctx, a, sources, cw, ch);
	ctx.restore();
}

function renderCurtain(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	type: TransitionType,
	cw: number,
	ch: number,
): void {
	drawFrameSource(ctx, a, sources, cw, ch);
	ctx.save();
	ctx.beginPath();
	switch (type) {
		case "vert_open": {
			const half = (cw * p) / 2;
			ctx.rect(cw / 2 - half, 0, cw * p, ch);
			break;
		}
		case "vert_close": {
			const half = (cw * (1 - p)) / 2;
			ctx.rect(0, 0, cw / 2 - half, ch);
			ctx.rect(cw / 2 + half, 0, cw / 2 - half, ch);
			break;
		}
		case "horz_open": {
			const half = (ch * p) / 2;
			ctx.rect(0, ch / 2 - half, cw, ch * p);
			break;
		}
		case "horz_close": {
			const half = (ch * (1 - p)) / 2;
			ctx.rect(0, 0, cw, ch / 2 - half);
			ctx.rect(0, ch / 2 + half, cw, ch / 2 - half);
			break;
		}
	}
	ctx.clip();
	drawFrameSource(ctx, b, sources, cw, ch);
	ctx.restore();
}

function renderRadial(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	cw: number,
	ch: number,
): void {
	drawFrameSource(ctx, a, sources, cw, ch);
	ctx.save();
	ctx.beginPath();
	const cx = cw / 2;
	const cy = ch / 2;
	const maxR = Math.hypot(cx, cy);
	ctx.moveTo(cx, cy);
	ctx.arc(cx, cy, maxR, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
	ctx.closePath();
	ctx.clip();
	drawFrameSource(ctx, b, sources, cw, ch);
	ctx.restore();
}

function renderRectCrop(
	ctx: CanvasRenderingContext2D,
	a: ResolvedFrame,
	b: ResolvedFrame,
	sources: MediaSourceMap,
	p: number,
	cw: number,
	ch: number,
): void {
	drawFrameSource(ctx, a, sources, cw, ch);
	ctx.save();
	ctx.beginPath();
	const rw = cw * p;
	const rh = ch * p;
	ctx.rect((cw - rw) / 2, (ch - rh) / 2, rw, rh);
	ctx.clip();
	drawFrameSource(ctx, b, sources, cw, ch);
	ctx.restore();
}

// --- Main entry point ---

export function renderFrame(
	ctx: CanvasRenderingContext2D,
	state: ResolvedState,
	sources: MediaSourceMap,
): void {
	const cw = ctx.canvas.width;
	const ch = ctx.canvas.height;

	ctx.clearRect(0, 0, cw, ch);

	if (!state.primary) {
		ctx.fillStyle = "#000";
		ctx.fillRect(0, 0, cw, ch);
		return;
	}

	if (!state.secondary || !state.transitionType || state.transitionType.type === "none") {
		drawFrameSource(ctx, state.primary, sources, cw, ch);
		return;
	}

	const p = applyEasing(state.transitionProgress, state.transitionType.easing);
	const type = state.transitionType.type;
	const a = state.primary;
	const b = state.secondary;

	switch (type) {
		case "crossfade":
		case "dissolve":
		case "fade_fast":
		case "fade_slow":
		case "fade_grays":
			renderAlphaBlend(ctx, a, b, sources, p, cw, ch);
			break;
		case "fade_black":
			renderAlphaBlend(ctx, a, b, sources, p, cw, ch, "#000");
			break;
		case "fade_white":
			renderAlphaBlend(ctx, a, b, sources, p, cw, ch, "#fff");
			break;

		case "wipe_left": case "wipe_right": case "wipe_up": case "wipe_down":
		case "wipe_tl": case "wipe_tr": case "wipe_bl": case "wipe_br":
		case "diag_tl": case "diag_tr": case "diag_bl": case "diag_br":
			renderWipe(ctx, a, b, sources, p, type, cw, ch);
			break;

		case "slide_left": case "slide_right": case "slide_up": case "slide_down":
		case "cover_left": case "cover_right": case "cover_up": case "cover_down":
		case "reveal_left": case "reveal_right": case "reveal_up": case "reveal_down":
			renderSlideFamily(ctx, a, b, sources, p, type, cw, ch);
			break;

		case "circle_open":
			renderCircle(ctx, a, b, sources, p, true, cw, ch);
			break;
		case "circle_close":
			renderCircle(ctx, a, b, sources, p, false, cw, ch);
			break;
		case "circle_crop":
		case "rect_crop":
			renderRectCrop(ctx, a, b, sources, p, cw, ch);
			break;
		case "radial":
			renderRadial(ctx, a, b, sources, p, cw, ch);
			break;
		case "zoom_in":
			renderZoom(ctx, a, b, sources, p, cw, ch);
			break;

		case "vert_open": case "vert_close":
		case "horz_open": case "horz_close":
			renderCurtain(ctx, a, b, sources, p, type, cw, ch);
			break;

		case "squeeze_h": {
			const srcA = sources[a.clip.mediaItemId];
			if (!srcA) break;
			drawFrameSource(ctx, b, sources, cw, ch);
			ctx.save();
			ctx.translate(0, ch / 2);
			ctx.scale(1, 1 - p);
			ctx.translate(0, -ch / 2);
			ctx.filter = effectsFilter(a.clip.effects);
			drawFit(ctx, srcA.element, srcA.naturalWidth, srcA.naturalHeight, cw, ch);
			ctx.restore();
			break;
		}
		case "squeeze_v": {
			const srcA = sources[a.clip.mediaItemId];
			if (!srcA) break;
			drawFrameSource(ctx, b, sources, cw, ch);
			ctx.save();
			ctx.translate(cw / 2, 0);
			ctx.scale(1 - p, 1);
			ctx.translate(-cw / 2, 0);
			ctx.filter = effectsFilter(a.clip.effects);
			drawFit(ctx, srcA.element, srcA.naturalWidth, srcA.naturalHeight, cw, ch);
			ctx.restore();
			break;
		}

		case "custom":
			renderAlphaBlend(ctx, a, b, sources, p, cw, ch);
			break;
		default:
			renderAlphaBlend(ctx, a, b, sources, p, cw, ch);
			break;
	}
}
