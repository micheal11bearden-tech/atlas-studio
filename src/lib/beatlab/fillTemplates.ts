// ── Fill Template Library ─────────────────────────────────────
// Genre-aware curated fill templates for Beat Lab's auto-fill engine.
// Each template describes a 16-step fill pattern for one or more track roles.

// ── Types ─────────────────────────────────────────────────────

export interface FillTemplate {
	id: string;
	genre: string;            // "trap" | "house" | "breakbeat" | "lofi" | "drill" | "dnb"
	name: string;
	trackRoles: string[];     // e.g. ["kick", "snare", "hihat"]
	grids: Record<string, number[]>; // role → 16-step velocity grid (0-127)
	lengthBeats: number;      // 1, 2, or 4
}

// ── Normalisation helpers ─────────────────────────────────────

/** Lowercase and strip all non-alpha characters. */
function normalizeRole(name: string): string {
	return name.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * Returns true if the track name fuzzy-matches the template role.
 * Normalises both sides then checks mutual substring inclusion.
 * Both normalized strings must be non-empty to avoid false matches
 * (e.g. "808" normalises to "" which is a substring of everything).
 */
function roleMatches(trackName: string, role: string): boolean {
	const normTrack = normalizeRole(trackName);
	const normRole = normalizeRole(role);
	if (normTrack.length === 0 || normRole.length === 0) return false;
	return normTrack.includes(normRole) || normRole.includes(normTrack);
}

// ── matchTemplates ────────────────────────────────────────────

/**
 * Filter TEMPLATES to those that match the provided track names.
 * If `genre` is provided only templates for that genre are considered.
 * A template matches when at least one of its trackRoles fuzzy-matches
 * at least one of the supplied trackNames.
 */
export function matchTemplates(
	trackNames: string[],
	genre?: string,
): FillTemplate[] {
	if (trackNames.length === 0) return [];

	let pool = TEMPLATES;
	if (genre !== undefined) {
		pool = pool.filter((t) => t.genre === genre);
	}

	return pool.filter((template) =>
		template.trackRoles.some((role) =>
			trackNames.some((name) => roleMatches(name, role)),
		),
	);
}

// ── Template factory helpers ──────────────────────────────────

/** Build a 16-element grid from a sparse descriptor.
 *  Each entry is [stepIndex, velocity] or 0 for silence. */
function sparse(pairs: [number, number][]): number[] {
	const grid = new Array<number>(16).fill(0);
	for (const [step, vel] of pairs) {
		grid[step] = vel;
	}
	return grid;
}

/** Build an ascending velocity ramp across the given steps. */
function ramp(steps: number[], startVel: number, endVel: number): number[] {
	const grid = new Array<number>(16).fill(0);
	const count = steps.length;
	steps.forEach((step, i) => {
		const vel = Math.round(startVel + ((endVel - startVel) * i) / Math.max(count - 1, 1));
		grid[step] = Math.max(0, Math.min(127, vel));
	});
	return grid;
}

/** Build a full 16-step ramp from startVel to endVel. */
function fullRamp(startVel: number, endVel: number): number[] {
	return Array.from({ length: 16 }, (_, i) =>
		Math.round(startVel + ((endVel - startVel) * i) / 15),
	);
}

/** All 16 steps at `vel`. */
function flat(vel: number): number[] {
	return new Array<number>(16).fill(vel);
}

// ── TEMPLATES ─────────────────────────────────────────────────

export const TEMPLATES: FillTemplate[] = [

	// ── Trap ───────────────────────────────────────────────────

	{
		id: "trap-snare-roll",
		genre: "trap",
		name: "Trap Snare Roll",
		trackRoles: ["snare", "clap"],
		lengthBeats: 2,
		grids: {
			snare: ramp([8, 9, 10, 11, 12, 13, 14, 15], 40, 127),
		},
	},

	{
		id: "trap-hihat-stutter",
		genre: "trap",
		name: "Hi-Hat Stutter",
		trackRoles: ["hihat", "hat"],
		lengthBeats: 1,
		grids: {
			hihat: [
				90, 45, 90, 45,
				90, 45, 90, 45,
				110, 45, 110, 45,
				127, 60, 127, 60,
			],
		},
	},

	{
		id: "trap-808-slide",
		genre: "trap",
		name: "808 Slide",
		trackRoles: ["bass", "808"],
		lengthBeats: 2,
		grids: {
			bass: [
				0, 0, 0, 0,
				0, 0, 0, 0,
				60, 0, 70, 0,
				80, 90, 100, 120,
			],
		},
	},

	// ── House ──────────────────────────────────────────────────

	{
		id: "house-buildup",
		genre: "house",
		name: "House Buildup",
		trackRoles: ["kick", "snare", "clap"],
		lengthBeats: 4,
		grids: {
			kick: fullRamp(40, 110),
			snare: ramp([4, 8, 12, 14, 15], 50, 127),
		},
	},

	{
		id: "house-open-hat-fill",
		genre: "house",
		name: "Open Hat Fill",
		trackRoles: ["openhat", "hat"],
		lengthBeats: 2,
		grids: {
			openhat: ramp([0, 2, 4, 6, 8, 10, 12, 13, 14, 15], 30, 127),
		},
	},

	{
		id: "house-four-on-floor-drop",
		genre: "house",
		name: "Four-on-Floor Drop",
		trackRoles: ["kick"],
		lengthBeats: 4,
		grids: {
			kick: flat(0),   // silence — the drop moment
		},
	},

	// ── Lo-fi ──────────────────────────────────────────────────

	{
		id: "lofi-brush-fill",
		genre: "lofi",
		name: "Stripped Brush Fill",
		trackRoles: ["snare", "rim", "brush"],
		lengthBeats: 2,
		grids: {
			snare: sparse([
				[4, 35], [6, 28], [9, 45], [11, 30],
				[13, 55], [14, 40], [15, 70],
			]),
		},
	},

	{
		id: "lofi-ghost-shuffle",
		genre: "lofi",
		name: "Ghost Note Shuffle",
		trackRoles: ["hihat", "hat"],
		lengthBeats: 2,
		grids: {
			hihat: [
				60, 0, 30, 50,
				60, 0, 30, 50,
				70, 0, 35, 55,
				80, 0, 40, 60,
			],
		},
	},

	{
		id: "lofi-vinyl-stop",
		genre: "lofi",
		name: "Vinyl Stop",
		trackRoles: ["kick", "snare"],
		lengthBeats: 4,
		grids: {
			kick:  ramp([0, 4, 8, 12, 13, 14, 15], 100, 20),
			snare: ramp([2, 6, 10, 13, 14, 15], 90, 15),
		},
	},

	// ── Breakbeat ──────────────────────────────────────────────

	{
		id: "breakbeat-syncopated",
		genre: "breakbeat",
		name: "Syncopated Break",
		trackRoles: ["snare", "kick"],
		lengthBeats: 2,
		grids: {
			kick:  sparse([[0, 90], [3, 70], [6, 80], [10, 100], [13, 90]]),
			snare: sparse([[2, 80], [5, 90], [8, 100], [11, 80], [14, 110]]),
		},
	},

	{
		id: "breakbeat-amen-roll",
		genre: "breakbeat",
		name: "Amen-Style Roll",
		trackRoles: ["snare", "kick", "hihat"],
		lengthBeats: 2,
		grids: {
			snare: sparse([[2, 100], [3, 70], [6, 110], [9, 75], [10, 95], [14, 127]]),
			kick:  sparse([[0, 100], [4, 90], [7, 80], [12, 95]]),
		},
	},

	// ── Drill ──────────────────────────────────────────────────

	{
		id: "drill-sliding-808",
		genre: "drill",
		name: "Sliding 808",
		trackRoles: ["bass", "808"],
		lengthBeats: 2,
		grids: {
			bass: [
				100, 0, 0, 0,
				90, 0, 80, 0,
				70, 60, 50, 40,
				110, 0, 120, 127,
			],
		},
	},

	{
		id: "drill-rapid-snare",
		genre: "drill",
		name: "Rapid Snare",
		trackRoles: ["snare"],
		lengthBeats: 2,
		grids: {
			snare: [
				0, 0, 0, 0,
				0, 0, 0, 0,
				80, 90, 100, 110,
				115, 120, 125, 127,
			],
		},
	},

	{
		id: "drill-hihat",
		genre: "drill",
		name: "Drill Hi-Hat",
		trackRoles: ["hihat", "hat"],
		lengthBeats: 1,
		grids: {
			hihat: [
				90, 0, 60, 0,
				90, 60, 90, 0,
				90, 0, 60, 0,
				90, 60, 100, 0,
			],
		},
	},

	// ── DnB ────────────────────────────────────────────────────

	{
		id: "dnb-double-time",
		genre: "dnb",
		name: "Double-Time Break",
		trackRoles: ["snare", "kick"],
		lengthBeats: 2,
		grids: {
			kick:  sparse([[0, 100], [3, 80], [6, 90], [9, 85], [12, 95], [15, 70]]),
			snare: sparse([[2, 110], [5, 95], [8, 127], [11, 100], [14, 115]]),
		},
	},

	{
		id: "dnb-reese-stutter",
		genre: "dnb",
		name: "Reese Bass Stutter",
		trackRoles: ["bass", "reese"],
		lengthBeats: 2,
		grids: {
			bass: [
				100, 80, 0, 0,
				100, 80, 0, 0,
				110, 90, 70, 0,
				120, 100, 80, 60,
			],
		},
	},

	{
		id: "dnb-roller",
		genre: "dnb",
		name: "DnB Roller",
		trackRoles: ["kick", "snare", "hihat"],
		lengthBeats: 4,
		grids: {
			kick:  sparse([[0, 100], [4, 90], [8, 100], [10, 80], [12, 95]]),
			snare: sparse([[4, 110], [12, 127]]),
			hihat: fullRamp(30, 100),
		},
	},

	// ── Extra trap (brings total to 18) ────────────────────────

	{
		id: "trap-clap-buildup",
		genre: "trap",
		name: "Clap Buildup",
		trackRoles: ["clap", "snare"],
		lengthBeats: 2,
		grids: {
			clap: ramp([4, 8, 10, 12, 13, 14, 15], 50, 127),
		},
	},
];
