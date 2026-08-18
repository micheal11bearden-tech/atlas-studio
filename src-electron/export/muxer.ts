import path from "node:path";
import fsp from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";

import { resolveFFmpeg, probeMedia, type EncodeSettings, DEFAULT_ENCODE_SETTINGS } from "../encoding/ffmpeg";
import { FfmpegFailedError, CancelledError, InvalidInputError } from "../error";

export interface MuxSegment {
	path: string;
	in_point_ms: number | null;
	out_point_ms: number | null;
}

export interface MuxTransition {
	transition_type: string;
	duration_ms: number;
	after_segment_index: number;
	expr?: string;
}

interface SegmentInfo {
	durationSec: number;
	hasAudio: boolean;
}

export interface PreRenderedOverlap {
	path: string;
	inputIndex: number;
	afterSegmentIndex: number;
	trDurSec: number;
}

function buildXfadeFilter(
	prevLabel: string,
	inputLabel: string,
	outLabel: string,
	tr: MuxTransition,
	trDur: number,
	offset: number,
): string {
	return `[${prevLabel}][${inputLabel}]xfade=transition=${tr.transition_type}:duration=${trDur.toFixed(3)}:offset=${offset.toFixed(3)}[${outLabel}]`;
}

async function probeSegments(segments: MuxSegment[]): Promise<SegmentInfo[]> {
	const infos: SegmentInfo[] = [];
	for (const seg of segments) {
		const info = await probeMedia(seg.path);
		infos.push({
			durationSec: info.duration_ms / 1000,
			hasAudio: info.has_audio,
		});
	}
	return infos;
}

async function preRenderOverlap(
	ffmpeg: string,
	segAPath: string,
	segBPath: string,
	tailStartSec: number,
	trDurSec: number,
	expr: string,
	outputPath: string,
	abortSignal: AbortSignal,
): Promise<void> {
	const filter = [
		`[0:v]trim=start=${tailStartSec.toFixed(3)},setpts=PTS-STARTPTS[a]`,
		`[1:v]trim=end=${trDurSec.toFixed(3)},setpts=PTS-STARTPTS[b]`,
		`[a][b]xfade=transition=custom:expr='${expr}':duration=${trDurSec.toFixed(3)}:offset=0[outv]`,
	].join(";\n");

	const args = [
		"-y",
		"-i", segAPath,
		"-i", segBPath,
		"-filter_complex_threads", "1",
		"-filter_complex", filter,
		"-map", "[outv]",
		"-an",
		"-c:v", "libx264", "-crf", "10", "-preset", "fast", "-pix_fmt", "yuv420p",
		"-movflags", "+faststart",
		outputPath,
	];

	await runFfmpeg(ffmpeg, args, abortSignal);
}

export function buildFilterGraph(
	n: number,
	segInfos: SegmentInfo[],
	transitions: MuxTransition[],
	overlaps: PreRenderedOverlap[],
	finalVideoLabel: string,
): string[] {
	const overlapByAfter = new Map<number, PreRenderedOverlap>();
	for (const ov of overlaps) {
		overlapByAfter.set(ov.afterSegmentIndex, ov);
	}

	const filterParts: string[] = [];

	for (let i = 0; i < n; i++) {
		filterParts.push(`[${i}:v]null[v${i}]`);
	}

	if (n > 1) {
		let prevLabel = "v0";
		let cumulativeOffset = segInfos[0].durationSec;

		for (let i = 1; i < n; i++) {
			const tr = transitions.find((t) => t.after_segment_index === i - 1);
			const outLabel = i < n - 1 ? `xf${i}` : finalVideoLabel;

			if (tr) {
				const trDur = tr.duration_ms / 1000;
				const offset = cumulativeOffset - trDur;
				const ov = overlapByAfter.get(i - 1);

				if (ov) {
					filterParts.push(
						`[${prevLabel}]setpts=PTS-STARTPTS,trim=end=${offset.toFixed(3)},setpts=PTS-STARTPTS[head_${i}]`,
					);
					filterParts.push(
						`[${ov.inputIndex}:v]null[ov_${i}]`,
					);
					filterParts.push(
						`[v${i}]trim=start=${trDur.toFixed(3)},setpts=PTS-STARTPTS[tail_${i}]`,
					);
					filterParts.push(
						`[head_${i}][ov_${i}][tail_${i}]concat=n=3:v=1:a=0[${outLabel}]`,
					);
				} else {
					filterParts.push(buildXfadeFilter(prevLabel, `v${i}`, outLabel, tr, trDur, offset));
				}

				cumulativeOffset += segInfos[i].durationSec - trDur;
			} else {
				filterParts.push(
					`[${prevLabel}][v${i}]concat=n=2:v=1:a=0[${outLabel}]`,
				);
				cumulativeOffset += segInfos[i].durationSec;
			}

			prevLabel = outLabel;
		}
	} else {
		filterParts.push(`[v0]null[${finalVideoLabel}]`);
	}

	return filterParts;
}

