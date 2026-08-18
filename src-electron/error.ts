export class FfmpegNotFoundError extends Error {
	readonly name = "FfmpegNotFoundError";
	constructor(message: string) { super(message); }
}

export class FfmpegFailedError extends Error {
	readonly name = "FfmpegFailedError";
	readonly code: number;
	readonly stderr: string;
	constructor(code: number, stderr: string) {
		super(`FFmpeg failed (exit ${code}): ${stderr}`);
		this.code = code;
		this.stderr = stderr;
	}
}

export class CancelledError extends Error {
	readonly name = "CancelledError";
	constructor() { super("Encode cancelled"); }
}

export class ProbeFailedError extends Error {
	readonly name = "ProbeFailedError";
	constructor(message: string) { super(message); }
}

export class CacheError extends Error {
	readonly name = "CacheError";
	constructor(message: string) { super(message); }
}

export class InvalidInputError extends Error {
	readonly name = "InvalidInputError";
	constructor(message: string) { super(message); }
}
