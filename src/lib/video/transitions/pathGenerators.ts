function r(n: number): number {
	return Math.round(n * 100) / 100;
}

export function circlePath(cx: number, cy: number, radius: number): string {
	return [
		`M ${r(cx - radius)} ${r(cy)}`,
		`A ${r(radius)} ${r(radius)} 0 1 1 ${r(cx + radius)} ${r(cy)}`,
		`A ${r(radius)} ${r(radius)} 0 1 1 ${r(cx - radius)} ${r(cy)}`,
		"Z",
	].join(" ");
}

export function rectanglePath(
	x: number, y: number, width: number, height: number, cornerRadius = 0,
): string {
	const cr = Math.min(cornerRadius, width / 2, height / 2);
	if (cr <= 0) {
		return `M ${r(x)} ${r(y)} L ${r(x + width)} ${r(y)} L ${r(x + width)} ${r(y + height)} L ${r(x)} ${r(y + height)} Z`;
	}
	return [
		`M ${r(x + cr)} ${r(y)}`,
		`L ${r(x + width - cr)} ${r(y)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x + width)} ${r(y + cr)}`,
		`L ${r(x + width)} ${r(y + height - cr)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x + width - cr)} ${r(y + height)}`,
		`L ${r(x + cr)} ${r(y + height)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x)} ${r(y + height - cr)}`,
		`L ${r(x)} ${r(y + cr)}`,
		`A ${r(cr)} ${r(cr)} 0 0 1 ${r(x + cr)} ${r(y)}`,
		"Z",
	].join(" ");
}

export function starPath(cx: number, cy: number, outerRadius: number, innerRadius: number, points: number): string {
	const total = points * 2;
	const angleStep = (Math.PI * 2) / total;
	const offset = -Math.PI / 2;
	const segments: string[] = [];
	for (let i = 0; i < total; i++) {
		const angle = offset + i * angleStep;
		const radius = i % 2 === 0 ? outerRadius : innerRadius;
		const px = r(cx + Math.cos(angle) * radius);
		const py = r(cy + Math.sin(angle) * radius);
		segments.push(i === 0 ? `M ${px} ${py}` : `L ${px} ${py}`);
	}
	segments.push("Z");
	return segments.join(" ");
}

export function polygonPath(cx: number, cy: number, radius: number, sides: number): string {
	const angleStep = (Math.PI * 2) / sides;
	const offset = -Math.PI / 2;
	const segments: string[] = [];
	for (let i = 0; i < sides; i++) {
		const angle = offset + i * angleStep;
		const px = r(cx + Math.cos(angle) * radius);
		const py = r(cy + Math.sin(angle) * radius);
		segments.push(i === 0 ? `M ${px} ${py}` : `L ${px} ${py}`);
	}
	segments.push("Z");
	return segments.join(" ");
}

export function heartPath(cx: number, cy: number, size: number): string {
	const s = size / 50;
	return [
		`M ${r(cx)} ${r(cy + 20 * s)}`,
		`C ${r(cx)} ${r(cy + 8 * s)}, ${r(cx - 25 * s)} ${r(cy - 15 * s)}, ${r(cx - 25 * s)} ${r(cy - 15 * s)}`,
		`C ${r(cx - 55 * s)} ${r(cy - 15 * s)}, ${r(cx - 55 * s)} ${r(cy + 20 * s)}, ${r(cx - 55 * s)} ${r(cy + 20 * s)}`,
		`C ${r(cx - 55 * s)} ${r(cy + 40 * s)}, ${r(cx - 30 * s)} ${r(cy + 54 * s)}, ${r(cx)} ${r(cy + 68 * s)}`,
		`C ${r(cx + 30 * s)} ${r(cy + 54 * s)}, ${r(cx + 55 * s)} ${r(cy + 40 * s)}, ${r(cx + 55 * s)} ${r(cy + 20 * s)}`,
		`C ${r(cx + 55 * s)} ${r(cy + 20 * s)}, ${r(cx + 55 * s)} ${r(cy - 15 * s)}, ${r(cx + 25 * s)} ${r(cy - 15 * s)}`,
		`C ${r(cx + 10 * s)} ${r(cy - 15 * s)}, ${r(cx)} ${r(cy + 8 * s)}, ${r(cx)} ${r(cy + 20 * s)}`,
		"Z",
	].join(" ");
}

export function arrowPath(cx: number, cy: number, width: number, height: number): string {
	const hw = width / 2;
	const hh = height / 2;
	const shaftW = hw * 0.4;
	const headStart = hh * 0.3;
	return [
		`M ${r(cx)} ${r(cy - hh)}`,
		`L ${r(cx + hw)} ${r(cy - headStart)}`,
		`L ${r(cx + shaftW)} ${r(cy - headStart)}`,
		`L ${r(cx + shaftW)} ${r(cy + hh)}`,
		`L ${r(cx - shaftW)} ${r(cy + hh)}`,
		`L ${r(cx - shaftW)} ${r(cy - headStart)}`,
		`L ${r(cx - hw)} ${r(cy - headStart)}`,
		"Z",
	].join(" ");
}

export function diamondPath(cx: number, cy: number, width: number, height: number): string {
	const hw = width / 2;
	const hh = height / 2;
	return `M ${r(cx)} ${r(cy - hh)} L ${r(cx + hw)} ${r(cy)} L ${r(cx)} ${r(cy + hh)} L ${r(cx - hw)} ${r(cy)} Z`;
}
