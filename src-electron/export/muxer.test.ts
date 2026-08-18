import { describe, it, expect } from "vitest";
import { buildFilterGraph } from "./muxer";
import type { PreRenderedOverlap } from "./muxer";
import type { MuxTransition } from "./muxer";

function seg(durationSec: number, hasAudio = true) {
	return { durationSec, hasAudio };
}

describe("buildFilterGraph", () => {
	it("builds named-only transitions (no overlaps)", () => {
		const segInfos = [seg(10), seg(8), seg(6)];
		const transitions: MuxTransition[] = [
			{ transition_type: "fade", duration_ms: 1000, after_segment_index: 0 },
			{ transition_type: "wipeleft", duration_ms: 500, after_segment_index: 1 },
		];

		const parts = buildFilterGraph(3, segInfos, transitions, [], "outv");
		const filter = parts.join(";\n");

		expect(filter).toContain("xfade=transition=fade:duration=1.000:offset=9.000");
		expect(filter).toContain("xfade=transition=wipeleft:duration=0.500:offset=16.500");
		expect(filter).not.toContain("custom");
		expect(filter).not.toContain("trim");
	});

	it("substitutes trim+concat for eased transitions with pre-rendered overlaps", () => {
		const segInfos = [seg(10), seg(8)];
		const transitions: MuxTransition[] = [
			{ transition_type: "fade", duration_ms: 1000, after_segment_index: 0, expr: "A*(1-P)+B*P" },
		];
		const overlaps: PreRenderedOverlap[] = [
			{ path: "/tmp/ov.mp4", inputIndex: 2, afterSegmentIndex: 0, trDurSec: 1.0 },
		];

		const parts = buildFilterGraph(2, segInfos, transitions, overlaps, "outv");
		const filter = parts.join(";\n");

		expect(filter).not.toContain("xfade");
		expect(filter).toContain("trim=end=9.000");
		expect(filter).toContain("[2:v]null[ov_1]");
		expect(filter).toContain("trim=start=1.000");
		expect(filter).toContain("concat=n=3:v=1:a=0[outv]");
	});

	it("handles mixed named + eased transitions", () => {
		const segInfos = [seg(10), seg(8), seg(6)];
		const transitions: MuxTransition[] = [
			{ transition_type: "fade", duration_ms: 1000, after_segment_index: 0 },
			{ transition_type: "fade", duration_ms: 500, after_segment_index: 1, expr: "A*(1-P)+B*P" },
		];
		const overlaps: PreRenderedOverlap[] = [
			{ path: "/tmp/ov12.mp4", inputIndex: 3, afterSegmentIndex: 1, trDurSec: 0.5 },
		];

		const parts = buildFilterGraph(3, segInfos, transitions, overlaps, "outv");
		const filter = parts.join(";\n");

		expect(filter).toContain("xfade=transition=fade:duration=1.000:offset=9.000");
		expect(filter).toContain("[3:v]null[ov_2]");
		expect(filter).toContain("concat=n=3:v=1:a=0[outv]");
	});

	it("handles single segment (no transitions)", () => {
		const segInfos = [seg(10)];
		const parts = buildFilterGraph(1, segInfos, [], [], "outv");
		const filter = parts.join(";\n");

		expect(filter).toContain("[v0]null[outv]");
		expect(filter).not.toContain("xfade");
	});

	it("handles all-eased transitions (zero xfade in main graph)", () => {
		const segInfos = [seg(10), seg(8), seg(6)];
		const transitions: MuxTransition[] = [
			{ transition_type: "fade", duration_ms: 1000, after_segment_index: 0, expr: "A*(1-P)+B*P" },
			{ transition_type: "fade", duration_ms: 500, after_segment_index: 1, expr: "A*(1-P)+B*P" },
		];
		const overlaps: PreRenderedOverlap[] = [
			{ path: "/tmp/ov01.mp4", inputIndex: 3, afterSegmentIndex: 0, trDurSec: 1.0 },
			{ path: "/tmp/ov12.mp4", inputIndex: 4, afterSegmentIndex: 1, trDurSec: 0.5 },
		];

		const parts = buildFilterGraph(3, segInfos, transitions, overlaps, "outv");
		const filter = parts.join(";\n");

		expect(filter).not.toContain("xfade");
		expect(filter).toContain("[3:v]null[ov_1]");
		expect(filter).toContain("[4:v]null[ov_2]");
	});

	it("uses precap label for captions path", () => {
		const segInfos = [seg(10), seg(8)];
		const transitions: MuxTransition[] = [
			{ transition_type: "fade", duration_ms: 1000, after_segment_index: 0 },
		];

		const parts = buildFilterGraph(2, segInfos, transitions, [], "precap");
		const filter = parts.join(";\n");

		expect(filter).toContain("[precap]");
	});

	it("handles two segments without any transition", () => {
		const segInfos = [seg(10), seg(8)];
		const parts = buildFilterGraph(2, segInfos, [], [], "outv");
		const filter = parts.join(";\n");

		expect(filter).toContain("concat=n=2:v=1:a=0[outv]");
		expect(filter).not.toContain("xfade");
	});
});
