import { describe, it, expect } from "vitest";
import { TRANSITION_CATALOG, XFADE_MAP, TRANSITION_BY_TYPE } from "./transitions";
import type { TransitionType } from "../encoding/types";

describe("TRANSITION_CATALOG", () => {
	it("has no duplicate types", () => {
		const types = TRANSITION_CATALOG.map((t) => t.type);
		expect(new Set(types).size).toBe(types.length);
	});

	it("has no duplicate xfadeNames", () => {
		const names = TRANSITION_CATALOG.map((t) => t.xfadeName);
		expect(new Set(names).size).toBe(names.length);
	});

	it("maps h_slice to vdslice (horizontal rows)", () => {
		const entry = TRANSITION_BY_TYPE.get("h_slice");
		expect(entry?.xfadeName).toBe("vdslice");
	});

	it("maps v_slice to hlslice (vertical columns)", () => {
		const entry = TRANSITION_BY_TYPE.get("v_slice");
		expect(entry?.xfadeName).toBe("hlslice");
	});

	it("XFADE_MAP has an entry for every catalog type", () => {
		for (const meta of TRANSITION_CATALOG) {
			expect(XFADE_MAP[meta.type]).toBe(meta.xfadeName);
		}
	});

	it("includes all high-value transitions", () => {
		const requiredTypes: TransitionType[] = [
			"zoom_in", "squeeze_h", "squeeze_v", "hblur",
			"cover_left", "cover_right", "cover_up", "cover_down",
			"reveal_left", "reveal_right", "reveal_up", "reveal_down",
			"hl_wind", "hr_wind", "vu_wind", "vd_wind",
			"fade_fast", "fade_slow", "fade_grays",
		];
		for (const type of requiredTypes) {
			expect(TRANSITION_BY_TYPE.has(type)).toBe(true);
		}
	});
});
