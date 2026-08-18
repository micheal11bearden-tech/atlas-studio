export interface TrackInstrumentConfig {
	sfChannel: number;
	sfBank: number;
	sfProgram: number;
	sfEnabled: boolean;
	synthEnabled: boolean;
	mixRatio: number;
}

const TRACK_COUNT = 16;

export class InstrumentBank {
	private configs: TrackInstrumentConfig[] = [];

	constructor() {
		for (let i = 0; i < TRACK_COUNT; i++) {
			this.configs.push({
				sfChannel: i,
				sfBank: 0,
				sfProgram: 0,
				sfEnabled: i >= 8,
				synthEnabled: i >= 8,
				mixRatio: 0.0,
			});
		}
	}

	getTrackConfig(track: number): TrackInstrumentConfig {
		return { ...this.configs[track] };
	}

	setTrackProgram(track: number, bank: number, program: number): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].sfBank = bank;
		this.configs[track].sfProgram = program;
	}

	setMixRatio(track: number, ratio: number): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].mixRatio = Math.max(0, Math.min(1, ratio));
	}

	setSfEnabled(track: number, enabled: boolean): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].sfEnabled = enabled;
	}

	setSynthEnabled(track: number, enabled: boolean): void {
		if (track < 0 || track >= TRACK_COUNT) return;
		this.configs[track].synthEnabled = enabled;
	}
}
