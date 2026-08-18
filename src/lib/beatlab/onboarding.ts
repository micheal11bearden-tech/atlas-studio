// ── Types ──────────────────────────────────────────────────

export interface TooltipDef {
	id: string;
	target: string;
	message: string;
	position: "top" | "bottom" | "left" | "right";
	trigger: "visible" | "first-interaction";
}

export interface LessonStep {
	highlight: string;
	message: string;
	waitFor: "click" | "action" | "next";
	action?: string;
}

export interface Lesson {
	id: string;
	title: string;
	steps: LessonStep[];
}

// ── Tooltip definitions ────────────────────────────────────

export const TOOLTIPS: TooltipDef[] = [
	{
		id: "track-source",
		target: "[data-tooltip-target='track-source']",
		message: "Pick where your sound comes from — samples, synth, or SoundFont",
		position: "bottom",
		trigger: "visible",
	},
	{
		id: "track-mode",
		target: "[data-tooltip-target='track-mode']",
		message: "Toggle between Rhythm (drum triggers) and Melody (pitched notes)",
		position: "bottom",
		trigger: "visible",
	},
	{
		id: "scene-bar",
		target: "[data-tooltip-target='scene-bar']",
		message: "Each scene is a full snapshot — build different sections here",
		position: "top",
		trigger: "first-interaction",
	},
	{
		id: "piano-roll",
		target: "[data-tooltip-target='piano-roll']",
		message: "Switch to Piano Roll for longer melodies and chords",
		position: "top",
		trigger: "first-interaction",
	},
	{
		id: "add-track",
		target: "[data-tooltip-target='add-track']",
		message: "Add more tracks with the + button",
		position: "left",
		trigger: "visible",
	},
];

// ── Lesson definitions ─────────────────────────────────────

export const LESSONS: Lesson[] = [
	{
		id: "lesson-first-beat",
		title: "Make Your First Beat",
		steps: [
			{ highlight: "[data-lesson='step-grid']", message: "Click any cell to add a hit. Try the first row — that's your kick drum.", waitFor: "action", action: "toggle-step" },
			{ highlight: "[data-lesson='step-grid']", message: "Great! Add a few more hits. Try putting snare hits on beats 2 and 4 (steps 5 and 13).", waitFor: "action", action: "toggle-step" },
			{ highlight: "[data-lesson='play-button']", message: "Press Play (or hit Space) to hear your beat!", waitFor: "click" },
			{ highlight: "[data-lesson='step-grid']", message: "Drag up on a lit step to increase its velocity — louder hits add groove.", waitFor: "action", action: "set-velocity" },
			{ highlight: "[data-lesson='bpm-control']", message: "Try changing the BPM to speed up or slow down your beat.", waitFor: "action", action: "change-bpm" },
			{ highlight: "[data-lesson='source-selector']", message: "Click SYN to switch this track to the synthesizer for a different sound.", waitFor: "click" },
		],
	},
];

// ── State management ───────────────────────────────────────

const STORAGE_KEY = "beatlab-onboarding-dismissed";
const LESSON_KEY = "beatlab-lesson-progress";

let dismissed: Set<string> = new Set();
let initialized = false;

function loadDismissed(): void {
	if (initialized) return;
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) dismissed = new Set(JSON.parse(raw));
	} catch { /* ignore */ }
	initialized = true;
}

function saveDismissed(): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify([...dismissed]));
	} catch { /* ignore */ }
}

export function isDismissed(id: string): boolean {
	loadDismissed();
	return dismissed.has(id);
}

export function dismiss(id: string): void {
	loadDismissed();
	dismissed.add(id);
	saveDismissed();
}

export function resetDismissals(): void {
	dismissed = new Set();
	initialized = true;
	try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

export function getLessonProgress(lessonId: string): number {
	try {
		const raw = localStorage.getItem(LESSON_KEY);
		if (raw) {
			const progress = JSON.parse(raw);
			return progress[lessonId] ?? 0;
		}
	} catch { /* ignore */ }
	return 0;
}

export function setLessonProgress(lessonId: string, step: number): void {
	try {
		const raw = localStorage.getItem(LESSON_KEY);
		const progress = raw ? JSON.parse(raw) : {};
		progress[lessonId] = step;
		localStorage.setItem(LESSON_KEY, JSON.stringify(progress));
	} catch { /* ignore */ }
}
