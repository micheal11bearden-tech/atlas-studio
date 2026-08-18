import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import { spawn } from "node:child_process";
import { app } from "electron";

import { resolveFFmpeg } from "../encoding/ffmpeg";
import { CancelledError, FfmpegFailedError } from "../error";
import type { SettingsStore } from "../settings/store";
import type { CaptionEntry, CaptionWord } from "./subtitleParser";

export interface TranscriptionProgress {
	status: "extracting-audio" | "transcribing" | "done" | "error";
	message: string;
}

const WHISPER_MAX_BYTES = 25 * 1024 * 1024;

export async function transcribeVideo(
	videoPath: string,
	settings: SettingsStore,
	onProgress: (progress: TranscriptionProgress) => void,
	abortSignal: AbortSignal,
): Promise<CaptionEntry[]> {
	const { openaiApiKey } = settings.getAll();
	if (!openaiApiKey) {
		throw new Error("OpenAI API key is not configured. Set it in Settings → OpenAI API Key.");
	}

	const tempDir = path.join(app.getPath("temp"), "atlas-captions-" + Date.now());
	await fsp.mkdir(tempDir, { recursive: true });

	try {
		onProgress({ status: "extracting-audio", message: "Extracting audio from video..." });
		const audioPath = await extractAudio(videoPath, tempDir, abortSignal);

		onProgress({ status: "transcribing", message: "Sending to Whisper API..." });
		const entries = await callWhisperApi(audioPath, openaiApiKey, abortSignal);

		onProgress({ status: "done", message: `Generated ${entries.length} caption${entries.length !== 1 ? "s" : ""}` });
		return entries;
	} finally {
		await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
	}
}

async function extractAudio(
	videoPath: string,
	tempDir: string,
	abortSignal: AbortSignal,
): Promise<string> {
	const ffmpeg = resolveFFmpeg();
	const wavPath = path.join(tempDir, "audio.wav");

	await runFfmpegExtract(ffmpeg, [
		"-y", "-i", videoPath,
		"-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
		wavPath,
	], abortSignal);

	const stat = await fsp.stat(wavPath);
	if (stat.size <= WHISPER_MAX_BYTES) {
		return wavPath;
	}

	const mp3Path = path.join(tempDir, "audio.mp3");
	await runFfmpegExtract(ffmpeg, [
		"-y", "-i", videoPath,
		"-vn", "-ar", "16000", "-ac", "1", "-b:a", "64k",
		mp3Path,
	], abortSignal);

	await fsp.unlink(wavPath).catch(() => {});
	return mp3Path;
}

function runFfmpegExtract(
	ffmpeg: string,
	args: string[],
	abortSignal: AbortSignal,
): Promise<void> {
	return new Promise<void>((resolve, reject) => {
		const child = spawn(ffmpeg, args, {
			stdio: ["ignore", "ignore", "pipe"],
		});

		let stderr = "";

		const onAbort = () => {
			child.kill("SIGKILL");
			reject(new CancelledError());
		};

		if (abortSignal.aborted) {
			child.kill("SIGKILL");
			reject(new CancelledError());
			return;
		}

		abortSignal.addEventListener("abort", onAbort, { once: true });

		child.stderr!.on("data", (chunk: Buffer) => {
			stderr += chunk.toString();
		});

		child.on("close", (code) => {
			abortSignal.removeEventListener("abort", onAbort);
			if (abortSignal.aborted) return;
			if (code !== 0) {
				reject(new FfmpegFailedError(code ?? -1, "Audio extraction failed"));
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

interface WhisperWord {
	word: string;
	start: number;
	end: number;
}

interface WhisperSegment {
	start: number;
	end: number;
	text: string;
	words?: WhisperWord[];
}

interface WhisperResponse {
	text: string;
	segments: WhisperSegment[];
	words?: WhisperWord[];
}

async function callWhisperApi(
	audioPath: string,
	apiKey: string,
	abortSignal: AbortSignal,
): Promise<CaptionEntry[]> {
	const audioBuffer = await fsp.readFile(audioPath);
	const ext = path.extname(audioPath).replace(".", "");
	const mimeType = ext === "mp3" ? "audio/mpeg" : "audio/wav";
	const fileName = `audio.${ext}`;

	const formData = new FormData();
	formData.append("file", new Blob([audioBuffer], { type: mimeType }), fileName);
	formData.append("model", "whisper-1");
	formData.append("response_format", "verbose_json");
	formData.append("timestamp_granularities[]", "word");
	formData.append("timestamp_granularities[]", "segment");

	const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
		method: "POST",
		headers: {
			"Authorization": `Bearer ${apiKey}`,
		},
		body: formData,
		signal: abortSignal,
	});

	if (!response.ok) {
		const body = await response.text().catch(() => "");
		throw new Error(`Whisper API error (${response.status}): ${body}`);
	}

	const result = (await response.json()) as WhisperResponse;
	return mapWhisperToEntries(result);
}

function mapWhisperToEntries(response: WhisperResponse): CaptionEntry[] {
	const entries: CaptionEntry[] = [];

	for (const segment of response.segments) {
		const words: CaptionWord[] = (segment.words ?? []).map((w) => ({
			text: w.word.trim(),
			startMs: Math.round(w.start * 1000),
			endMs: Math.round(w.end * 1000),
		}));

		entries.push({
			id: crypto.randomUUID(),
			text: segment.text.trim(),
			startMs: Math.round(segment.start * 1000),
			endMs: Math.round(segment.end * 1000),
			words,
		});
	}

	return entries;
}
