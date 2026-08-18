export interface Sf2Version {
	major: number;
	minor: number;
}

export interface Sf2Preset {
	name: string;
	program: number;
	bank: number;
	bagIndex: number;
	bagCount: number;
}

export interface Sf2Instrument {
	name: string;
	bagIndex: number;
	bagCount: number;
}

export interface Sf2Zone {
	keyLo: number;
	keyHi: number;
	velLo: number;
	velHi: number;
	sampleIndex: number;
	rootKey: number;
	fineTune: number;
	attenuation: number;
	loopStart: number;
	loopEnd: number;
	sampleMode: number;
	pan: number;
	attackVolEnv: number;
	decayVolEnv: number;
	sustainVolEnv: number;
	releaseVolEnv: number;
}

export interface Sf2SampleHeader {
	name: string;
	start: number;
	end: number;
	loopStart: number;
	loopEnd: number;
	sampleRate: number;
	originalPitch: number;
	pitchCorrection: number;
	sampleType: number;
}

export interface Sf2Data {
	version: Sf2Version;
	presets: Sf2Preset[];
	instruments: Sf2Instrument[];
	instrumentZones: Sf2Zone[][];
	samples: Sf2SampleHeader[];
	sampleData: Int16Array;
}

class Reader {
	private view: DataView;
	private pos = 0;

	constructor(buffer: ArrayBuffer) {
		this.view = new DataView(buffer);
	}

	get position() { return this.pos; }
	set position(p: number) { this.pos = p; }
	get length() { return this.view.byteLength; }

	u8(): number { return this.view.getUint8(this.pos++); }
	u16(): number { const v = this.view.getUint16(this.pos, true); this.pos += 2; return v; }
	u32(): number { const v = this.view.getUint32(this.pos, true); this.pos += 4; return v; }
	i16(): number { const v = this.view.getInt16(this.pos, true); this.pos += 2; return v; }
	i8(): number { const v = this.view.getInt8(this.pos); this.pos++; return v; }

	str(len: number): string {
		let s = "";
		for (let i = 0; i < len; i++) {
			const c = this.view.getUint8(this.pos++);
			if (c !== 0) s += String.fromCharCode(c);
		}
		return s;
	}

	skip(n: number) { this.pos += n; }

	slice(start: number, end: number): ArrayBuffer {
		return this.view.buffer.slice(start, end);
	}
}

