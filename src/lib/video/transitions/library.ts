import type { TransitionScene } from "./types";

export interface LibraryEntry {
	name: string;
	scene: TransitionScene;
	tags: string[];
	createdAt: string;
	updatedAt: string;
}

export interface ValidationResult {
	valid: boolean;
	errors: string[];
}

export function serializeTransition(scene: TransitionScene): string {
	return JSON.stringify(scene, null, "\t");
}

export function deserializeTransition(json: string): TransitionScene {
	const parsed = JSON.parse(json);
	const validation = validateTransitionScene(parsed);
	if (!validation.valid) {
		throw new Error(`Invalid transition: ${validation.errors.join(", ")}`);
	}
	return parsed as TransitionScene;
}

export function validateTransitionScene(scene: any): ValidationResult {
	const errors: string[] = [];

	if (!scene || typeof scene !== "object") {
		return { valid: false, errors: ["Scene must be an object"] };
	}

	if (!scene.id || typeof scene.id !== "string") {
		errors.push("Missing or invalid id");
	}

	if (typeof scene.durationMs !== "number" || scene.durationMs <= 0) {
		errors.push("durationMs must be a positive number");
	}

	const validReveals = ["clipB_through_mask", "clipA_through_mask", "both"];
	if (!validReveals.includes(scene.reveal)) {
		errors.push(`reveal must be one of: ${validReveals.join(", ")}`);
	}

	if (!Array.isArray(scene.nodes)) {
		errors.push("nodes must be an array");
	}

	if (!scene.metadata || typeof scene.metadata !== "object") {
		errors.push("Missing metadata");
	}

	return { valid: errors.length === 0, errors };
}

export function createLibraryEntry(
	scene: TransitionScene,
	tags: string[] = [],
): LibraryEntry {
	const now = new Date().toISOString();
	return {
		name: scene.name,
		scene,
		tags,
		createdAt: now,
		updatedAt: now,
	};
}