export async function muxSegments(
	segments: MuxSegment[],
	transitions: MuxTransition[],
	outputPath: string,
	abortSignal: AbortSignal,
	assFilePath?: string,
	encSettings?: EncodeSettings,
): Promise<void> {
	if (segments.length === 0) {
		throw new InvalidInputError("No segments to mux");
	}

	const ffmpeg = resolveFFmpeg();
	const s = encSettings ?? DEFAULT_ENCODE_SETTINGS;

	if (assFilePath) {
		await concatWithCaptions(ffmpeg, segments, transitions, outputPath, abortSignal, assFilePath, s);
	} else if (transitions.length === 0) {
		await concatCopy(ffmpeg, segments, outputPath, abortSignal);
	} else {
		await concatWithTransitions(ffmpeg, segments, transitions, outputPath, abortSignal, s);
	}
}

async function concatCopy(
	ffmpeg: string,
	segments: MuxSegment[],
	outputPath: string,
	abortSignal: AbortSignal,
): Promise<void> {
	const tempDir = path.dirname(outputPath);
	const listPath = path.join(tempDir, ".concat-list.txt");

	let listContent = "";
	for (const seg of segments) {
		const escaped = seg.path.replace(/'/g, "'\\''");
		listContent += `file '${escaped}'\n`;
		if (seg.in_point_ms != null && seg.out_point_ms != null) {
			const inS = seg.in_point_ms / 1000;
			const durS = (seg.out_point_ms - seg.in_point_ms) / 1000;
			listContent += `inpoint ${inS.toFixed(3)}\n`;
			listContent += `duration ${durS.toFixed(3)}\n`;
		}
	}

	await fsp.writeFile(listPath, listContent);

	const args = [
		"-y", "-f", "concat", "-safe", "0", "-i", listPath,
		"-c", "copy", "-movflags", "+faststart",
		outputPath,
	];

	try {
		await runFfmpeg(ffmpeg, args, abortSignal);
	} finally {
		await fsp.unlink(listPath).catch(() => {});
	}
}

async function preRenderEasedOverlaps(
	ffmpeg: string,
	segments: MuxSegment[],
	segInfos: SegmentInfo[],
	transitions: MuxTransition[],
	tempDir: string,
	abortSignal: AbortSignal,
): Promise<PreRenderedOverlap[]> {
	const easedTransitions = transitions.filter((t) => t.expr);
	if (easedTransitions.length === 0) return [];

	const n = segments.length;
	const jobs = easedTransitions.map(async (tr) => {
		const segAIdx = tr.after_segment_index;
		const segBIdx = segAIdx + 1;
		const trDurSec = tr.duration_ms / 1000;
		const tailStartSec = segInfos[segAIdx].durationSec - trDurSec;
		const ovPath = path.join(tempDir, `ov_${segAIdx}_${randomUUID().slice(0, 8)}.mp4`);

		await preRenderOverlap(
			ffmpeg,
			segments[segAIdx].path,
			segments[segBIdx].path,
			tailStartSec,
			trDurSec,
			tr.expr!,
			ovPath,
			abortSignal,
		);

		return {
			path: ovPath,
			inputIndex: n + easedTransitions.indexOf(tr),
			afterSegmentIndex: segAIdx,
			trDurSec,
		};
	});

	return Promise.all(jobs);
}

async function concatWithTransitions(
	ffmpeg: string,
	segments: MuxSegment[],
	transitions: MuxTransition[],
	outputPath: string,
	abortSignal: AbortSignal,
	s: EncodeSettings,
): Promise<void> {
	const segInfos = await probeSegments(segments);
	const tempDir = path.dirname(outputPath);
	const overlaps = await preRenderEasedOverlaps(
		ffmpeg, segments, segInfos, transitions, tempDir, abortSignal,
	);

	try {
		const args: string[] = ["-y"];

		for (const seg of segments) {
			args.push("-i", seg.path);
		}
		for (const ov of overlaps) {
			args.push("-i", ov.path);
		}

		const n = segments.length;
		const filterParts = buildFilterGraph(n, segInfos, transitions, overlaps, "outv");

		const hasAnyAudio = segInfos.some((s) => s.hasAudio);
		if (n > 1 && hasAnyAudio) {
			for (let i = 0; i < n; i++) {
				if (!segInfos[i].hasAudio) {
					const dur = segInfos[i].durationSec.toFixed(3);
					filterParts.push(
						`anullsrc=r=44100:cl=stereo,atrim=duration=${dur},asetpts=PTS-STARTPTS[sil${i}]`,
					);
				}
			}

			const audioInputs = segInfos
				.map((info, i) => (info.hasAudio ? `[${i}:a]` : `[sil${i}]`))
				.join("");
			filterParts.push(`${audioInputs}concat=n=${n}:v=0:a=1[outa]`);
		}

		const filter = filterParts.join(";\n");
		args.push("-filter_complex", filter);
		args.push("-map", "[outv]");

		if (n > 1 && hasAnyAudio) {
			args.push("-map", "[outa]");
		} else if (n === 1) {
			args.push("-map", "0:a?");
		}

		args.push("-c:v", s.codec, "-crf", String(s.crf), "-preset", s.preset, "-pix_fmt", s.pix_fmt);
		args.push("-c:a", "aac", "-b:a", "192k");
		args.push("-movflags", "+faststart");
		args.push(outputPath);

		await runFfmpeg(ffmpeg, args, abortSignal);
	} finally {
		await Promise.all(overlaps.map((ov) => fsp.unlink(ov.path).catch(() => {})));
	}
}

async function concatWithCaptions(
	ffmpeg: string,
	segments: MuxSegment[],
	transitions: MuxTransition[],
	outputPath: string,
	abortSignal: AbortSignal,
	assFilePath: string,
	s: EncodeSettings,
): Promise<void> {
	const segInfos = await probeSegments(segments);
	const tempDir = path.dirname(outputPath);
	const overlaps = await preRenderEasedOverlaps(
		ffmpeg, segments, segInfos, transitions, tempDir, abortSignal,
	);

	try {
		const args: string[] = ["-y"];

		for (const seg of segments) {
			args.push("-i", seg.path);
		}
		for (const ov of overlaps) {
			args.push("-i", ov.path);
		}

		const n = segments.length;
		const filterParts = buildFilterGraph(n, segInfos, transitions, overlaps, "precap");

		const escapedAssPath = assFilePath.replace(/\\/g, "/").replace(/:/g, "\\:");
		filterParts.push(`[precap]ass='${escapedAssPath}'[outv]`);

		const hasAnyAudio = segInfos.some((s) => s.hasAudio);
		if (n > 1 && hasAnyAudio) {
			for (let i = 0; i < n; i++) {
				if (!segInfos[i].hasAudio) {
					const dur = segInfos[i].durationSec.toFixed(3);
					filterParts.push(
						`anullsrc=r=44100:cl=stereo,atrim=duration=${dur},asetpts=PTS-STARTPTS[sil${i}]`,
					);
				}
			}

			const audioInputs = segInfos
				.map((info, i) => (info.hasAudio ? `[${i}:a]` : `[sil${i}]`))
				.join("");
			filterParts.push(`${audioInputs}concat=n=${n}:v=0:a=1[outa]`);
		}

		const filter = filterParts.join(";\n");
		args.push("-filter_complex", filter);
		args.push("-map", "[outv]");

		if (n > 1 && hasAnyAudio) {
			args.push("-map", "[outa]");
		} else if (n === 1) {
			args.push("-map", "0:a?");
		}

		args.push("-c:v", s.codec, "-crf", String(s.crf), "-preset", s.preset, "-pix_fmt", s.pix_fmt);
		args.push("-c:a", "aac", "-b:a", "192k");
		args.push("-movflags", "+faststart");
		args.push(outputPath);

		await runFfmpeg(ffmpeg, args, abortSignal);
	} finally {
		await Promise.all(overlaps.map((ov) => fsp.unlink(ov.path).catch(() => {})));
	}
}

function runFfmpeg(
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
			fsp.unlink(args[args.length - 1]).catch(() => {});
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
				const lastLines = stderr.split("\n").filter(Boolean).slice(-10).join("\n");
				reject(new FfmpegFailedError(code ?? -1, `Mux failed:\n${lastLines}`));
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
