export interface GMProgram {
	program: number;
	name: string;
	category: string;
}

const CATEGORY_RANGES: [string, number, number][] = [
	["Piano", 0, 7],
	["Chromatic Percussion", 8, 15],
	["Organ", 16, 23],
	["Guitar", 24, 31],
	["Bass", 32, 39],
	["Strings", 40, 47],
	["Ensemble", 48, 55],
	["Brass", 56, 63],
	["Reed", 64, 71],
	["Pipe", 72, 79],
	["Synth Lead", 80, 87],
	["Synth Pad", 88, 95],
	["Synth Effects", 96, 103],
	["Ethnic", 104, 111],
	["Percussive", 112, 119],
	["Sound Effects", 120, 127],
];

const GM_NAMES: string[] = [
	"Acoustic Grand Piano", "Bright Acoustic Piano", "Electric Grand Piano", "Honky-tonk Piano",
	"Electric Piano 1", "Electric Piano 2", "Harpsichord", "Clavinet",
	"Celesta", "Glockenspiel", "Music Box", "Vibraphone",
	"Marimba", "Xylophone", "Tubular Bells", "Dulcimer",
	"Drawbar Organ", "Percussive Organ", "Rock Organ", "Church Organ",
	"Reed Organ", "Accordion", "Harmonica", "Tango Accordion",
	"Nylon Guitar", "Steel Guitar", "Jazz Guitar", "Clean Electric Guitar",
	"Muted Electric Guitar", "Overdrive Guitar", "Distortion Guitar", "Guitar Harmonics",
	"Acoustic Bass", "Finger Electric Bass", "Pick Electric Bass", "Fretless Bass",
	"Slap Bass 1", "Slap Bass 2", "Synth Bass 1", "Synth Bass 2",
	"Violin", "Viola", "Cello", "Contrabass",
	"Tremolo Strings", "Pizzicato Strings", "Orchestral Harp", "Timpani",
	"String Ensemble 1", "String Ensemble 2", "Synth Strings 1", "Synth Strings 2",
	"Choir Aahs", "Voice Oohs", "Synth Voice", "Orchestra Hit",
	"Trumpet", "Trombone", "Tuba", "Muted Trumpet",
	"French Horn", "Brass Section", "Synth Brass 1", "Synth Brass 2",
	"Soprano Sax", "Alto Sax", "Tenor Sax", "Baritone Sax",
	"Oboe", "English Horn", "Bassoon", "Clarinet",
	"Piccolo", "Flute", "Recorder", "Pan Flute",
	"Blown Bottle", "Shakuhachi", "Whistle", "Ocarina",
	"Square Lead", "Sawtooth Lead", "Calliope Lead", "Chiff Lead",
	"Charang Lead", "Voice Lead", "Fifths Lead", "Bass + Lead",
	"New Age Pad", "Warm Pad", "Polysynth Pad", "Choir Pad",
	"Bowed Pad", "Metallic Pad", "Halo Pad", "Sweep Pad",
	"Rain", "Soundtrack", "Crystal", "Atmosphere",
	"Brightness", "Goblins", "Echoes", "Sci-fi",
	"Sitar", "Banjo", "Shamisen", "Koto",
	"Kalimba", "Bagpipe", "Fiddle", "Shanai",
	"Tinkle Bell", "Agogo", "Steel Drums", "Woodblock",
	"Taiko Drum", "Melodic Tom", "Synth Drum", "Reverse Cymbal",
	"Guitar Fret Noise", "Breath Noise", "Seashore", "Bird Tweet",
	"Telephone Ring", "Helicopter", "Applause", "Gunshot",
];

export function getProgram(program: number): GMProgram {
	return {
		program,
		name: GM_NAMES[program] ?? `Program ${program}`,
		category: getCategory(program),
	};
}

export function getCategory(program: number): string {
	for (const [cat, start, end] of CATEGORY_RANGES) {
		if (program >= start && program <= end) return cat;
	}
	return "Unknown";
}

export function getCategories(): string[] {
	return CATEGORY_RANGES.map(([cat]) => cat);
}

export function getProgramsByCategory(category: string): GMProgram[] {
	const range = CATEGORY_RANGES.find(([cat]) => cat === category);
	if (!range) return [];
	const [, start, end] = range;
	const result: GMProgram[] = [];
	for (let i = start; i <= end; i++) {
		result.push(getProgram(i));
	}
	return result;
}

export function getAllPrograms(): GMProgram[] {
	return GM_NAMES.map((_, i) => getProgram(i));
}
