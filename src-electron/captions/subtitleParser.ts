export interface CaptionWord {
	text: string;
	startMs: number;
	endMs: number;
}

export interface CaptionEntry {
	id: string;
	text: string;
	startMs: number;
	endMs: number;
	words: CaptionWord[];
}

function generateId(): string {
	return crypto.randomUUID();
}

// ── SRT ────────────────────────────────────────────────────────

function parseSrtTimestamp(ts: string): number {
	const match = ts.trim().match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);
	if (!match) return 0;
	const [, h, m, s, ms] = match;
	return (
		parseInt(h, 10) * 3600000 +
		parseInt(m, 10) * 60000 +
		parseInt(s, 10) * 1000 +
		parseInt(ms, 10)
	);
}

function formatSrtTimestamp(ms: number): string {
	const totalSec = Math.floor(ms / 1000);
	const h = Math.floor(totalSec / 3600);
	const m = Math.floor((totalSec % 3600) / 60);
	const s = totalSec % 60;
	const millis = ms % 1000;
	return (
		String(h).padStart(2, "0") + ":" +
		String(m).padStart(2, "0") + ":" +
		String(s).padStart(2, "0") + "," +
		String(millis).padStart(3, "0")
	);
}

export function parseSrt(content: string): CaptionEntry[] {
	const entries: CaptionEntry[] = [];
	const blocks = content.replace(/\r\n/g, "\n").trim().split(/\n\n+/);

	for (const block of blocks) {
		const lines = block.split("\n");
		if (lines.length < 2) continue;

		const timeLine = lines.find((l) => l.includes("-->"));
		if (!timeLine) continue;

		const timeIdx = lines.indexOf(timeLine);
		const [startStr, endStr] = timeLine.split("-->");
		if (!startStr || !endStr) continue;

		const text = lines
			.slice(timeIdx + 1)
			.join("\n")
			.replace(/<[^>]+>/g, "")
			.trim();

		if (!text) continue;

		entries.push({
			id: generateId(),
			text,
			startMs: parseSrtTimestamp(startStr),
			endMs: parseSrtTimestamp(endStr),
			words: [],
		});
	}

	return entries;
}

export function toSrt(entries: CaptionEntry[]): string {
	return entries
		.map((entry, i) => {
			const start = formatSrtTimestamp(entry.startMs);
			const end = formatSrtTimestamp(entry.endMs);
			return `${i + 1}\n${start} --> ${end}\n${entry.text}`;
		})
		.join("\n\n") + "\n";
}

// ── VTT ────────────────────────────────────────────────────────

function parseVttTimestamp(ts: string): number {
	const trimmed = ts.trim();
	const match = trimmed.match(/^(?:(\d{2}):)?(\d{2}):(\d{2})\.(\d{3})$/);
	if (!match) return 0;
	const [, h, m, s, ms] = match;
	return (
		parseInt(h ?? "0", 10) * 3600000 +
		parseInt(m, 10) * 60000 +
		parseInt(s, 10) * 1000 +
		parseInt(ms, 10)
	);
}

function formatVttTimestamp(ms: number): string {
	const totalSec = Math.floor(ms / 1000);
	const h = Math.floor(totalSec / 3600);
	const m = Math.floor((totalSec % 3600) / 60);
	const s = totalSec % 60;
	const millis = ms % 1000;
	return (
		String(h).padStart(2, "0") + ":" +
		String(m).padStart(2, "0") + ":" +
		String(s).padStart(2, "0") + "." +
		String(millis).padStart(3, "0")
	);
}

export function parseVtt(content: string): CaptionEntry[] {
	const entries: CaptionEntry[] = [];
	const normalized = content.replace(/\r\n/g, "\n").trim();

	const body = normalized.replace(/^WEBVTT[^\n]*\n/, "").trim();
	const blocks = body.split(/\n\n+/);

	for (const block of blocks) {
		const lines = block.split("\n");
		const timeLine = lines.find((l) => l.includes("-->"));
		if (!timeLine) continue;

		const timeIdx = lines.indexOf(timeLine);
		const [startStr, endStr] = timeLine.split("-->");
		if (!startStr || !endStr) continue;

		const rawEnd = endStr.split(/\s/)[0];
		const text = lines
			.slice(timeIdx + 1)
			.join("\n")
			.replace(/<[^>]+>/g, "")
			.trim();

		if (!text) continue;

		entries.push({
			id: generateId(),
			text,
			startMs: parseVttTimestamp(startStr),
			endMs: parseVttTimestamp(rawEnd),
			words: [],
		});
	}

	return entries;
}

export function toVtt(entries: CaptionEntry[]): string {
	const cues = entries
		.map((entry) => {
			const start = formatVttTimestamp(entry.startMs);
			const end = formatVttTimestamp(entry.endMs);
			return `${start} --> ${end}\n${entry.text}`;
		})
		.join("\n\n");

	return `WEBVTT\n\n${cues}\n`;
}
