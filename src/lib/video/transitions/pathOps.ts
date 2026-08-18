import type { MorphTarget } from "./types";
import type { Point } from "./pathSmoothing";

export function normalizePath(d: string): Point[] {
	const points: Point[] = [];
	const commands = d.match(/[MLHVCSQTAZ][^MLHVCSQTAZ]*/gi) ?? [];

	let cx = 0;
	let cy = 0;

	for (const cmd of commands) {
		const type = cmd[0].toUpperCase();
		const nums = cmd
			.slice(1)
			.trim()
			.split(/[\s,]+/)
			.filter(Boolean)
			.map(Number);

		switch (type) {
			case "M":
			case "L":
				for (let i = 0; i < nums.length; i += 2) {
					cx = nums[i];
					cy = nums[i + 1];
					points.push({ x: cx, y: cy });
				}
				break;
			case "H":
				for (const n of nums) {
					cx = n;
					points.push({ x: cx, y: cy });
				}
				break;
			case "V":
				for (const n of nums) {
					cy = n;
					points.push({ x: cx, y: cy });
				}
				break;
			case "C":
				for (let i = 0; i < nums.length; i += 6) {
					cx = nums[i + 4];
					cy = nums[i + 5];
					points.push({ x: cx, y: cy });
				}
				break;
			case "S":
				for (let i = 0; i < nums.length; i += 4) {
					cx = nums[i + 2];
					cy = nums[i + 3];
					points.push({ x: cx, y: cy });
				}
				break;
			case "Q":
				for (let i = 0; i < nums.length; i += 4) {
					cx = nums[i + 2];
					cy = nums[i + 3];
					points.push({ x: cx, y: cy });
				}
				break;
			case "T":
				for (let i = 0; i < nums.length; i += 2) {
					cx = nums[i];
					cy = nums[i + 1];
					points.push({ x: cx, y: cy });
				}
				break;
			case "A":
				for (let i = 0; i < nums.length; i += 7) {
					cx = nums[i + 5];
					cy = nums[i + 6];
					points.push({ x: cx, y: cy });
				}
				break;
			case "Z":
				break;
		}
	}

	return points;
}

function computeNormals(points: Point[]): Point[] {
	const normals: Point[] = [];
	for (let i = 0; i < points.length; i++) {
		const prev = points[(i - 1 + points.length) % points.length];
		const next = points[(i + 1) % points.length];
		const dx = next.x - prev.x;
		const dy = next.y - prev.y;
		const len = Math.sqrt(dx * dx + dy * dy) || 1;
		normals.push({ x: -dy / len, y: dx / len });
	}
	return normals;
}

export function offsetPath(d: string, amount: number): string {
	const points = normalizePath(d);
	if (points.length < 3) return d;

	const normals = computeNormals(points);
	const offsetPoints = points.map((p, i) => ({
		x: Math.round((p.x + normals[i].x * amount) * 100) / 100,
		y: Math.round((p.y + normals[i].y * amount) * 100) / 100,
	}));

	return `M ${offsetPoints[0].x} ${offsetPoints[0].y}` +
		offsetPoints.slice(1).map((p) => ` L ${p.x} ${p.y}`).join("") +
		" Z";
}

export function interpolateMorphTargets(
	targets: MorphTarget[],
	timeMs: number,
): string {
	if (targets.length === 0) return "";
	if (targets.length === 1) return targets[0].path;

	if (timeMs <= targets[0].timeMs) return targets[0].path;
	if (timeMs >= targets[targets.length - 1].timeMs) return targets[targets.length - 1].path;

	let fromIdx = 0;
	for (let i = 0; i < targets.length - 1; i++) {
		if (timeMs >= targets[i].timeMs && timeMs <= targets[i + 1].timeMs) {
			fromIdx = i;
			break;
		}
	}

	const from = targets[fromIdx];
	const to = targets[fromIdx + 1];
	const range = to.timeMs - from.timeMs;
	const t = range === 0 ? 1 : (timeMs - from.timeMs) / range;

	const fromPoints = normalizePath(from.path);
	const toPoints = normalizePath(to.path);

	const maxLen = Math.max(fromPoints.length, toPoints.length);
	const fromNorm = padPoints(fromPoints, maxLen);
	const toNorm = padPoints(toPoints, maxLen);

	const interpolated = fromNorm.map((fp, i) => ({
		x: Math.round((fp.x + (toNorm[i].x - fp.x) * t) * 100) / 100,
		y: Math.round((fp.y + (toNorm[i].y - fp.y) * t) * 100) / 100,
	}));

	return `M ${interpolated[0].x} ${interpolated[0].y}` +
		interpolated.slice(1).map((p) => ` L ${p.x} ${p.y}`).join("") +
		" Z";
}

function padPoints(points: Point[], targetLength: number): Point[] {
	if (points.length >= targetLength) return points.slice(0, targetLength);
	const result = [...points];
	const last = points[points.length - 1] ?? { x: 0, y: 0 };
	while (result.length < targetLength) {
		result.push({ ...last });
	}
	return result;
}
