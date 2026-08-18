import { execFile } from "node:child_process";
import { resolveFFmpeg } from "./ffmpeg";

export interface HwEncoder {
	codec: string;
	label: string;
}

async function testEncoder(ffmpegPath: string, codec: string): Promise<boolean> {
	const nullOutput = process.platform === "win32" ? "NUL" : "/dev/null";

	return new Promise<boolean>((resolve) => {
		execFile(
			ffmpegPath,
			[
				"-f", "lavfi",
				"-i", "color=black:s=64x64:d=0.04",
				"-c:v", codec,
				"-frames:v", "1",
				"-f", "null",
				nullOutput,
			],
			{ timeout: 5000 },
			(err) => resolve(!err),
		);
	});
}

export async function detectHwEncoders(): Promise<HwEncoder[]> {
	let ffmpegPath: string;
	try {
		ffmpegPath = resolveFFmpeg();
	} catch {
		return [];
	}

	const candidates: [string, string][] = [
		["h264_nvenc", "NVIDIA NVENC"],
		["h264_qsv", "Intel Quick Sync"],
		["h264_amf", "AMD AMF"],
	];

	const available: HwEncoder[] = [];

	for (const [codec, label] of candidates) {
		if (await testEncoder(ffmpegPath, codec)) {
			available.push({ codec, label });
		}
	}

	available.push({ codec: "libx264", label: "Software (x264)" });
	return available;
}

export async function pickBestEncoder(): Promise<string> {
	const encoders = await detectHwEncoders();
	return encoders[0]?.codec ?? "libx264";
}