export function parseSf2(buffer: ArrayBuffer): Sf2Data {
	const r = new Reader(buffer);

	const riffTag = r.str(4);
	if (riffTag !== "RIFF") throw new Error("Not a RIFF file");
	r.u32(); // file size
	const sfbk = r.str(4);
	if (sfbk !== "sfbk") throw new Error("Not an SF2 file (missing sfbk)");

	let version: Sf2Version = { major: 2, minor: 1 };
	let sampleDataRaw: Int16Array = new Int16Array(0);
	const presets: Sf2Preset[] = [];
	const instruments: Sf2Instrument[] = [];
	const samples: Sf2SampleHeader[] = [];
	const presetBags: { genIndex: number; modIndex: number }[] = [];
	const instBags: { genIndex: number; modIndex: number }[] = [];
	const presetGens: { op: number; amount: number }[] = [];
	const instGens: { op: number; amount: number }[] = [];

	while (r.position < r.length) {
		const chunkId = r.str(4);
		const chunkSize = r.u32();
		const chunkEnd = r.position + chunkSize;

		if (chunkId === "LIST") {
			const listType = r.str(4);
			while (r.position < chunkEnd) {
				const subId = r.str(4);
				const subSize = r.u32();
				const subEnd = r.position + subSize;

				if (listType === "INFO" && subId === "ifil") {
					version = { major: r.u16(), minor: r.u16() };
				} else if (listType === "sdta" && subId === "smpl") {
					const sampleBytes = new Int16Array(buffer.slice(r.position, r.position + subSize));
					sampleDataRaw = sampleBytes;
				} else if (listType === "pdta") {
					if (subId === "phdr") {
						const count = Math.floor(subSize / 38) - 1;
						for (let i = 0; i <= count; i++) {
							const name = r.str(20);
							const program = r.u16();
							const bank = r.u16();
							const bagIndex = r.u16();
							r.skip(12);
							if (i < count) presets.push({ name, program, bank, bagIndex, bagCount: 0 });
						}
						for (let i = 0; i < presets.length - 1; i++) {
							presets[i].bagCount = presets[i + 1].bagIndex - presets[i].bagIndex;
						}
						if (presets.length > 0) {
							presets[presets.length - 1].bagCount = 1;
						}
					} else if (subId === "pbag") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							presetBags.push({ genIndex: r.u16(), modIndex: r.u16() });
						}
					} else if (subId === "pgen") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							presetGens.push({ op: r.u16(), amount: r.i16() });
						}
					} else if (subId === "inst") {
						const count = Math.floor(subSize / 22) - 1;
						for (let i = 0; i <= count; i++) {
							const name = r.str(20);
							const bagIndex = r.u16();
							if (i < count) instruments.push({ name, bagIndex, bagCount: 0 });
						}
						for (let i = 0; i < instruments.length - 1; i++) {
							instruments[i].bagCount = instruments[i + 1].bagIndex - instruments[i].bagIndex;
						}
						if (instruments.length > 0) {
							instruments[instruments.length - 1].bagCount = 1;
						}
					} else if (subId === "ibag") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							instBags.push({ genIndex: r.u16(), modIndex: r.u16() });
						}
					} else if (subId === "igen") {
						const count = Math.floor(subSize / 4);
						for (let i = 0; i < count; i++) {
							instGens.push({ op: r.u16(), amount: r.i16() });
						}
					} else if (subId === "shdr") {
						const count = Math.floor(subSize / 46) - 1;
						for (let i = 0; i <= count; i++) {
							const name = r.str(20);
							const start = r.u32();
							const end = r.u32();
							const loopStart = r.u32();
							const loopEnd = r.u32();
							const sampleRate = r.u32();
							const originalPitch = r.u8();
							const pitchCorrection = r.i8();
							r.u16(); // sampleLink
							const sampleType = r.u16();
							if (i < count) samples.push({ name, start, end, loopStart, loopEnd, sampleRate, originalPitch, pitchCorrection, sampleType });
						}
					}
				}

				r.position = subEnd;
				if (r.position % 2 !== 0 && r.position < chunkEnd) r.position++;
			}
		}

		r.position = chunkEnd;
		if (r.position % 2 !== 0 && r.position < r.length) r.position++;
	}

	// Build instrument zones from ibag + igen
	const instrumentZones: Sf2Zone[][] = [];
	for (const inst of instruments) {
		const zones: Sf2Zone[] = [];
		for (let b = inst.bagIndex; b < inst.bagIndex + inst.bagCount; b++) {
			if (b >= instBags.length) break;
			const bag = instBags[b];
			const nextBag = instBags[b + 1];
			const genEnd = nextBag ? nextBag.genIndex : instGens.length;

			const zone: Sf2Zone = {
				keyLo: 0, keyHi: 127, velLo: 0, velHi: 127,
				sampleIndex: -1, rootKey: -1, fineTune: 0,
				attenuation: 0, loopStart: 0, loopEnd: 0,
				sampleMode: 0, pan: 0,
				attackVolEnv: -12000, decayVolEnv: -12000,
				sustainVolEnv: 0, releaseVolEnv: -12000,
			};

			for (let g = bag.genIndex; g < genEnd; g++) {
				const gen = instGens[g];
				if (!gen) break;
				switch (gen.op) {
					case 43: // keyRange
						zone.keyLo = gen.amount & 0xff;
						zone.keyHi = (gen.amount >> 8) & 0xff;
						break;
					case 44: // velRange
						zone.velLo = gen.amount & 0xff;
						zone.velHi = (gen.amount >> 8) & 0xff;
						break;
					case 53: // sampleID
						zone.sampleIndex = gen.amount;
						break;
					case 58: // overridingRootKey
						zone.rootKey = gen.amount;
						break;
					case 52: // fineTune
						zone.fineTune = gen.amount;
						break;
					case 48: // initialAttenuation
						zone.attenuation = gen.amount;
						break;
					case 54: // sampleModes
						zone.sampleMode = gen.amount;
						break;
					case 17: // pan
						zone.pan = gen.amount;
						break;
					case 34: // attackVolEnv
						zone.attackVolEnv = gen.amount;
						break;
					case 36: // decayVolEnv
						zone.decayVolEnv = gen.amount;
						break;
					case 37: // sustainVolEnv
						zone.sustainVolEnv = gen.amount;
						break;
					case 38: // releaseVolEnv
						zone.releaseVolEnv = gen.amount;
						break;
				}
			}

			if (zone.sampleIndex >= 0) zones.push(zone);
		}
		instrumentZones.push(zones);
	}

	return {
		version,
		presets,
		instruments,
		instrumentZones,
		samples,
		sampleData: sampleDataRaw,
	};
}
