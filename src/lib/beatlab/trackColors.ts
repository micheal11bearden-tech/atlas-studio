// src/lib/beatlab/trackColors.ts
export const TRACK_COLORS: string[] = [
	"#e74c3c", // 0  Kick     — red
	"#e67e22", // 1  Snare    — orange
	"#f1c40f", // 2  Hi-Hat   — yellow
	"#2ecc71", // 3  Clap     — green
	"#3498db", // 4  Perc 1   — blue
	"#e91e8c", // 5  Perc 2   — pink
	"#f39c12", // 6  Perc 3   — amber
	"#1abc9c", // 7  Fill     — teal
	"#9b59b6", // 8  Bass     — purple
	"#00bcd4", // 9  Lead     — cyan
	"#ff5722", // 10 Pad      — deep orange
	"#66bb6a", // 11 Keys     — light green
	"#ab47bc", // 12 Pluck    — violet
	"#ff8a65", // 13 String   — peach
	"#4dd0e1", // 14 Bell     — light cyan
	"#78909c", // 15 Misc     — blue grey
];

export function trackColor(index: number): string {
	return TRACK_COLORS[index % TRACK_COLORS.length];
}

export function trackColorAlpha(index: number, alpha: number): string {
	const hex = trackColor(index);
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return `rgba(${r},${g},${b},${alpha})`;
}
