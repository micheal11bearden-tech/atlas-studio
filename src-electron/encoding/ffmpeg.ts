import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import { spawn, execFile } from "node:child_process";
import which from "which";

import { FfmpegNotFoundError, FfmpegFailedError, ProbeFailedError, CancelledError } from "../error";
import { ProgressParser } from "./progress";
import type { SegmentEffects } from "./segment";

export interface MediaInfo {
	duration_ms: number;
	width: number;
	height: number;
	fps: number;
	codec: string;
	has_audio: boolean;
	audio_codec: string | null;
	file_size_bytes: number;
}

export interface EncodeSettings {
	codec: string;
	width: number;
	height: number;
	fps: number;
	crf: number;
	preset: string;
	pix_fmt: string;
}

export const DEFAULT_ENCODE_SETTINGS: EncodeSettings = {
	codec: "libx264",
	width: 1920,
	height: 1080,
	fps: 30,
	crf: 18,
	preset: "fast",
	pix_fmt: "yuv420p",
};

export function resolveFFmpeg(): string {
	const explicit = process.env.FFMPEG_BINARY;
	if (explicit && fs.existsSync(explicit)) return explicit;

	try {
		return which.sync(process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
	} catch {
		// fall through to hardcoded paths
	}

	if (process.platform === "win32") {
		const candidates = [
			"C:\\ffmpeg\\bin\\ffmpeg.exe",
			"C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe",
		];
		for (const c of candidates) {
			if (fs.existsSync(c)) return c;
		}
	}

	throw new FfmpegNotFoundError(
		"ffmpeg not found in PATH or known locations. Install from https://ffmpeg.org",
	);
}

export function resolveFFprobe(): string {
	const ffmpegPath = resolveFFmpeg();
	const dir = path.dirname(ffmpegPath);
	const name = process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
	const probe = path.join(dir, name);
	if (fs.existsSync(probe)) return probe;

	try {
		return which.sync(name);
	} catch {
		throw new FfmpegNotFoundError("ffprobe not found");
	}
}

export async function probeMedia(filePath: string): Promise<MediaInfo> {
	const ffprobe = resolveFFprobe();

	const output = await new Promise<string>((resolve, reject) => {
		execFile(
			ffprobe,
			["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", filePath],
			{ maxBuffer: 10 * 1024 * 1024 },
			(err, stdout) => {
				if (err) return reject(new ProbeFailedError(`ffprobe exited: ${err.message}`));
				resolve(stdout);
			},
		);
	});

	let json: Record<string, unknown>;
	try {
		json = JSON.parse(output);
	} catch {
		throw new ProbeFailedError("Bad JSON from ffprobe");
	}

	const streams = json.streams as Record<string, unknown>[] | undefined;
	if (!Array.isArray(streams)) throw new ProbeFailedError("No streams in ffprobe output");

	const video = streams.find((s) => s.codec_type === "video");
	const audio = streams.find((s) => s.codec_type === "audio");
	if (!video) throw new ProbeFailedError("No video stream found");

	const format = json.format as Record<string, unknown> | undefined;
	const durationS = parseFloat(String(format?.duration ?? "0"));
	const fps = parseFps(String(video.r_frame_rate ?? "30/1"));
	const fileSize = parseInt(String(format?.size ?? "0"), 10);

	return {
		duration_ms: Math.round(durationS * 1000),
		width: Number(video.width) || 1920,
		height: Number(video.height) || 1080,
		fps,
		codec: String(video.codec_name ?? "unknown"),
		has_audio: audio !== undefined,
		audio_codec: audio ? String(audio.codec_name) : null,
		file_size_bytes: fileSize,
	};
}

export async function probeAudioDuration(filePath: string): Promise<number> {
	const ffprobe = resolveFFprobe();
	const output = await new Promise<string>((resolve, reject) => {
		execFile(
			ffprobe,
			["-v", "quiet", "-print_format", "json", "-show_format", filePath],
			{ maxBuffer: 10 * 1024 * 1024 },
			(err, stdout) => {
				if (err) return reject(new ProbeFailedError(`ffprobe exited: ${err.message}`));
				resolve(stdout);
			},
		);
	});
	const json = JSON.parse(output);
	const format = json.format as Record<string, unknown> | undefined;
	return parseFloat(String(format?.duration ?? "0"));
}

function parseFps(rateStr: string): number {
	if (rateStr.includes("/")) {
		const [num, den] = rateStr.split("/");
		const n = parseFloat(num);
		const d = parseFloat(den);
		return d > 0 ? n / d : 30;
	}
	return parseFloat(rateStr) || 30;
}

export function buildEffectFilters(effects: SegmentEffects): string | null {
	const filters: string[] = [];

	const needsEq =
		Math.abs(effects.brightness - 1.0) > 0.001 ||
		Math.abs(effects.contrast - 1.0) > 0.001 ||
		Math.abs(effects.saturation - 1.0) > 0.001;

	if (needsEq) {
		filters.push(
			`eq=brightness=${(effects.brightness - 1.0).toFixed(3)}:contrast=${effects.contrast.toFixed(3)}:saturation=${effects.saturation.toFixed(3)}`,
		);
	}

	if (Math.abs(effects.speed - 1.0) > 0.001 && effects.speed > 0) {
		const pts = 1.0 / effects.speed;
		filters.push(`setpts=${pts.toFixed(6)}*PTS`);
	}

	return filters.length > 0 ? filters.join(",") : null;
}

export function buildAudioTempo(speed: number): string | null {
	if (Math.abs(speed - 1.0) <= 0.001 || speed <= 0) return null;

	let remaining = speed;
	const parts: string[] = [];
	while (remaining > 2.0) {
		parts.push("atempo=2.0");
		remaining /= 2.0;
	}
	while (remaining < 0.5) {
		parts.push("atempo=0.5");
		remaining /= 0.5;
	}
	parts.push(`atempo=${remaining.toFixed(6)}`);
	return parts.join(",");
}

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp", "bmp", "tiff", "tif"]);

function isImageFile(filePath: string): boolean {
	const ext = path.extname(filePath).toLowerCase().replace(".", "");
	return IMAGE_EXTENSIONS.has(ext);
}

export async function encodeSegment(
	source: string,
	output: string,
	inPointMs: number,
	outPointMs: number,
	effects: SegmentEffects,
	settings: EncodeSettings,
	abortSignal: AbortSignal,
	onProgress: (done: number, total: number, speed: number) => void,
): Promise<void> {
	const ffmpeg = resolveFFmpeg();
	const durationMs = outPointMs - inPointMs;
	const estimatedFrames = Math.ceil((durationMs / 1000) * settings.fps);
	const isImage = isImageFile(source);

	const args: string[] = ["-y"];

	if (isImage) {
		args.push("-loop", "1", "-i", source);
		args.push("-t", (durationMs / 1000).toFixed(3));
	} else {
		args.push("-ss", (inPointMs / 1000).toFixed(3));
		args.push("-i", source);
		args.push("-t", (durationMs / 1000).toFixed(3));
	}

	// Video filters
	const vfilters: string[] = [];
	vfilters.push(
		`scale=${settings.width}:${settings.height}:force_original_aspect_ratio=decrease,pad=${settings.width}:${settings.height}:(ow-iw)/2:(oh-ih)/2`,
	);
	vfilters.push(`fps=${settings.fps}`);
	vfilters.push(`format=${settings.pix_fmt}`);

	const effectFilter = buildEffectFilters(effects);
	if (effectFilter) vfilters.push(effectFilter);

	args.push("-vf", vfilters.join(","));

	if (!isImage) {
		const audioTempo = buildAudioTempo(effects.speed);
		if (audioTempo) args.push("-af", audioTempo);
	}

	args.push("-c:v", settings.codec);
	args.push("-crf", String(settings.crf));
	args.push("-preset", settings.preset);

	if (isImage) {
		args.push("-an");
	} else {
		args.push("-c:a", "aac", "-b:a", "192k");
	}

	args.push("-movflags", "+faststart");
	args.push("-progress", "pipe:2");
	args.push(output);

	return new Promise<void>((resolve, reject) => {
		const child = spawn(ffmpeg, args, {
			stdio: ["ignore", "ignore", "pipe"],
		});

		const parser = new ProgressParser(estimatedFrames);
		let stderrData = "";

		const onAbort = () => {
			child.kill("SIGKILL");
			fsp.unlink(output).catch(() => {});
			reject(new CancelledError());
		};

		if (abortSignal.aborted) {
			child.kill("SIGKILL");
			fsp.unlink(output).catch(() => {});
			reject(new CancelledError());
			return;
		}

		abortSignal.addEventListener("abort", onAbort, { once: true });

		child.stderr!.on("data", (chunk: Buffer) => {
			stderrData += chunk.toString();
			const lines = stderrData.split("\n");
			stderrData = lines.pop() ?? "";
			for (const line of lines) {
				const update = parser.parseLine(line);
				if (update) onProgress(update.framesDone, update.framesTotal, update.speed);
			}
		});

		child.on("close", async (code) => {
			abortSignal.removeEventListener("abort", onAbort);

			if (abortSignal.aborted) return;

			if (code !== 0) {
				await fsp.unlink(output).catch(() => {});
				reject(new FfmpegFailedError(code ?? -1, "FFmpeg encode failed"));
				return;
			}

			try {
				const stat = await fsp.stat(output);
				if (stat.size < 1024) {
					await fsp.unlink(output).catch(() => {});
					reject(new FfmpegFailedError(0, "Output file too small — likely invalid"));
					return;
				}
			} catch {
				reject(new FfmpegFailedError(0, "Output file missing after encode"));
				return;
			}

			resolve();
		});

		child.on("error", (err) => {
			abortSignal.removeEventListener("abort", onAbort);
			reject(err);
		});
	});
}
