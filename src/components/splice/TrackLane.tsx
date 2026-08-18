import type { AudioTrack, WaveformPeaks } from "../../lib/splice/types";
import { WaveformCanvas } from "./WaveformCanvas";

interface TrackLaneProps {
	track: AudioTrack;
	sampleRate: number;
	pixelsPerSecond: number;
	selectedClipId: string | null;
	getPeaks: (sourceId: string) => WaveformPeaks | null;
	onDragStart: (clipId: string, trackId: string, e: React.MouseEvent) => void;
	onSelectionDragStart: (trackId: string, e: React.MouseEvent) => void;
}

const TRACK_HEIGHT = 80;

export function TrackLane({
	track, sampleRate, pixelsPerSecond, selectedClipId,
	getPeaks, onDragStart, onSelectionDragStart,
}: TrackLaneProps) {
	return (
		<div
			className="relative border-b border-border bg-panel/30"
			style={{ height: `${TRACK_HEIGHT}px` }}
			data-track-id={track.id}
			onMouseDown={(e) => onSelectionDragStart(track.id, e)}
		>
			{track.clips.map((clip) => (
				<WaveformCanvas
					key={clip.id}
					clip={clip}
					peaks={getPeaks(clip.sourceId)}
					sampleRate={sampleRate}
					color={track.color}
					pixelsPerSecond={pixelsPerSecond}
					selected={clip.id === selectedClipId}
					onDragStart={(clipId, e) => onDragStart(clipId, track.id, e)}
				/>
			))}
		</div>
	);
}
