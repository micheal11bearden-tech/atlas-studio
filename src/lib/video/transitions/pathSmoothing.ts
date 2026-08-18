export interface Point {
	x: number;
	y: number;
}

function perpendicularDistance(point: Point, lineStart: Point, lineEnd: Point): number {
	const dx = lineEnd.x - lineStart.x;
	const dy = lineEnd.y - lineStart.y;
	const lengthSq = dx * dx + dy * dy;
	if (lengthSq === 0) {
		const ex = point.x - lineStart.x;
		const ey = point.y - lineStart.y;
		return Math.sqrt(ex * ex + ey * ey);
	}
	const t = Math.max(0, Math.min(1, ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lengthSq));
	const projX = lineStart.x + t * dx;
	const projY = lineStart.y + t * dy;
	const ex = point.x - projX;
	const ey = point.y - projY;
	return Math.sqrt(ex * ex + ey * ey);
}

export function simplifyPoints(points: Point[], epsilon: number): Point[] {
	if (points.length <= 2) return points;

	let maxDist = 0;
	let maxIndex = 0;
	const last = points.length - 1;

	for (let i = 1; i < last; i++) {
		const dist = perpendicularDistance(points[i], points[0], points[last]);
		if (dist > maxDist) {
			maxDist = dist;
			maxIndex = i;
		}
	}

	if (maxDist > epsilon) {
		const left = simplifyPoints(points.slice(0, maxIndex + 1), epsilon);
		const right = simplifyPoints(points.slice(maxIndex), epsilon);
		return [...left.slice(0, -1), ...right];
	}

	return [points[0], points[last]];
}

export function fitCubicBezier(points: Point[]): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
	if (points.length === 2) {
		return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
	}

	let d = `M ${points[0].x} ${points[0].y}`;

	for (let i = 0; i < points.length - 1; i++) {
		const p0 = points[Math.max(0, i - 1)];
		const p1 = points[i];
		const p2 = points[i + 1];
		const p3 = points[Math.min(points.length - 1, i + 2)];

		const tension = 0.3;
		const cp1x = p1.x + (p2.x - p0.x) * tension;
		const cp1y = p1.y + (p2.y - p0.y) * tension;
		const cp2x = p2.x - (p3.x - p1.x) * tension;
		const cp2y = p2.y - (p3.y - p1.y) * tension;

		d += ` C ${r(cp1x)} ${r(cp1y)}, ${r(cp2x)} ${r(cp2y)}, ${r(p2.x)} ${r(p2.y)}`;
	}

	return d;
}

function r(n: number): number {
	return Math.round(n * 100) / 100;
}

export function smoothPath(points: Point[], smoothing: number): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

	if (smoothing === 0) {
		return `M ${points[0].x} ${points[0].y}` +
			points.slice(1).map((p) => ` L ${p.x} ${p.y}`).join("");
	}

	const epsilon = smoothing * 10 + 0.5;
	const simplified = simplifyPoints(points, epsilon);
	return fitCubicBezier(simplified);
}
