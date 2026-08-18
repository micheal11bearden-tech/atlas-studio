const FRAME_RE = /frame=\s*(\d+)/;
const SPEED_RE = /speed=\s*([\d.]+)x/;

export interface ProgressUpdate {
	framesDone: number;
	framesTotal: number;
	speed: number;
}

export class ProgressParser {
	private totalFrames: number;
	private lastFrame = 0;

	constructor(totalFrames: number) {
		this.totalFrames = totalFrames;
	}

	parseLine(line: string): ProgressUpdate | null {
		const frameMatch = FRAME_RE.exec(line);
		if (!frameMatch) return null;

		const frame = parseInt(frameMatch[1], 10);
		if (frame <= this.lastFrame) return null;
		this.lastFrame = frame;

		const speedMatch = SPEED_RE.exec(line);
		const speed = speedMatch ? parseFloat(speedMatch[1]) : 0;

		return { framesDone: frame, framesTotal: this.totalFrames, speed };
	}
}
