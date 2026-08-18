import { BUILT_IN_PRESETS } from "./presets";

export interface ClipContext {
	durationMs: number;
	clipADuration?: number;
	clipBDuration?: number;
	mood?: "energetic" | "calm" | "dramatic" | "playful" | "cinematic";
	genre?: "music_video" | "vlog" | "commercial" | "narrative" | "social";
	tempo?: number;
}

export interface TransitionSuggestion {
	presetId: string;
	label: string;
	reason: string;
	confidence: number;
	category: string;
}

const MOOD_CATEGORIES: Record<string, string[]> = {
	energetic: ["dynamic", "3d"],
	calm: ["reveal", "directional"],
	dramatic: ["3d", "stylized"],
	playful: ["dynamic", "stylized"],
	cinematic: ["reveal", "3d"],
};

const GENRE_CATEGORIES: Record<string, string[]> = {
	music_video: ["dynamic", "3d", "stylized"],
	vlog: ["reveal", "directional"],
	commercial: ["3d", "stylized"],
	narrative: ["reveal", "directional"],
	social: ["dynamic", "stylized"],
};

const DURATION_HINTS: { maxMs: number; preferredCategories: string[] }[] = [
	{ maxMs: 400, preferredCategories: ["directional", "reveal"] },
	{ maxMs: 800, preferredCategories: ["reveal", "dynamic", "directional"] },
	{ maxMs: 1500, preferredCategories: ["3d", "dynamic", "stylized"] },
	{ maxMs: 3000, preferredCategories: ["3d", "stylized"] },
];

function scorePriority(categories: string[], presetCategory: string): number {
	const idx = categories.indexOf(presetCategory);
	if (idx === -1) return 0;
	return (categories.length - idx) / categories.length;
}

export function suggestTransitions(context: ClipContext): TransitionSuggestion[] {
	const scores = new Map<string, { score: number; reasons: string[] }>();

	for (const preset of BUILT_IN_PRESETS) {
		scores.set(preset.id, { score: 0, reasons: [] });
	}

	// Duration-based scoring
	const durationHint = DURATION_HINTS.find((h) => context.durationMs <= h.maxMs)
		?? DURATION_HINTS[DURATION_HINTS.length - 1];

	for (const preset of BUILT_IN_PRESETS) {
		const entry = scores.get(preset.id)!;
		const dScore = scorePriority(durationHint.preferredCategories, preset.category);
		if (dScore > 0) {
			entry.score += dScore * 0.4;
			entry.reasons.push("fits duration");
		}
	}

	// Mood-based scoring
	if (context.mood) {
		const moodCats = MOOD_CATEGORIES[context.mood] ?? [];
		for (const preset of BUILT_IN_PRESETS) {
			const entry = scores.get(preset.id)!;
			const mScore = scorePriority(moodCats, preset.category);
			if (mScore > 0) {
				entry.score += mScore * 0.35;
				entry.reasons.push(`matches ${context.mood} mood`);
			}
		}
	}

	// Genre-based scoring
	if (context.genre) {
		const genreCats = GENRE_CATEGORIES[context.genre] ?? [];
		for (const preset of BUILT_IN_PRESETS) {
			const entry = scores.get(preset.id)!;
			const gScore = scorePriority(genreCats, preset.category);
			if (gScore > 0) {
				entry.score += gScore * 0.25;
				entry.reasons.push(`suits ${context.genre.replace("_", " ")}`);
			}
		}
	}

	// Tempo-based boost for dynamic transitions
	if (context.tempo && context.tempo > 120) {
		for (const preset of BUILT_IN_PRESETS) {
			if (preset.category === "dynamic" || preset.category === "3d") {
				const entry = scores.get(preset.id)!;
				entry.score += 0.1;
				entry.reasons.push("matches tempo");
			}
		}
	}

	const results: TransitionSuggestion[] = [];
	for (const preset of BUILT_IN_PRESETS) {
		const entry = scores.get(preset.id)!;
		if (entry.score > 0.2) {
			results.push({
				presetId: preset.id,
				label: preset.label,
				reason: entry.reasons.slice(0, 2).join(", "),
				confidence: Math.min(1, entry.score),
				category: preset.category,
			});
		}
	}

	return results.sort((a, b) => b.confidence - a.confidence).slice(0, 8);
}
