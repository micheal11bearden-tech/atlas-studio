import { useEncodingProgress } from "../hooks/useEncodingPipeline";

export function ClipProgressBadge({ clipId }: { clipId: string }) {
	const progress = useEncodingProgress(clipId);
	if (!progress) return null;

	if (progress.status === "done") {
		return <span className="text-[9px] text-green-400">✓</span>;
	}
	if (progress.status === "encoding") {
		const pct = progress.totalFrames > 0
			? Math.round((progress.framesEncoded / progress.totalFrames) * 100)
			: 0;
		return <span className="text-[9px] text-accent">{pct}%</span>;
	}
	if (progress.status === "queued") {
		return <span className="text-[9px] text-yellow-400">⏳</span>;
	}
	if (progress.status === "error") {
		return <span className="text-[9px] text-red-400">✗</span>;
	}
	return null;
}
