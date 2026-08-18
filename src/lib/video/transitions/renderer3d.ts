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
	t: Transform3D, canvasWidth: number, canvasHeight: number,
): CanvasMatrix {
	const anchorPxX = canvasWidth * t.anchorX;
	const anchorPxY = canvasHeight * t.anchorY;

	const perspective = t.perspective > 0 ? t.perspective : 800;
	const radX = (t.rotateX * Math.PI) / 180;
	const radY = (t.rotateY * Math.PI) / 180;

	const cosX = Math.cos(radX);
	const cosY = Math.cos(radY);
	const perspectiveScaleX = perspective / (perspective + Math.sin(radY) * canvasWidth * 0.5);
	const perspectiveScaleY = perspective / (perspective + Math.sin(radX) * canvasHeight * 0.5);

	return {
		tx: anchorPxX + t.x,
		ty: anchorPxY + t.y,
		scaleX: t.scale * cosY * perspectiveScaleX,
		scaleY: t.scale * cosX * perspectiveScaleY,
		rotation: t.rotateZ * (Math.PI / 180),
		opacity: t.opacity,
	};
}

export function applyCanvasTransform(
	ctx: CanvasRenderingContext2D, matrix: CanvasMatrix,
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
