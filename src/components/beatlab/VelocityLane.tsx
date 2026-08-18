import { useCallback, useRef, useState, useEffect } from "react";
import type { PianoNote } from "../../lib/audio/trackConfig";
import { trackColor, trackColorAlpha } from "../../lib/beatlab/trackColors";

interface Props {
	notes: PianoNote[];
	trackIndex: number;
	scrollX: number;
	ticksPerPixel: number;
	patternTicks: number;
	onSetVelocity: (id: string, velocity: number) => void;
	onPushUndo: () => void;
}

const LANE_HEIGHT = 56;
const PIANO_KEY_WIDTH = 40;

export function VelocityLane({ notes, trackIndex, scrollX, ticksPerPixel, patternTicks: _patternTicks, onSetVelocity, onPushUndo }: Props) {
	const dragging = useRef<string | null>(null);
	const laneRef = useRef<HTMLDivElement>(null);
	const [laneWidth, setLaneWidth] = useState(2000);

	useEffect(() => {
		const el = laneRef.current;
		if (!el) return;
		const obs = new ResizeObserver(() => setLaneWidth(el.clientWidth));
		obs.observe(el);
		return () => obs.disconnect();
	}, []);

	const pxPerTick = 1 / ticksPerPixel;
	void trackColor(trackIndex);

	const updateVelocity = useCallback((e: React.PointerEvent, noteId: string) => {
		const rect = laneRef.current?.getBoundingClientRect();
		if (!rect) return;
		const y = e.clientY - rect.top;
		const vel = Math.round(Math.max(1, Math.min(127, (1 - y / LANE_HEIGHT) * 127)));
		onSetVelocity(noteId, vel);
	}, [onSetVelocity]);

	const handlePointerDown = useCallback((e: React.PointerEvent, noteId: string) => {
		onPushUndo();
		dragging.current = noteId;
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
		updateVelocity(e, noteId);
	}, [onPushUndo, updateVelocity]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (dragging.current) updateVelocity(e, dragging.current);
	}, [updateVelocity]);

	const handlePointerUp = useCallback(() => {
		dragging.current = null;
	}, []);

	return (
		<div
			ref={laneRef}
			className="relative border-t border-border bg-card/20"
			style={{ height: LANE_HEIGHT }}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
		>
			<span className="absolute left-1 top-1 text-[8px] text-text-muted/50 uppercase">Vel</span>
			{notes.map((note) => {
				const x = PIANO_KEY_WIDTH + note.start * pxPerTick - scrollX;
				const w = Math.max(4, note.duration * pxPerTick);
				const h = (note.velocity / 127) * (LANE_HEIGHT - 4);
				const alpha = 0.4 + (note.velocity / 127) * 0.5;

				if (x + w < PIANO_KEY_WIDTH || x > laneWidth) return null;

				return (
					<div
						key={note.id}
						className="absolute bottom-0 cursor-ns-resize rounded-t-sm"
						style={{
							left: x,
							width: w,
							height: h,
							backgroundColor: trackColorAlpha(trackIndex, alpha),
						}}
						onPointerDown={(e) => handlePointerDown(e, note.id)}
					/>
				);
			})}
		</div>
	);
}
