import { describe, it, expect } from "vitest";
import { formatTimecode, parseTimecode, msToFrames, framesToMs, stepFrame, formatDuration } from "./timecode";

describe("formatTimecode", () => {
	it("formats 0ms as 00:00:00:00", () => {
		expect(formatTimecode(0, 30)).toBe("00:00:00:00");
	});

	it("formats a simple value at 30fps", () => {
		expect(formatTimecode(1000, 30)).toBe("00:00:01:00");
	});

	it("formats hours, minutes, seconds, and frames", () => {
		const ms = (1 * 3600 + 23 * 60 + 45) * 1000 + (1000 / 24) * 12;
		expect(formatTimecode(ms, 24)).toBe("01:23:45:12");
	});

	it("clamps negative ms to 0", () => {
		expect(formatTimecode(-5000, 30)).toBe("00:00:00:00");
	});

	it("handles large values", () => {
		const ms = 10 * 3600 * 1000;
		expect(formatTimecode(ms, 30)).toBe("10:00:00:00");
	});

	it("works at 60fps", () => {
		const ms = 500;
		expect(formatTimecode(ms, 60)).toBe("00:00:00:30");
	});

	it("works at 24fps", () => {
		const ms = (1000 / 24) * 5;
		expect(formatTimecode(ms, 24)).toBe("00:00:00:05");
	});
});

describe("parseTimecode", () => {
	it("parses 00:00:00:00 to 0", () => {
		expect(parseTimecode("00:00:00:00", 30)).toBe(0);
	});

	it("parses a simple timecode", () => {
		expect(parseTimecode("00:00:01:00", 30)).toBe(1000);
	});

	it("parses hours, minutes, seconds, frames at 24fps", () => {
		const result = parseTimecode("01:23:45:12", 24);
		const expected = (1 * 3600 + 23 * 60 + 45 + 12 / 24) * 1000;
		expect(result).toBeCloseTo(expected, 5);
	});

	it("returns 0 for malformed timecodes", () => {
		expect(parseTimecode("invalid", 30)).toBe(0);
		expect(parseTimecode("00:00:00", 30)).toBe(0);
		expect(parseTimecode("aa:bb:cc:dd", 30)).toBe(0);
	});
});

describe("formatTimecode / parseTimecode round-trip", () => {
	it.each([0, 1000, 5000, 60000, 3661000])("round-trips %ims at 30fps", (ms) => {
		const tc = formatTimecode(ms, 30);
		const parsed = parseTimecode(tc, 30);
		expect(parsed).toBeCloseTo(ms, 0);
	});

	it("round-trips at 24fps", () => {
		const ms = 5000;
		const tc = formatTimecode(ms, 24);
		const parsed = parseTimecode(tc, 24);
		expect(parsed).toBeCloseTo(ms, 0);
	});
});

describe("msToFrames", () => {
	it("converts 1 second to 30 frames at 30fps", () => {
		expect(msToFrames(1000, 30)).toBe(30);
	});

	it("converts 0ms to 0 frames", () => {
		expect(msToFrames(0, 60)).toBe(0);
	});

	it("rounds to nearest frame", () => {
		expect(msToFrames(500, 30)).toBe(15);
	});

	it("works at 24fps", () => {
		expect(msToFrames(2000, 24)).toBe(48);
	});
});

describe("framesToMs", () => {
	it("converts 30 frames to 1000ms at 30fps", () => {
		expect(framesToMs(30, 30)).toBe(1000);
	});

	it("converts 0 frames to 0ms", () => {
		expect(framesToMs(0, 24)).toBe(0);
	});

	it("converts 24 frames to 1000ms at 24fps", () => {
		expect(framesToMs(24, 24)).toBe(1000);
	});
});

describe("msToFrames / framesToMs round-trip", () => {
	it("round-trips at 30fps", () => {
		const frames = msToFrames(1000, 30);
		expect(framesToMs(frames, 30)).toBe(1000);
	});

	it("round-trips at 60fps", () => {
		const frames = msToFrames(2000, 60);
		expect(framesToMs(frames, 60)).toBe(2000);
	});
});

describe("stepFrame", () => {
	it("steps forward one frame at 30fps", () => {
		const result = stepFrame(1000, 30, 1);
		expect(result).toBeCloseTo(1000 + 1000 / 30, 5);
	});

	it("steps backward one frame at 30fps", () => {
		const result = stepFrame(1000, 30, -1);
		expect(result).toBeCloseTo(1000 - 1000 / 30, 5);
	});

	it("clamps to 0 when stepping backward past zero", () => {
		expect(stepFrame(0, 30, -1)).toBe(0);
		expect(stepFrame(10, 30, -1)).toBe(0);
	});

	it("steps forward from 0", () => {
		const result = stepFrame(0, 24, 1);
		expect(result).toBeCloseTo(1000 / 24, 5);
	});
});

describe("formatDuration", () => {
	it("formats 0ms", () => {
		expect(formatDuration(0)).toBe("00:00.00");
	});

	it("formats 90 seconds", () => {
		expect(formatDuration(90000)).toBe("01:30.00");
	});

	it("formats fractional seconds", () => {
		expect(formatDuration(1500)).toBe("00:01.50");
	});

	it("formats large durations", () => {
		expect(formatDuration(600000)).toBe("10:00.00");
	});
});
