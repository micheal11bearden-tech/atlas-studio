import { describe, it, expect } from "vitest";
import { encodeWav } from "./wavEncoder";

describe("wavEncoder", () => {
	it("produces valid WAV header for empty buffer", () => {
		const samples = new Float32Array(0);
		const buf = encodeWav(samples, 44100);
		expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
		expect(buf.toString("ascii", 8, 12)).toBe("WAVE");
		expect(buf.toString("ascii", 12, 16)).toBe("fmt ");
		expect(buf.toString("ascii", 36, 40)).toBe("data");
		expect(buf.readUInt32LE(24)).toBe(44100);
		expect(buf.readUInt16LE(22)).toBe(1);
		expect(buf.readUInt16LE(32)).toBe(16);
		expect(buf.length).toBe(44);
	});

	it("encodes correct data length", () => {
		const samples = new Float32Array(100);
		const buf = encodeWav(samples, 44100);
		expect(buf.readUInt32LE(40)).toBe(200);
		expect(buf.length).toBe(44 + 200);
	});

	it("clamps values to [-1, 1]", () => {
		const samples = new Float32Array([2.0, -2.0, 0.5, -0.5]);
		const buf = encodeWav(samples, 44100);
		expect(buf.readInt16LE(44)).toBe(32767);
		expect(buf.readInt16LE(46)).toBe(-32768);
		const mid = buf.readInt16LE(48);
		expect(mid).toBeGreaterThan(16000);
		expect(mid).toBeLessThan(16500);
	});

	it("respects custom sample rate", () => {
		const samples = new Float32Array(10);
		const buf = encodeWav(samples, 22050);
		expect(buf.readUInt32LE(24)).toBe(22050);
	});
});
