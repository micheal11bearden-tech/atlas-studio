export function formatTimecode(ms: number, fps: number): string {
	if (ms < 0) ms = 0;
	const totalSeconds = ms / 1000;
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = Math.floor(totalSeconds % 60);
	const frames = Math.floor((totalSeconds % 1) * fps);

	return (
		hours.toString().padStart(2, "0") + ":" +
		minutes.toString().padStart(2, "0") + ":" +
		seconds.toString().padStart(2, "0") + ":" +
		frames.toString().padStart(2, "0")
	);
}

export function parseTimecode(tc: string, fps: number): number {
	const parts = tc.split(":").map(Number);
	if (parts.length !== 4 || parts.some(isNaN)) return 0;
	const [hours, minutes, seconds, frames] = parts;
	return ((hours * 3600 + minutes * 60 + seconds) + frames / fps) * 1000;
}

export function msToFrames(ms: number, fps: number): number {
	return Math.round((ms / 1000) * fps);
}

export function framesToMs(frames: number, fps: number): number {
	return (frames / fps) * 1000;
}

export function stepFrame(ms: number, fps: number, direction: 1 | -1): number {
	const frameDurationMs = 1000 / fps;
	return Math.max(0, ms + direction * frameDurationMs);
}

export function formatDuration(ms: number): string {
	const totalSeconds = ms / 1000;
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${minutes.toString().padStart(2, "0")}:${seconds.toFixed(2).padStart(5, "0")}`;
}
