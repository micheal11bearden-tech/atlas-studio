export type AutomationTarget =
	| "volume"
	| "pan"
	| "sendLevel"
	| "filterFrequency"
	| "filterResonance"
	| "delayTime"
	| "delayFeedback"
	| "reverbMix"
	| "distortionAmount"
	| "bpm";

export interface AutomationBreakpoint {
	tick: number;
	value: number;
	curve: "linear" | "exponential" | "step";
}

export interface AutomationLane {
	id: string;
	trackId: string;
	target: AutomationTarget;
	targetParam?: string;
	breakpoints: AutomationBreakpoint[];
	enabled: boolean;
	color: string;
}

export interface AutomationLaneConfig {
	trackId: string;
	target: AutomationTarget;
	targetParam?: string;
}

const LANE_COLORS = [
	"#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff",
	"#c77dff", "#ff9a3c", "#3bceac", "#ee6c4d",
];

let laneCounter = 0;

export function createAutomationLane(config: AutomationLaneConfig): AutomationLane {
	const idx = laneCounter++;
	return {
		id: `auto-${Date.now()}-${idx}`,
		trackId: config.trackId,
		target: config.target,
		targetParam: config.targetParam,
		breakpoints: [],
		enabled: true,
		color: LANE_COLORS[idx % LANE_COLORS.length],
	};
}

export function getValueAtTick(lane: AutomationLane, tick: number): number | null {
	const { breakpoints } = lane;
	if (breakpoints.length === 0) return null;

	if (tick <= breakpoints[0].tick) return breakpoints[0].value;
	if (tick >= breakpoints[breakpoints.length - 1].tick) {
		return breakpoints[breakpoints.length - 1].value;
	}

	for (let i = 0; i < breakpoints.length - 1; i++) {
		const a = breakpoints[i];
		const b = breakpoints[i + 1];
		if (tick >= a.tick && tick <= b.tick) {
			if (a.curve === "step") return a.value;
			const t = (tick - a.tick) / (b.tick - a.tick);
			if (a.curve === "exponential") {
				const minVal = Math.max(a.value, 0.001);
				const maxVal = Math.max(b.value, 0.001);
				return minVal * Math.pow(maxVal / minVal, t);
			}
			return a.value + (b.value - a.value) * t;
		}
	}

	return breakpoints[breakpoints.length - 1].value;
}

export function addBreakpoint(
	lane: AutomationLane,
	tick: number,
	value: number,
	curve: AutomationBreakpoint["curve"] = "linear",
): AutomationLane {
	const bp: AutomationBreakpoint = { tick, value, curve };
	const newBreakpoints = [...lane.breakpoints];

	const existingIdx = newBreakpoints.findIndex((b) => b.tick === tick);
	if (existingIdx !== -1) {
		newBreakpoints[existingIdx] = bp;
	} else {
		newBreakpoints.push(bp);
		newBreakpoints.sort((a, b) => a.tick - b.tick);
	}

	return { ...lane, breakpoints: newBreakpoints };
}

export function removeBreakpoint(lane: AutomationLane, tick: number): AutomationLane {
	return {
		...lane,
		breakpoints: lane.breakpoints.filter((b) => b.tick !== tick),
	};
}

export function moveBreakpoint(
	lane: AutomationLane,
	originalTick: number,
	newTick: number,
	newValue: number,
): AutomationLane {
	const newBreakpoints = lane.breakpoints
		.map((b) => b.tick === originalTick ? { ...b, tick: newTick, value: newValue } : b)
		.sort((a, b) => a.tick - b.tick);
	return { ...lane, breakpoints: newBreakpoints };
}

export const TARGET_RANGES: Record<AutomationTarget, [number, number]> = {
	volume: [0, 1],
	pan: [-1, 1],
	sendLevel: [0, 1],
	filterFrequency: [20, 20000],
	filterResonance: [0, 30],
	delayTime: [0, 1],
	delayFeedback: [0, 0.95],
	reverbMix: [0, 1],
	distortionAmount: [0, 100],
	bpm: [40, 300],
};

export const TARGET_LABELS: Record<AutomationTarget, string> = {
	volume: "Volume",
	pan: "Pan",
	sendLevel: "Send Level",
	filterFrequency: "Filter Freq",
	filterResonance: "Filter Res",
	delayTime: "Delay Time",
	delayFeedback: "Delay Feedback",
	reverbMix: "Reverb Mix",
	distortionAmount: "Distortion",
	bpm: "BPM",
};
