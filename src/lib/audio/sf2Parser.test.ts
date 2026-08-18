import { describe, it, expect } from "vitest";
import { parseSf2 } from "./sf2Parser";

function buildMinimalSf2(): ArrayBuffer {
	const encoder = new TextEncoder();

	function str(s: string): Uint8Array { return encoder.encode(s); }
	function u32(n: number): Uint8Array {
		const b = new Uint8Array(4);
		new DataView(b.buffer).setUint32(0, n, true);
		return b;
	}
	function u16(n: number): Uint8Array {
		const b = new Uint8Array(2);
		new DataView(b.buffer).setUint16(0, n, true);
		return b;
	}

	// ifil subchunk: version 2.01
	const ifil = new Uint8Array([...str("ifil"), ...u32(4), ...u16(2), ...u16(1)]);

	// INFO list
	const infoContent = new Uint8Array([...str("INFO"), ...ifil]);
	const infoList = new Uint8Array([...str("LIST"), ...u32(infoContent.length), ...infoContent]);

	// smpl subchunk (empty)
	const smpl = new Uint8Array([...str("smpl"), ...u32(0)]);
	const sdtaContent = new Uint8Array([...str("sdta"), ...smpl]);
	const sdtaList = new Uint8Array([...str("LIST"), ...u32(sdtaContent.length), ...sdtaContent]);

	// pdta subchunks — all required ones, empty
	const pdtaSubs = ["phdr", "pbag", "pmod", "pgen", "inst", "ibag", "imod", "igen", "shdr"];
	let pdtaContent = str("pdta");
	for (const name of pdtaSubs) {
		pdtaContent = new Uint8Array([...pdtaContent, ...str(name), ...u32(0)]);
	}
	const pdtaList = new Uint8Array([...str("LIST"), ...u32(pdtaContent.length), ...pdtaContent]);

	// RIFF wrapper
	const riffContent = new Uint8Array([...str("sfbk"), ...infoList, ...sdtaList, ...pdtaList]);
	const riff = new Uint8Array([...str("RIFF"), ...u32(riffContent.length), ...riffContent]);

	return riff.buffer;
}

describe("parseSf2", () => {
	it("parses a minimal SF2 file without throwing", () => {
		const data = buildMinimalSf2();
		const result = parseSf2(data);
		expect(result).toBeDefined();
		expect(result.version).toEqual({ major: 2, minor: 1 });
	});

	it("throws on non-RIFF data", () => {
		const bad = new ArrayBuffer(8);
		expect(() => parseSf2(bad)).toThrow();
	});

	it("returns empty presets/instruments for minimal file", () => {
		const data = buildMinimalSf2();
		const result = parseSf2(data);
		expect(result.presets).toHaveLength(0);
		expect(result.instruments).toHaveLength(0);
		expect(result.samples).toHaveLength(0);
	});
});
