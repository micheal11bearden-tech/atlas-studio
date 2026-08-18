import { describe, it, expect, beforeEach } from "vitest";
import {
	TOOLTIPS,
	LESSONS,
	isDismissed,
	dismiss,
	resetDismissals,
	getLessonProgress,
	setLessonProgress,
} from "./onboarding";

describe("onboarding", () => {
	beforeEach(() => {
		resetDismissals();
		localStorage.clear();
	});

	it("TOOLTIPS has at least 5 entries", () => {
		expect(TOOLTIPS.length).toBeGreaterThanOrEqual(5);
	});

	it("each tooltip has required fields", () => {
		for (const t of TOOLTIPS) {
			expect(t.id).toBeTruthy();
			expect(t.message).toBeTruthy();
			expect(t.target).toBeTruthy();
			expect(["top", "bottom", "left", "right"]).toContain(t.position);
		}
	});

	it("isDismissed returns false initially", () => {
		expect(isDismissed("track-source")).toBe(false);
	});

	it("dismiss marks tooltip as dismissed", () => {
		dismiss("track-source");
		expect(isDismissed("track-source")).toBe(true);
	});

	it("LESSONS has at least 1 entry", () => {
		expect(LESSONS.length).toBeGreaterThanOrEqual(1);
	});

	it("getLessonProgress returns 0 initially", () => {
		expect(getLessonProgress("lesson-first-beat")).toBe(0);
	});

	it("setLessonProgress persists step", () => {
		setLessonProgress("lesson-first-beat", 3);
		expect(getLessonProgress("lesson-first-beat")).toBe(3);
	});
});
