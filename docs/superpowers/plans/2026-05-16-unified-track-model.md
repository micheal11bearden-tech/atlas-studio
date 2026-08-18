# Unified Track Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Beat Lab's fixed 16-track drum/melodic split with a dynamic unified track model where every track carries its own source (Sample/Synth/SoundFont/AI) and mode (Rhythm/Melody).

**Architecture:** New `TrackConfig` type system drives everything. A new `AudioEngine` class manages a dynamic Map of track channels (keyed by ID). The `Sequencer` iterates scene data by track ID. The existing `SynthEngine`, effects pipeline, and `SoundFontPlayer` are unchanged internally — they just get wired differently. UI components gain source/mode selectors and drag-to-reorder.

**Tech Stack:** TypeScript, React 18, Vite, Vitest (happy-dom), Web Audio API, Tailwind CSS

**Spec:** `docs/superpowers/specs/2026-05-16-unified-track-model-design.md`

---

## File Structure

### New Files
```
src/lib/audio/trackConfig.ts          — Type definitions (TrackConfig, TrackState, SampleRef, etc.)
src/lib/audio/trackConfig.test.ts     — Unit tests for factory functions and helpers
src/lib/audio/audioEngine.ts          — Dynamic channel pool AudioEngine class
src/lib/audio/audioEngine.test.ts     — Engine channel management tests
src/lib/audio/samplePlayer.ts         — SamplePlayer class (buffer playback with pitch shift)
src/lib/audio/samplePlayer.test.ts    — SamplePlayer tests
src/lib/audio/samplePresets.ts        — Kit drum sounds converted to sample preset definitions
src/lib/beatlab/scenes.ts             — Scene type, factory functions, helpers
src/lib/beatlab/scenes.test.ts        — Scene tests
src/lib/beatlab/starters.ts           — BeatStarter definitions (6 genres)
src/lib/beatlab/starters.test.ts      — Starter validation tests
src/lib/beatlab/onboarding.ts         — Tooltip/lesson definitions and localStorage state
src/lib/beatlab/onboarding.test.ts    — Onboarding state tests
src/hooks/useBeatLabV2.ts             — New main hook (replaces useBeatLab.ts)
src/components/beatlab/TrackSourceSelector.tsx  — Source toggle (SMP/SYN/SF/AI)
src/components/beatlab/TrackModeToggle.tsx      — Mode toggle (RHYTHM/MELODY)
src/components/beatlab/StarterPicker.tsx        — Genre selection modal
src/components/beatlab/OnboardingTooltip.tsx    — Tooltip popover
src/components/beatlab/LessonOverlay.tsx        — Guided lesson spotlight
src/components/beatlab/SceneBar.tsx             — Scene bank strip
src/components/beatlab/TrackList.tsx            — Draggable track list container
```

### Refactored Files
```
src/lib/audio/sequencer.ts            — Iterate by track ID, accept Scene data
src/lib/audio/sampleBank.ts           — Key by track ID instead of numeric index
src/lib/beatlab/trackColors.ts        — Export color palette (remove index-based assumptions)
src/components/beatlab/StepSequencer.tsx  — Dynamic track count, per-track mode
src/components/beatlab/TrackStrip.tsx     — Source/mode selectors, drag handle, editable name
src/components/beatlab/CenterView.tsx    — Use track.mode instead of MELODIC_TRACKS
src/components/beatlab/PianoRoll.tsx     — Accept trackId prop
src/screens/BeatLabScreen.tsx            — Wire new hook, starter flow, onboarding
```

### Deleted After Migration
```
src/lib/audio/engine.ts               — Replaced by audioEngine.ts
src/lib/audio/instrumentBank.ts       — Merged into TrackConfig
src/hooks/useBeatLab.ts               — Replaced by useBeatLabV2.ts (rename at end)
```

---

## Task 1: Core Type Definitions

**Files:**
- Create: `src/lib/audio/trackConfig.ts`
- Create: `src/lib/audio/trackConfig.test.ts`

- [ ] **Step 1: Write test for factory functions**

```ts
// src/lib/audio/trackConfig.test.ts
import { describe, it, expect } from "vitest";
import {
	createTrackConfig,
	createTrackState,
	createTrackPatternData,
	type TrackConfig,
	type TrackState,
} from "./trackConfig";

describe("trackConfig", () => {
	it("createTrackConfig produces valid defaults", () => {
		const config = createTrackConfig({ name: "Kick" });
		expect(config.id).toMatch(/^trk-/);
		expect(config.name).toBe("Kick");
		expect(config.mode).toBe("rhythm");
		expect(config.source).toBe("sample");
		expect(config.color).toBeTruthy();
	});

	it("createTrackConfig accepts overrides", () => {
		const config = createTrackConfig({
			name: "Bass",
			mode: "melody",
			source: "synth",
			color: "#ff0000",
		});
		expect(config.mode).toBe("melody");
		expect(config.source).toBe("synth");
		expect(config.color).toBe("#ff0000");
	});

	it("createTrackState wraps config with default controls", () => {
		const state = createTrackState({ name: "Lead" });
		expect(state.config.name).toBe("Lead");
		expect(state.control.volume).toBe(0.8);
		expect(state.control.pan).toBe(0);
		expect(state.control.muted).toBe(false);
		expect(state.control.solo).toBe(false);
	});

	it("createTrackPatternData produces empty arrays for given step count", () => {
		const data = createTrackPatternData(16);
		expect(data.grid).toHaveLength(16);
		expect(data.grid.every((v) => v === 0)).toBe(true);
		expect(data.noteGrid).toHaveLength(16);
		expect(data.pianoNotes).toHaveLength(0);
	});

	it("createTrackPatternData with 32 steps", () => {
		const data = createTrackPatternData(32);
		expect(data.grid).toHaveLength(32);
		expect(data.noteGrid).toHaveLength(32);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/audio/trackConfig.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement trackConfig.ts**

```ts
// src/lib/audio/trackConfig.ts
import type { SynthPatch } from "./synth";
import type { PianoNote } from "../hooks/useBeatLabV2";

// ── Types ──────────────────────────────────────────────────

export type TrackMode = "rhythm" | "melody";
export type TrackSource = "sample" | "synth" | "soundfont" | "ai";

export interface SampleRef {
	id: string;
	name: string;
	buffer: AudioBuffer | null;
	category?: string;
}

export interface SfConfig {
	bank: number;
	program: number;
	channel: number;
}

export interface AiSourceConfig {
	prompt: string;
	buffer: AudioBuffer | null;
	generatedAt?: number;
}

export interface TrackConfig {
	id: string;
	name: string;
	mode: TrackMode;
	source: TrackSource;
	color: string;
	synthPatch?: SynthPatch;
	sampleRef?: SampleRef;
	soundfontConfig?: SfConfig;
	aiConfig?: AiSourceConfig;
}

export interface TrackControl {
	volume: number;
	pan: number;
	muted: boolean;
	solo: boolean;
}

export interface TrackState {
	config: TrackConfig;
	control: TrackControl;
}

export interface TrackPatternData {
	grid: number[];
	noteGrid: number[];
	pianoNotes: PianoNote[];
}

// ── Color palette ──────────────────────────────────────────

const PALETTE = [
	"#e74c3c", "#e67e22", "#f1c40f", "#2ecc71",
	"#3498db", "#e91e8c", "#9b59b6", "#00bcd4",
	"#ff5722", "#66bb6a", "#ab47bc", "#4dd0e1",
	"#f39c12", "#1abc9c", "#ff8a65", "#78909c",
];

let colorIndex = 0;

function nextColor(): string {
	const c = PALETTE[colorIndex % PALETTE.length];
	colorIndex++;
	return c;
}

// ── Factory functions ──────────────────────────────────────

let trackCounter = 0;

export interface CreateTrackOptions {
	name: string;
	mode?: TrackMode;
	source?: TrackSource;
	color?: string;
	synthPatch?: SynthPatch;
	sampleRef?: SampleRef;
	soundfontConfig?: SfConfig;
}

export function createTrackConfig(opts: CreateTrackOptions): TrackConfig {
	return {
		id: `trk-${Date.now()}-${trackCounter++}`,
		name: opts.name,
		mode: opts.mode ?? "rhythm",
		source: opts.source ?? "sample",
		color: opts.color ?? nextColor(),
		synthPatch: opts.synthPatch,
		sampleRef: opts.sampleRef,
		soundfontConfig: opts.soundfontConfig,
	};
}

export function createTrackState(opts: CreateTrackOptions): TrackState {
	return {
		config: createTrackConfig(opts),
		control: {
			volume: 0.8,
			pan: 0,
			muted: false,
			solo: false,
		},
	};
}

export function createTrackPatternData(steps: number): TrackPatternData {
	return {
		grid: new Array(steps).fill(0),
		noteGrid: new Array(steps).fill(60),
		pianoNotes: [],
	};
}

export function resetColorIndex(): void {
	colorIndex = 0;
}
```

Note: `PianoNote` will be re-exported from the new hook. For now, define a minimal version inline or use a forward reference. We'll fix the circular import in Task 5 by moving `PianoNote` into this file.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/audio/trackConfig.test.ts`
Expected: PASS (all 5 assertions)

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/trackConfig.ts src/lib/audio/trackConfig.test.ts
git commit -m "feat(beatlab): add TrackConfig type system and factory functions"
```

---

## Task 2: Scene Type & Helpers

**Files:**
- Create: `src/lib/beatlab/scenes.ts`
- Create: `src/lib/beatlab/scenes.test.ts`

- [ ] **Step 1: Write tests for scene helpers**

```ts
// src/lib/beatlab/scenes.test.ts
import { describe, it, expect } from "vitest";
import {
	createScene,
	addTrackToScene,
	removeTrackFromScene,
	duplicateScene,
	getTrackData,
	type Scene,
} from "./scenes";

describe("scenes", () => {
	it("createScene produces empty scene with given name and steps", () => {
		const scene = createScene("Verse", 16);
		expect(scene.id).toMatch(/^scn-/);
		expect(scene.name).toBe("Verse");
		expect(scene.steps).toBe(16);
		expect(scene.trackData.size).toBe(0);
		expect(scene.trackMutes.size).toBe(0);
	});

	it("addTrackToScene inserts empty pattern data", () => {
		const scene = createScene("A", 16);
		const updated = addTrackToScene(scene, "trk-1");
		expect(updated.trackData.has("trk-1")).toBe(true);
		const data = updated.trackData.get("trk-1")!;
		expect(data.grid).toHaveLength(16);
		expect(data.noteGrid).toHaveLength(16);
		expect(data.pianoNotes).toHaveLength(0);
	});

	it("removeTrackFromScene removes track data and mute", () => {
		let scene = createScene("A", 16);
		scene = addTrackToScene(scene, "trk-1");
		scene.trackMutes.set("trk-1", true);
		const updated = removeTrackFromScene(scene, "trk-1");
		expect(updated.trackData.has("trk-1")).toBe(false);
		expect(updated.trackMutes.has("trk-1")).toBe(false);
	});

	it("duplicateScene deep-copies all data with new ID", () => {
		let scene = createScene("Original", 16);
		scene = addTrackToScene(scene, "trk-1");
		scene.trackData.get("trk-1")!.grid[0] = 100;

		const copy = duplicateScene(scene, "Copy");
		expect(copy.id).not.toBe(scene.id);
		expect(copy.name).toBe("Copy");
		expect(copy.trackData.get("trk-1")!.grid[0]).toBe(100);

		// Verify deep copy — mutation doesn't propagate
		copy.trackData.get("trk-1")!.grid[0] = 50;
		expect(scene.trackData.get("trk-1")!.grid[0]).toBe(100);
	});

	it("getTrackData returns empty data for unknown track", () => {
		const scene = createScene("A", 32);
		const data = getTrackData(scene, "nonexistent");
		expect(data.grid).toHaveLength(32);
		expect(data.grid.every((v) => v === 0)).toBe(true);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/beatlab/scenes.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement scenes.ts**

```ts
// src/lib/beatlab/scenes.ts
import { createTrackPatternData, type TrackPatternData } from "../audio/trackConfig";

// ── Types ──────────────────────────────────────────────────

export interface Scene {
	id: string;
	name: string;
	steps: 16 | 32 | 64;
	trackData: Map<string, TrackPatternData>;
	trackMutes: Map<string, boolean>;
	color: string;
}

// ── Scene colors ───────────────────────────────────────────

const SCENE_COLORS = [
	"#3498db", "#2ecc71", "#e74c3c", "#f39c12",
	"#9b59b6", "#1abc9c", "#e91e8c", "#00bcd4",
];

let sceneCounter = 0;

// ── Factory functions ──────────────────────────────────────

export function createScene(name: string, steps: 16 | 32 | 64 = 16): Scene {
	const idx = sceneCounter++;
	return {
		id: `scn-${Date.now()}-${idx}`,
		name,
		steps,
		trackData: new Map(),
		trackMutes: new Map(),
		color: SCENE_COLORS[idx % SCENE_COLORS.length],
	};
}

export function addTrackToScene(scene: Scene, trackId: string): Scene {
	const newData = new Map(scene.trackData);
	newData.set(trackId, createTrackPatternData(scene.steps));
	return { ...scene, trackData: newData };
}

export function removeTrackFromScene(scene: Scene, trackId: string): Scene {
	const newData = new Map(scene.trackData);
	const newMutes = new Map(scene.trackMutes);
	newData.delete(trackId);
	newMutes.delete(trackId);
	return { ...scene, trackData: newData, trackMutes: newMutes };
}

export function duplicateScene(scene: Scene, newName?: string): Scene {
	const newData = new Map<string, TrackPatternData>();
	for (const [id, data] of scene.trackData) {
		newData.set(id, {
			grid: [...data.grid],
			noteGrid: [...data.noteGrid],
			pianoNotes: data.pianoNotes.map((n) => ({ ...n })),
		});
	}
	return {
		id: `scn-${Date.now()}-${sceneCounter++}`,
		name: newName ?? `${scene.name} (copy)`,
		steps: scene.steps,
		trackData: newData,
		trackMutes: new Map(scene.trackMutes),
		color: scene.color,
	};
}

export function getTrackData(scene: Scene, trackId: string): TrackPatternData {
	return scene.trackData.get(trackId) ?? createTrackPatternData(scene.steps);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/beatlab/scenes.test.ts`
Expected: PASS (all 5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/scenes.ts src/lib/beatlab/scenes.test.ts
git commit -m "feat(beatlab): add Scene type system with factory and helper functions"
```

---

## Task 3: SamplePlayer Class

**Files:**
- Create: `src/lib/audio/samplePlayer.ts`
- Create: `src/lib/audio/samplePlayer.test.ts`

- [ ] **Step 1: Write tests for SamplePlayer**

```ts
// src/lib/audio/samplePlayer.test.ts
import { describe, it, expect, vi } from "vitest";
import { SamplePlayer } from "./samplePlayer";

function mockAudioContext() {
	const bufferSource: any = {
		buffer: null,
		playbackRate: { value: 1 },
		connect: vi.fn().mockReturnThis(),
		start: vi.fn(),
		stop: vi.fn(),
	};
	const gainNode: any = {
		gain: { value: 1 },
		connect: vi.fn().mockReturnThis(),
	};
	return {
		ctx: {
			currentTime: 0,
			createBufferSource: vi.fn(() => bufferSource),
			createGain: vi.fn(() => gainNode),
		} as any,
		bufferSource,
		gainNode,
	};
}

describe("SamplePlayer", () => {
	it("play does nothing when buffer is null", () => {
		const { ctx } = mockAudioContext();
		const player = new SamplePlayer(null);
		const dest = { connect: vi.fn() } as any;
		player.play(ctx, dest, 0, 1);
		expect(ctx.createBufferSource).not.toHaveBeenCalled();
	});

	it("play creates source and connects to dest", () => {
		const { ctx, bufferSource, gainNode } = mockAudioContext();
		const mockBuffer = { duration: 1 } as any;
		const player = new SamplePlayer(mockBuffer);
		const dest = {} as any;
		player.play(ctx, dest, 0.5, 0.8);
		expect(ctx.createBufferSource).toHaveBeenCalled();
		expect(bufferSource.buffer).toBe(mockBuffer);
		expect(gainNode.gain.value).toBeCloseTo(0.8);
		expect(gainNode.connect).toHaveBeenCalledWith(dest);
		expect(bufferSource.start).toHaveBeenCalledWith(0.5);
	});

	it("play applies pitch shift when note differs from root", () => {
		const { ctx, bufferSource } = mockAudioContext();
		const mockBuffer = { duration: 1 } as any;
		const player = new SamplePlayer(mockBuffer, 60);
		const dest = {} as any;
		player.play(ctx, dest, 0, 1, 72); // one octave up
		expect(bufferSource.playbackRate.value).toBeCloseTo(2.0);
	});

	it("play with no note uses original pitch", () => {
		const { ctx, bufferSource } = mockAudioContext();
		const mockBuffer = { duration: 1 } as any;
		const player = new SamplePlayer(mockBuffer, 60);
		const dest = {} as any;
		player.play(ctx, dest, 0, 1);
		expect(bufferSource.playbackRate.value).toBe(1);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/audio/samplePlayer.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement SamplePlayer**

```ts
// src/lib/audio/samplePlayer.ts

export class SamplePlayer {
	private buffer: AudioBuffer | null;
	private rootNote: number;

	constructor(buffer: AudioBuffer | null, rootNote: number = 60) {
		this.buffer = buffer;
		this.rootNote = rootNote;
	}

	setBuffer(buffer: AudioBuffer | null, rootNote?: number): void {
		this.buffer = buffer;
		if (rootNote !== undefined) this.rootNote = rootNote;
	}

	play(
		ctx: AudioContext,
		dest: AudioNode,
		time: number,
		velocity: number,
		note?: number,
	): void {
		if (!this.buffer) return;

		const src = ctx.createBufferSource();
		src.buffer = this.buffer;

		if (note !== undefined && note !== this.rootNote) {
			src.playbackRate.value = Math.pow(2, (note - this.rootNote) / 12);
		}

		const gain = ctx.createGain();
		gain.gain.value = Math.max(0, Math.min(1, velocity));

		src.connect(gain);
		gain.connect(dest);
		src.start(time);
	}

	get isLoaded(): boolean {
		return this.buffer !== null;
	}
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/audio/samplePlayer.test.ts`
Expected: PASS (all 4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/samplePlayer.ts src/lib/audio/samplePlayer.test.ts
git commit -m "feat(beatlab): add SamplePlayer class with pitch-shift support"
```

---

## Task 4: AudioEngine (Dynamic Channel Pool)

**Files:**
- Create: `src/lib/audio/audioEngine.ts`
- Create: `src/lib/audio/audioEngine.test.ts`

- [ ] **Step 1: Write tests for AudioEngine**

```ts
// src/lib/audio/audioEngine.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AudioEngine } from "./audioEngine";
import type { TrackConfig } from "./trackConfig";

function mockParam(initial = 0) {
	return {
		value: initial,
		setValueAtTime: vi.fn(),
		linearRampToValueAtTime: vi.fn(),
		exponentialRampToValueAtTime: vi.fn(),
		cancelScheduledValues: vi.fn(),
	};
}

function mockAudioContext(): any {
	return {
		currentTime: 0,
		state: "running",
		resume: vi.fn(),
		createGain: vi.fn(() => ({
			gain: mockParam(1),
			connect: vi.fn().mockReturnThis(),
			disconnect: vi.fn(),
		})),
		createStereoPanner: vi.fn(() => ({
			pan: mockParam(0),
			connect: vi.fn().mockReturnThis(),
			disconnect: vi.fn(),
		})),
	};
}

function makeConfig(overrides: Partial<TrackConfig> = {}): TrackConfig {
	return {
		id: "trk-test-1",
		name: "Test",
		mode: "rhythm",
		source: "sample",
		color: "#ff0000",
		...overrides,
	};
}

describe("AudioEngine", () => {
	let engine: AudioEngine;
	let ctx: any;

	beforeEach(() => {
		ctx = mockAudioContext();
		engine = new AudioEngine(ctx);
	});

	it("addChannel creates a new channel", () => {
		const config = makeConfig({ id: "trk-1" });
		engine.addChannel(config);
		const ch = engine.getChannel("trk-1");
		expect(ch).toBeDefined();
		expect(ch!.id).toBe("trk-1");
	});

	it("addChannel connects gain -> pan -> master", () => {
		const config = makeConfig({ id: "trk-2" });
		engine.addChannel(config);
		expect(ctx.createGain).toHaveBeenCalled();
		expect(ctx.createStereoPanner).toHaveBeenCalled();
	});

	it("removeChannel removes the channel", () => {
		const config = makeConfig({ id: "trk-3" });
		engine.addChannel(config);
		engine.removeChannel("trk-3");
		expect(engine.getChannel("trk-3")).toBeUndefined();
	});

	it("setChannelVolume updates gain value", () => {
		const config = makeConfig({ id: "trk-4" });
		engine.addChannel(config);
		engine.setChannelVolume("trk-4", 0.5);
		const ch = engine.getChannel("trk-4")!;
		expect(ch.gain.gain.value).toBe(0.5);
	});

	it("setChannelMuted sets gain to 0", () => {
		const config = makeConfig({ id: "trk-5" });
		engine.addChannel(config);
		engine.setChannelVolume("trk-5", 0.7);
		engine.setChannelMuted("trk-5", true);
		const ch = engine.getChannel("trk-5")!;
		expect(ch.gain.gain.value).toBe(0);
	});

	it("setChannelMuted false restores volume", () => {
		const config = makeConfig({ id: "trk-6" });
		engine.addChannel(config);
		engine.setChannelVolume("trk-6", 0.7);
		engine.setChannelMuted("trk-6", true);
		engine.setChannelMuted("trk-6", false);
		const ch = engine.getChannel("trk-6")!;
		expect(ch.gain.gain.value).toBe(0.7);
	});

	it("getChannel returns undefined for unknown ID", () => {
		expect(engine.getChannel("nonexistent")).toBeUndefined();
	});

	it("channelCount returns number of active channels", () => {
		engine.addChannel(makeConfig({ id: "a" }));
		engine.addChannel(makeConfig({ id: "b" }));
		expect(engine.channelCount).toBe(2);
		engine.removeChannel("a");
		expect(engine.channelCount).toBe(1);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/audio/audioEngine.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement AudioEngine**

```ts
// src/lib/audio/audioEngine.ts
import { SynthEngine, type SynthPatch } from "./synth";
import { DEFAULT_PATCH } from "./synth";
import { SamplePlayer } from "./samplePlayer";
import { createEffect, type EffectConfig, type EffectInstance } from "./effects";
import type { TrackConfig } from "./trackConfig";

// ── TrackChannel ───────────────────────────────────────────

export interface TrackChannel {
	id: string;
	gain: GainNode;
	pan: StereoPannerNode;
	volume: number;
	muted: boolean;
	effects: EffectInstance[];
	effectConfigs: EffectConfig[];
	synth: SynthEngine | null;
	samplePlayer: SamplePlayer | null;
	sfChannel: number | null;
}

// ── AudioEngine ────────────────────────────────────────────

export class AudioEngine {
	private ctx: AudioContext;
	private master: GainNode;
	private channels: Map<string, TrackChannel> = new Map();

	constructor(ctx: AudioContext, masterVolume: number = 0.8) {
		this.ctx = ctx;
		this.master = ctx.createGain();
		this.master.gain.value = masterVolume;
		this.master.connect(ctx.destination);
	}

	get context(): AudioContext {
		return this.ctx;
	}

	get masterGain(): GainNode {
		return this.master;
	}

	get channelCount(): number {
		return this.channels.size;
	}

	addChannel(config: TrackConfig): TrackChannel {
		const gain = this.ctx.createGain();
		const pan = this.ctx.createStereoPanner();
		gain.connect(pan).connect(this.master);

		let synth: SynthEngine | null = null;
		if (config.source === "synth") {
			synth = new SynthEngine(this.ctx, gain, config.synthPatch ?? { ...DEFAULT_PATCH });
		}

		let samplePlayer: SamplePlayer | null = null;
		if (config.source === "sample") {
			samplePlayer = new SamplePlayer(config.sampleRef?.buffer ?? null);
		}

		const sfChannel = config.source === "soundfont"
			? config.soundfontConfig?.channel ?? null
			: null;

		const channel: TrackChannel = {
			id: config.id,
			gain,
			pan,
			volume: 1,
			muted: false,
			effects: [],
			effectConfigs: [],
			synth,
			samplePlayer,
			sfChannel,
		};

		this.channels.set(config.id, channel);
		return channel;
	}

	removeChannel(trackId: string): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		try { ch.gain.disconnect(); } catch { /* already disconnected */ }
		try { ch.pan.disconnect(); } catch { /* already disconnected */ }
		for (const fx of ch.effects) {
			try { fx.dispose(); } catch { /* ignore */ }
		}
		if (ch.synth) ch.synth.dispose();
		this.channels.delete(trackId);
	}

	getChannel(trackId: string): TrackChannel | undefined {
		return this.channels.get(trackId);
	}

	getChannelDest(trackId: string): AudioNode {
		return this.channels.get(trackId)?.gain ?? this.master;
	}

	setChannelVolume(trackId: string, volume: number): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		ch.volume = volume;
		if (!ch.muted) ch.gain.gain.value = volume;
	}

	setChannelPan(trackId: string, pan: number): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		ch.pan.pan.value = Math.max(-1, Math.min(1, pan));
	}

	setChannelMuted(trackId: string, muted: boolean): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;
		ch.muted = muted;
		ch.gain.gain.value = muted ? 0 : ch.volume;
	}

	setMasterVolume(volume: number): void {
		this.master.gain.value = Math.max(0, Math.min(1, volume));
	}

	setChannelEffects(trackId: string, configs: EffectConfig[]): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;

		for (const fx of ch.effects) {
			try { fx.dispose(); } catch { /* ignore */ }
		}

		const newEffects: EffectInstance[] = [];
		for (const config of configs) {
			if (config.enabled) {
				newEffects.push(createEffect(this.ctx, config));
			}
		}

		ch.effects = newEffects;
		ch.effectConfigs = configs;
		this.rebuildChain(ch);
	}

	updateChannelSource(trackId: string, config: TrackConfig): void {
		const ch = this.channels.get(trackId);
		if (!ch) return;

		if (config.source === "synth") {
			if (!ch.synth) {
				ch.synth = new SynthEngine(this.ctx, ch.gain, config.synthPatch ?? { ...DEFAULT_PATCH });
			} else {
				ch.synth.setPatch(config.synthPatch ?? { ...DEFAULT_PATCH });
			}
		}
		if (config.source === "sample") {
			if (!ch.samplePlayer) {
				ch.samplePlayer = new SamplePlayer(config.sampleRef?.buffer ?? null);
			} else {
				ch.samplePlayer.setBuffer(config.sampleRef?.buffer ?? null);
			}
		}
		if (config.source === "soundfont") {
			ch.sfChannel = config.soundfontConfig?.channel ?? null;
		}
	}

	dispose(): void {
		for (const [id] of this.channels) {
			this.removeChannel(id);
		}
		try { this.master.disconnect(); } catch { /* ignore */ }
	}

	private rebuildChain(ch: TrackChannel): void {
		try { ch.gain.disconnect(); } catch { /* ignore */ }
		try { ch.pan.disconnect(); } catch { /* ignore */ }

		if (ch.effects.length === 0) {
			ch.gain.connect(ch.pan).connect(this.master);
			return;
		}

		ch.gain.connect(ch.effects[0].input);
		for (let i = 0; i < ch.effects.length - 1; i++) {
			ch.effects[i].output.connect(ch.effects[i + 1].input);
		}
		ch.effects[ch.effects.length - 1].output.connect(ch.pan);
		ch.pan.connect(this.master);
	}
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/audio/audioEngine.test.ts`
Expected: PASS (all 8 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/audioEngine.ts src/lib/audio/audioEngine.test.ts
git commit -m "feat(beatlab): add dynamic AudioEngine with channel pool"
```

---

## Task 5: Refactor Sequencer to ID-Based Iteration

**Files:**
- Modify: `src/lib/audio/sequencer.ts`
- The existing `sequencer.ts` tests (if any) should still pass; the public API changes.

- [ ] **Step 1: Write test for new sequencer Scene interface**

Create a new test file for the refactored sequencer:

```ts
// src/lib/audio/sequencerV2.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SequencerV2 } from "./sequencer";
import type { Scene } from "../beatlab/scenes";
import type { TrackPatternData } from "./trackConfig";

// Mock triggerTrack to avoid Web Audio
vi.mock("./audioEngine", () => ({
	triggerTrack: vi.fn(),
}));

describe("SequencerV2", () => {
	it("accepts a Scene with Map-based track data", () => {
		const trackData = new Map<string, TrackPatternData>();
		trackData.set("trk-1", {
			grid: [100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0, 100, 0, 0, 0],
			noteGrid: new Array(16).fill(60),
			pianoNotes: [],
		});

		const scene: Scene = {
			id: "scn-1",
			name: "Test",
			steps: 16,
			trackData,
			trackMutes: new Map(),
			color: "#3498db",
		};

		const seq = new SequencerV2();
		seq.setScene(scene);
		expect(seq.steps).toBe(16);
	});

	it("setMutedTracks accepts Set of track IDs", () => {
		const seq = new SequencerV2();
		seq.setMutedTracks(new Set(["trk-1", "trk-3"]));
		expect(seq.isTrackMuted("trk-1")).toBe(true);
		expect(seq.isTrackMuted("trk-2")).toBe(false);
	});

	it("step property starts at -1 when stopped", () => {
		const seq = new SequencerV2();
		expect(seq.step).toBe(-1);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/audio/sequencerV2.test.ts`
Expected: FAIL — `SequencerV2` not exported from sequencer

- [ ] **Step 3: Rewrite sequencer.ts with ID-based iteration**

Rewrite `src/lib/audio/sequencer.ts` — keep the scheduling algorithm intact but change data access to use Scene + track IDs:

```ts
// src/lib/audio/sequencer.ts
import type { Scene } from "../beatlab/scenes";
import type { TrackPatternData } from "./trackConfig";
import { tickToSeconds, PPQ } from "./ticks";

export interface PianoNote {
	id: string;
	pitch: number;
	start: number;
	duration: number;
	velocity: number;
	glide?: boolean;
}

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;

export type StepListener = (step: number) => void;
export type TriggerFn = (trackId: string, time: number, velocity: number, note?: number, duration?: number) => void;

export class SequencerV2 {
	private _bpm = 128;
	private _swing = 50;
	private _scene: Scene | null = null;
	private _mutedTracks: Set<string> = new Set();
	private _scheduledNoteIds: Set<string> = new Set();
	private _playing = false;
	private _step = -1;
	private _nextTime = 0;
	private _timer: ReturnType<typeof setInterval> | null = null;
	private _listeners: StepListener[] = [];
	private _lastStepTime = 0;
	private _triggerFn: TriggerFn | null = null;
	private _ctx: AudioContext | null = null;

	get bpm() { return this._bpm; }
	set bpm(v: number) { this._bpm = Math.max(40, Math.min(300, v)); }

	get swing() { return this._swing; }
	set swing(v: number) { this._swing = Math.max(0, Math.min(100, v)); }

	get steps(): number { return this._scene?.steps ?? 16; }
	get playing() { return this._playing; }
	get step() { return this._step; }

	setContext(ctx: AudioContext): void {
		this._ctx = ctx;
	}

	setTriggerFn(fn: TriggerFn): void {
		this._triggerFn = fn;
	}

	setScene(scene: Scene): void {
		this._scene = scene;
	}

	setMutedTracks(muted: Set<string>): void {
		this._mutedTracks = muted;
	}

	isTrackMuted(trackId: string): boolean {
		return this._mutedTracks.has(trackId);
	}

	onStep(fn: StepListener): () => void {
		this._listeners.push(fn);
		return () => {
			this._listeners = this._listeners.filter((l) => l !== fn);
		};
	}

	play(): void {
		if (this._playing || !this._ctx) return;
		this._playing = true;
		this._step = 0;
		this._nextTime = this._ctx.currentTime + 0.05;
		this._scheduledNoteIds.clear();
		this._timer = setInterval(() => this.tick(), LOOKAHEAD_MS);
	}

	stop(): void {
		this._playing = false;
		this._step = -1;
		this._scheduledNoteIds.clear();
		if (this._timer !== null) {
			clearInterval(this._timer);
			this._timer = null;
		}
		this.emit(-1);
	}

	dispose(): void {
		this.stop();
		this._listeners = [];
	}

	getCurrentTickContinuous(): number {
		if (!this._playing || this._step < 0 || !this._ctx) return -1;
		const steps = this.steps;
		const ticksPerStepVal = (PPQ * 4) / steps;
		const stepDurationSec = (60 / this._bpm) / 4;
		const elapsed = Math.max(0, this._ctx.currentTime - this._lastStepTime);
		const fractionalSteps = elapsed / stepDurationSec;
		return (this._step + fractionalSteps) * ticksPerStepVal;
	}

	private tick(): void {
		if (!this._ctx || !this._scene) return;
		const ctx = this._ctx;

		while (this._nextTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
			const step = this._step;

			// Trigger step grid notes
			for (const [trackId, trackData] of this._scene.trackData) {
				if (this._mutedTracks.has(trackId)) continue;
				const vel = trackData.grid[step] ?? 0;
				if (vel > 0) {
					const note = trackData.noteGrid?.[step];
					this._triggerFn?.(trackId, this._nextTime, vel / 127, note || undefined);
				}
			}

			// Schedule piano roll notes
			const bpmNow = this._bpm;
			for (const [trackId, trackData] of this._scene.trackData) {
				if (this._mutedTracks.has(trackId)) continue;
				for (const note of trackData.pianoNotes) {
					if (this._scheduledNoteIds.has(note.id)) continue;
					const noteTimeSec = tickToSeconds(note.start, bpmNow);
					const patternStartTime = this._nextTime - (this._step * (60 / bpmNow) / 4);
					const absTime = patternStartTime + noteTimeSec;
					if (absTime >= ctx.currentTime && absTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
						const durSec = tickToSeconds(note.duration, bpmNow);
						this._triggerFn?.(trackId, absTime, note.velocity / 127, note.pitch, durSec);
						this._scheduledNoteIds.add(note.id);
					}
				}
			}

			const delay = Math.max(0, (this._nextTime - ctx.currentTime) * 1000);
			setTimeout(() => this.emit(step), delay);
			this._lastStepTime = this._nextTime;
			this.advance();
		}
	}

	private advance(): void {
		const baseStep = (60 / this._bpm) / 4;
		const steps = this.steps;
		const nextStep = (this._step + 1) % steps;

		let swingOffset = 0;
		if (nextStep % 2 === 1) {
			swingOffset = (this._swing - 50) / 50 * baseStep * 0.5;
		}

		this._nextTime += baseStep + swingOffset;
		this._step = nextStep;

		// Reset scheduled notes on loop restart
		if (this._step === 0) {
			this._scheduledNoteIds.clear();
		}
	}

	private emit(step: number): void {
		for (const fn of this._listeners) fn(step);
	}
}

// ── Singleton ──────────────────────────────────────────────

let instance: SequencerV2 | null = null;

export function getSequencer(): SequencerV2 | null {
	return instance;
}

export function setSequencerInstance(seq: SequencerV2): void {
	instance = seq;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/audio/sequencerV2.test.ts`
Expected: PASS (all 3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/sequencer.ts src/lib/audio/sequencerV2.test.ts
git commit -m "feat(beatlab): rewrite Sequencer to iterate by track ID over Scene data"
```

---

## Task 6: Sample Presets (Kit Conversion)

**Files:**
- Create: `src/lib/audio/samplePresets.ts`
- Create: `src/lib/audio/samplePresets.test.ts`

- [ ] **Step 1: Write tests for sample presets**

```ts
// src/lib/audio/samplePresets.test.ts
import { describe, it, expect } from "vitest";
import {
	DRUM_PRESETS,
	getPresetsByKit,
	getPresetByName,
	KIT_NAMES,
} from "./samplePresets";

describe("samplePresets", () => {
	it("exports all 5 kit names", () => {
		expect(KIT_NAMES).toEqual(["808", "Trap", "Lo-Fi", "Acoustic", "Electronic"]);
	});

	it("each kit has 8 drum presets", () => {
		for (const kit of KIT_NAMES) {
			const presets = getPresetsByKit(kit);
			expect(presets.length).toBe(8);
		}
	});

	it("each preset has id, name, kit, category, and synthRecipe", () => {
		const presets = getPresetsByKit("808");
		for (const p of presets) {
			expect(p.id).toBeTruthy();
			expect(p.name).toBeTruthy();
			expect(p.kit).toBe("808");
			expect(p.category).toBeTruthy();
			expect(p.synthRecipe).toBeDefined();
		}
	});

	it("getPresetByName finds a preset", () => {
		const preset = getPresetByName("808 Kick");
		expect(preset).toBeDefined();
		expect(preset!.kit).toBe("808");
		expect(preset!.category).toBe("kick");
	});

	it("getPresetByName returns undefined for unknown", () => {
		expect(getPresetByName("Nonexistent")).toBeUndefined();
	});

	it("total presets = 5 kits × 8 = 40", () => {
		expect(DRUM_PRESETS.length).toBe(40);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/audio/samplePresets.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement samplePresets.ts**

Convert the existing kit drum sounds into a preset registry. Each preset stores its oscillator recipe as a `synthRecipe` function (same signature as the old `SoundFn`):

```ts
// src/lib/audio/samplePresets.ts

type SoundFn = (ctx: AudioContext, dest: AudioNode, time: number, vel: number, note?: number) => void;

export interface DrumPreset {
	id: string;
	name: string;
	kit: string;
	category: string;
	synthRecipe: SoundFn;
}

export const KIT_NAMES = ["808", "Trap", "Lo-Fi", "Acoustic", "Electronic"] as const;
export type KitName = (typeof KIT_NAMES)[number];

// ── Shared utilities ───────────────────────────────────────

let noiseBuffer: AudioBuffer | null = null;

function noise(ctx: AudioContext): AudioBufferSourceNode {
	if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
		const len = ctx.sampleRate * 2;
		noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
		const d = noiseBuffer.getChannelData(0);
		for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
	}
	const src = ctx.createBufferSource();
	src.buffer = noiseBuffer;
	return src;
}

function oscHit(wave: OscillatorType, startFreq: number, endFreq: number, freqRamp: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = wave;
		osc.frequency.setValueAtTime(startFreq, time);
		osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), time + freqRamp);
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		osc.connect(g).connect(dest);
		osc.start(time);
		osc.stop(time + decay + 0.01);
	};
}

function noiseHit(filterType: BiquadFilterType, freq: number, q: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		const n = noise(ctx);
		const f = ctx.createBiquadFilter();
		f.type = filterType;
		f.frequency.value = freq;
		f.Q.value = q;
		const g = ctx.createGain();
		g.gain.setValueAtTime(baseGain * vel, time);
		g.gain.exponentialRampToValueAtTime(0.001, time + decay);
		n.connect(f).connect(g).connect(dest);
		n.start(time);
		n.stop(time + decay + 0.01);
	};
}

function layered(a: SoundFn, b: SoundFn): SoundFn {
	return (ctx, dest, time, vel) => { a(ctx, dest, time, vel); b(ctx, dest, time, vel); };
}

function claps(count: number, spacing: number, filterFreq: number, q: number, decay: number, baseGain: number): SoundFn {
	return (ctx, dest, time, vel) => {
		for (let i = 0; i < count; i++) {
			const t = time + i * spacing;
			const n = noise(ctx);
			const f = ctx.createBiquadFilter();
			f.type = "bandpass";
			f.frequency.value = filterFreq;
			f.Q.value = q;
			const g = ctx.createGain();
			g.gain.setValueAtTime(baseGain * vel, t);
			g.gain.exponentialRampToValueAtTime(0.001, t + decay);
			n.connect(f).connect(g).connect(dest);
			n.start(t);
			n.stop(t + decay + 0.01);
		}
	};
}

// ── Kit definitions ────────────────────────────────────────

const CATEGORIES = ["kick", "snare", "hihat", "clap", "tom", "crash", "ride", "perc"];

function buildKit(kitName: string, sounds: SoundFn[]): DrumPreset[] {
	return sounds.slice(0, 8).map((recipe, i) => ({
		id: `${kitName.toLowerCase()}-${CATEGORIES[i]}`,
		name: `${kitName} ${CATEGORIES[i].charAt(0).toUpperCase() + CATEGORIES[i].slice(1)}`,
		kit: kitName,
		category: CATEGORIES[i],
		synthRecipe: recipe,
	}));
}

const kit808Sounds: SoundFn[] = [
	oscHit("sine", 150, 40, 0.08, 0.4, 0.9),
	layered(noiseHit("bandpass", 3000, 1, 0.2, 0.6), oscHit("sine", 200, 200, 0.01, 0.1, 0.5)),
	noiseHit("highpass", 8000, 1, 0.06, 0.3),
	claps(3, 0.01, 2000, 0.5, 0.15, 0.4),
	oscHit("sine", 200, 80, 0.12, 0.3, 0.7),
	noiseHit("bandpass", 5000, 0.3, 1.5, 0.4),
	noiseHit("highpass", 6000, 1, 0.6, 0.25),
	noiseHit("bandpass", 3500, 2, 0.04, 0.5),
];

const kitTrapSounds: SoundFn[] = [
	oscHit("sine", 80, 28, 0.12, 0.8, 1.0),
	layered(noiseHit("bandpass", 4000, 1.5, 0.15, 0.7), oscHit("sine", 250, 250, 0.01, 0.06, 0.4)),
	noiseHit("highpass", 10000, 0.5, 0.04, 0.35),
	claps(4, 0.008, 2500, 0.8, 0.12, 0.45),
	oscHit("sine", 120, 45, 0.1, 0.4, 0.8),
	noiseHit("bandpass", 6000, 0.5, 1.8, 0.35),
	noiseHit("highpass", 7000, 1, 0.5, 0.2),
	noiseHit("bandpass", 4500, 3, 0.03, 0.55),
];

const kitLoFiSounds: SoundFn[] = [
	oscHit("sine", 120, 45, 0.06, 0.35, 0.7),
	layered(noiseHit("bandpass", 2000, 0.8, 0.25, 0.4), oscHit("sine", 180, 180, 0.01, 0.12, 0.35)),
	noiseHit("highpass", 6000, 0.5, 0.08, 0.2),
	claps(2, 0.015, 1500, 0.3, 0.18, 0.3),
	oscHit("sine", 180, 70, 0.1, 0.25, 0.55),
	noiseHit("bandpass", 3000, 0.5, 1.2, 0.25),
	noiseHit("highpass", 5000, 0.5, 0.5, 0.18),
	noiseHit("bandpass", 2500, 1.5, 0.05, 0.35),
];

const kitAcousticSounds: SoundFn[] = [
	oscHit("sine", 200, 55, 0.04, 0.25, 0.85),
	layered(noiseHit("bandpass", 3500, 1.2, 0.18, 0.55), oscHit("sine", 220, 220, 0.01, 0.08, 0.45)),
	noiseHit("highpass", 9000, 0.8, 0.05, 0.28),
	claps(1, 0, 2200, 0.6, 0.14, 0.5),
	oscHit("sine", 250, 100, 0.08, 0.2, 0.7),
	noiseHit("bandpass", 4000, 0.4, 2.0, 0.35),
	noiseHit("highpass", 7000, 0.6, 0.8, 0.22),
	noiseHit("bandpass", 5000, 2, 0.03, 0.45),
];

const kitElectronicSounds: SoundFn[] = [
	oscHit("sine", 180, 35, 0.06, 0.3, 0.95),
	layered(noiseHit("bandpass", 5000, 2, 0.12, 0.5), oscHit("square", 180, 180, 0.01, 0.05, 0.3)),
	noiseHit("highpass", 11000, 1, 0.035, 0.32),
	claps(5, 0.006, 3000, 1, 0.1, 0.35),
	oscHit("square", 150, 60, 0.08, 0.2, 0.6),
	noiseHit("bandpass", 7000, 0.6, 1.6, 0.3),
	noiseHit("highpass", 8000, 1.5, 0.4, 0.2),
	noiseHit("bandpass", 6000, 4, 0.025, 0.5),
];

// ── Public API ─────────────────────────────────────────────

export const DRUM_PRESETS: DrumPreset[] = [
	...buildKit("808", kit808Sounds),
	...buildKit("Trap", kitTrapSounds),
	...buildKit("Lo-Fi", kitLoFiSounds),
	...buildKit("Acoustic", kitAcousticSounds),
	...buildKit("Electronic", kitElectronicSounds),
];

export function getPresetsByKit(kit: string): DrumPreset[] {
	return DRUM_PRESETS.filter((p) => p.kit === kit);
}

export function getPresetByName(name: string): DrumPreset | undefined {
	return DRUM_PRESETS.find((p) => p.name === name);
}

export function getPresetsByCategory(category: string): DrumPreset[] {
	return DRUM_PRESETS.filter((p) => p.category === category);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/audio/samplePresets.test.ts`
Expected: PASS (all 6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/audio/samplePresets.ts src/lib/audio/samplePresets.test.ts
git commit -m "feat(beatlab): convert drum kits to sample preset registry"
```

---

## Task 7: Beat Starters

**Files:**
- Create: `src/lib/beatlab/starters.ts`
- Create: `src/lib/beatlab/starters.test.ts`

- [ ] **Step 1: Write tests for starters**

```ts
// src/lib/beatlab/starters.test.ts
import { describe, it, expect } from "vitest";
import { BEAT_STARTERS, getStarterByGenre, loadStarter } from "./starters";

describe("starters", () => {
	it("exports 6 starters", () => {
		expect(BEAT_STARTERS).toHaveLength(6);
	});

	it("each starter has required fields", () => {
		for (const s of BEAT_STARTERS) {
			expect(s.id).toBeTruthy();
			expect(s.name).toBeTruthy();
			expect(s.genre).toBeTruthy();
			expect(s.bpm).toBeGreaterThanOrEqual(40);
			expect(s.bpm).toBeLessThanOrEqual(300);
			expect(s.tracks.length).toBeGreaterThan(0);
			expect(s.pattern.size).toBeGreaterThan(0);
		}
	});

	it("each starter has pattern data for every track", () => {
		for (const s of BEAT_STARTERS) {
			for (const track of s.tracks) {
				expect(s.pattern.has(track.id)).toBe(true);
				const data = s.pattern.get(track.id)!;
				expect(data.grid.length).toBe(16);
			}
		}
	});

	it("getStarterByGenre finds Trap", () => {
		const starter = getStarterByGenre("Trap");
		expect(starter).toBeDefined();
		expect(starter!.genre).toBe("Trap");
	});

	it("loadStarter returns tracks and scene", () => {
		const result = loadStarter(BEAT_STARTERS[0]);
		expect(result.tracks.length).toBeGreaterThan(0);
		expect(result.scene.trackData.size).toBeGreaterThan(0);
		expect(result.bpm).toBeGreaterThan(0);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/beatlab/starters.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement starters.ts**

```ts
// src/lib/beatlab/starters.ts
import { createTrackConfig, createTrackPatternData, type TrackConfig, type TrackPatternData } from "../audio/trackConfig";
import { createScene, addTrackToScene, type Scene } from "./scenes";
import { DEFAULT_PATCH } from "../audio/synth";
import { SYNTH_PRESETS } from "../audio/synthPresets";

// ── Types ──────────────────────────────────────────────────

export interface BeatStarter {
	id: string;
	name: string;
	genre: string;
	bpm: number;
	swing: number;
	tracks: TrackConfig[];
	pattern: Map<string, TrackPatternData>;
	description: string;
}

export interface LoadedStarter {
	tracks: TrackConfig[];
	scene: Scene;
	bpm: number;
	swing: number;
}

// ── Helper ─────────────────────────────────────────────────

function makeDrumTrack(name: string, color: string): TrackConfig {
	return { ...createTrackConfig({ name, source: "sample", mode: "rhythm", color }), };
}

function makeSynthTrack(name: string, color: string, presetName?: string): TrackConfig {
	const patch = presetName
		? SYNTH_PRESETS.find((p) => p.name === presetName) ?? { ...DEFAULT_PATCH }
		: { ...DEFAULT_PATCH };
	return { ...createTrackConfig({ name, source: "synth", mode: "melody", color, synthPatch: patch }), };
}

function makeSfTrack(name: string, color: string, program: number): TrackConfig {
	return {
		...createTrackConfig({ name, source: "soundfont", mode: "melody", color }),
		soundfontConfig: { bank: 0, program, channel: 0 },
	};
}

// ── Starters ───────────────────────────────────────────────

function darkTrap(): BeatStarter {
	const kick = makeDrumTrack("Kick", "#e74c3c");
	const snare = makeDrumTrack("Snare", "#e67e22");
	const hihat = makeDrumTrack("Hi-Hat", "#f1c40f");
	const bass = makeSynthTrack("808 Bass", "#9b59b6", "Sub Bass");
	const tracks = [kick, snare, hihat, bass];

	const pattern = new Map<string, TrackPatternData>();
	// Kick: 1 and 7 and 11
	const kickGrid = new Array(16).fill(0);
	kickGrid[0] = 110; kickGrid[6] = 90; kickGrid[10] = 100;
	pattern.set(kick.id, { grid: kickGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	// Snare: 4 and 12
	const snareGrid = new Array(16).fill(0);
	snareGrid[4] = 100; snareGrid[12] = 100;
	pattern.set(snare.id, { grid: snareGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	// Hi-hat: every step
	const hhGrid = new Array(16).fill(0).map(() => 60 + Math.floor(Math.random() * 30));
	pattern.set(hihat.id, { grid: hhGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	// Bass: follows kick with C2
	const bassGrid = new Array(16).fill(0);
	bassGrid[0] = 90; bassGrid[6] = 70; bassGrid[10] = 80;
	const bassNotes = new Array(16).fill(36);
	pattern.set(bass.id, { grid: bassGrid, noteGrid: bassNotes, pianoNotes: [] });

	return { id: "starter-trap", name: "Dark Trap", genre: "Trap", bpm: 145, swing: 50, tracks, pattern, description: "Hard-hitting 808s with rolling hi-hats" };
}

function loFiChill(): BeatStarter {
	const kick = makeDrumTrack("Kick", "#e74c3c");
	const snare = makeDrumTrack("Snare", "#e67e22");
	const shaker = makeDrumTrack("Shaker", "#f1c40f");
	const keys = makeSfTrack("Rhodes", "#00bcd4", 4);
	const pad = makeSynthTrack("Pad", "#9b59b6", "Warm Pad");
	const tracks = [kick, snare, shaker, keys, pad];

	const pattern = new Map<string, TrackPatternData>();
	const kickGrid = new Array(16).fill(0);
	kickGrid[0] = 100; kickGrid[5] = 80; kickGrid[10] = 95;
	pattern.set(kick.id, { grid: kickGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const snareGrid = new Array(16).fill(0);
	snareGrid[4] = 100; snareGrid[12] = 95;
	pattern.set(snare.id, { grid: snareGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const shakerGrid = new Array(16).fill(0);
	for (let i = 0; i < 16; i += 2) shakerGrid[i] = 50 + Math.floor(Math.random() * 20);
	pattern.set(shaker.id, { grid: shakerGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const keysGrid = new Array(16).fill(0);
	keysGrid[0] = 80; keysGrid[4] = 70; keysGrid[8] = 80; keysGrid[12] = 70;
	const keysNotes = new Array(16).fill(60);
	keysNotes[0] = 60; keysNotes[4] = 64; keysNotes[8] = 67; keysNotes[12] = 65;
	pattern.set(keys.id, { grid: keysGrid, noteGrid: keysNotes, pianoNotes: [] });
	pattern.set(pad.id, { grid: new Array(16).fill(0), noteGrid: new Array(16).fill(60), pianoNotes: [] });

	return { id: "starter-lofi", name: "Lo-Fi Chill", genre: "Lo-Fi", bpm: 85, swing: 60, tracks, pattern, description: "Dusty beats with jazzy chords" };
}

function classicHouse(): BeatStarter {
	const kick = makeDrumTrack("Kick", "#e74c3c");
	const clap = makeDrumTrack("Clap", "#2ecc71");
	const openHat = makeDrumTrack("Open Hat", "#f1c40f");
	const closedHat = makeDrumTrack("Closed Hat", "#3498db");
	const bass = makeSynthTrack("Bass", "#9b59b6", "Acid Bass");
	const tracks = [kick, clap, openHat, closedHat, bass];

	const pattern = new Map<string, TrackPatternData>();
	const kickGrid = new Array(16).fill(0);
	for (let i = 0; i < 16; i += 4) kickGrid[i] = 100;
	pattern.set(kick.id, { grid: kickGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const clapGrid = new Array(16).fill(0);
	clapGrid[4] = 90; clapGrid[12] = 90;
	pattern.set(clap.id, { grid: clapGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const ohGrid = new Array(16).fill(0);
	ohGrid[2] = 70; ohGrid[6] = 70; ohGrid[10] = 70; ohGrid[14] = 70;
	pattern.set(openHat.id, { grid: ohGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const chGrid = new Array(16).fill(0);
	for (let i = 0; i < 16; i += 2) chGrid[i] = 60;
	pattern.set(closedHat.id, { grid: chGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const bassGrid = new Array(16).fill(0);
	bassGrid[0] = 90; bassGrid[3] = 70; bassGrid[6] = 80; bassGrid[10] = 70;
	const bassNotes = new Array(16).fill(36);
	bassNotes[3] = 38; bassNotes[6] = 36; bassNotes[10] = 41;
	pattern.set(bass.id, { grid: bassGrid, noteGrid: bassNotes, pianoNotes: [] });

	return { id: "starter-house", name: "Classic House", genre: "House", bpm: 128, swing: 50, tracks, pattern, description: "4-on-the-floor with acid bass" };
}

function boomBap(): BeatStarter {
	const kick = makeDrumTrack("Kick", "#e74c3c");
	const snare = makeDrumTrack("Snare", "#e67e22");
	const hihat = makeDrumTrack("Hi-Hat", "#f1c40f");
	const scratch = makeDrumTrack("Scratch", "#3498db");
	const tracks = [kick, snare, hihat, scratch];

	const pattern = new Map<string, TrackPatternData>();
	const kickGrid = new Array(16).fill(0);
	kickGrid[0] = 100; kickGrid[5] = 80; kickGrid[10] = 95;
	pattern.set(kick.id, { grid: kickGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const snareGrid = new Array(16).fill(0);
	snareGrid[4] = 100; snareGrid[12] = 95;
	pattern.set(snare.id, { grid: snareGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const hhGrid = new Array(16).fill(0);
	for (let i = 0; i < 16; i += 2) hhGrid[i] = 70 + (i % 4 === 0 ? 20 : 0);
	pattern.set(hihat.id, { grid: hhGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	pattern.set(scratch.id, { grid: new Array(16).fill(0), noteGrid: new Array(16).fill(60), pianoNotes: [] });

	return { id: "starter-boombap", name: "Boom Bap", genre: "Boom Bap", bpm: 90, swing: 55, tracks, pattern, description: "Old-school hip hop groove" };
}

function smoothRnb(): BeatStarter {
	const kick = makeDrumTrack("Kick", "#e74c3c");
	const snare = makeDrumTrack("Snare", "#e67e22");
	const hihat = makeDrumTrack("Hi-Hat", "#f1c40f");
	const keys = makeSfTrack("Keys", "#00bcd4", 0);
	const pad = makeSynthTrack("Pad", "#9b59b6", "String Pad");
	const tracks = [kick, snare, hihat, keys, pad];

	const pattern = new Map<string, TrackPatternData>();
	const kickGrid = new Array(16).fill(0);
	kickGrid[0] = 90; kickGrid[7] = 70; kickGrid[10] = 85;
	pattern.set(kick.id, { grid: kickGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const snareGrid = new Array(16).fill(0);
	snareGrid[4] = 85; snareGrid[12] = 85;
	pattern.set(snare.id, { grid: snareGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const hhGrid = new Array(16).fill(0);
	for (let i = 0; i < 16; i++) hhGrid[i] = 40 + Math.floor(Math.random() * 30);
	pattern.set(hihat.id, { grid: hhGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const keysGrid = new Array(16).fill(0);
	keysGrid[0] = 75; keysGrid[8] = 75;
	pattern.set(keys.id, { grid: keysGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	pattern.set(pad.id, { grid: new Array(16).fill(0), noteGrid: new Array(16).fill(60), pianoNotes: [] });

	return { id: "starter-rnb", name: "Smooth R&B", genre: "R&B", bpm: 95, swing: 55, tracks, pattern, description: "Slow groove with lush pads" };
}

function ukDrill(): BeatStarter {
	const kick = makeDrumTrack("Kick", "#e74c3c");
	const snare = makeDrumTrack("Snare", "#e67e22");
	const hihat = makeDrumTrack("Hi-Hat", "#f1c40f");
	const bass = makeSynthTrack("Slide Bass", "#9b59b6", "Sub Bass");
	const perc = makeDrumTrack("Perc", "#3498db");
	const tracks = [kick, snare, hihat, bass, perc];

	const pattern = new Map<string, TrackPatternData>();
	const kickGrid = new Array(16).fill(0);
	kickGrid[0] = 110; kickGrid[7] = 90; kickGrid[10] = 100;
	pattern.set(kick.id, { grid: kickGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const snareGrid = new Array(16).fill(0);
	snareGrid[4] = 100; snareGrid[11] = 85; snareGrid[14] = 90;
	pattern.set(snare.id, { grid: snareGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const hhGrid = new Array(16).fill(0);
	for (let i = 0; i < 16; i++) hhGrid[i] = 50 + Math.floor(Math.random() * 40);
	pattern.set(hihat.id, { grid: hhGrid, noteGrid: new Array(16).fill(60), pianoNotes: [] });
	const bassGrid = new Array(16).fill(0);
	bassGrid[0] = 90; bassGrid[7] = 70; bassGrid[10] = 80;
	const bassNotes = new Array(16).fill(36);
	bassNotes[7] = 34; bassNotes[10] = 36;
	pattern.set(bass.id, { grid: bassGrid, noteGrid: bassNotes, pianoNotes: [] });
	pattern.set(perc.id, { grid: new Array(16).fill(0), noteGrid: new Array(16).fill(60), pianoNotes: [] });

	return { id: "starter-drill", name: "UK Drill", genre: "Drill", bpm: 140, swing: 50, tracks, pattern, description: "Dark sliding 808s with rapid hi-hats" };
}

// ── Public API ─────────────────────────────────────────────

export const BEAT_STARTERS: BeatStarter[] = [
	darkTrap(),
	loFiChill(),
	classicHouse(),
	boomBap(),
	smoothRnb(),
	ukDrill(),
];

export function getStarterByGenre(genre: string): BeatStarter | undefined {
	return BEAT_STARTERS.find((s) => s.genre === genre);
}

export function loadStarter(starter: BeatStarter): LoadedStarter {
	let scene = createScene(starter.name, 16);
	for (const track of starter.tracks) {
		scene = addTrackToScene(scene, track.id);
		const patternData = starter.pattern.get(track.id);
		if (patternData) {
			scene.trackData.set(track.id, { ...patternData });
		}
	}
	return {
		tracks: starter.tracks.map((t) => ({ ...t })),
		scene,
		bpm: starter.bpm,
		swing: starter.swing,
	};
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/beatlab/starters.test.ts`
Expected: PASS (all 5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/starters.ts src/lib/beatlab/starters.test.ts
git commit -m "feat(beatlab): add 6 genre Beat Starters for unified track model"
```

---

## Task 8: Onboarding System (Tooltips + Lessons)

**Files:**
- Create: `src/lib/beatlab/onboarding.ts`
- Create: `src/lib/beatlab/onboarding.test.ts`

- [ ] **Step 1: Write tests for onboarding state management**

```ts
// src/lib/beatlab/onboarding.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import {
	TOOLTIPS,
	LESSONS,
	isDismissed,
	dismiss,
	resetDismissals,
	getLessonProgress,
	setLessonProgress,
} from "./onboarding";

describe("onboarding", () => {
	beforeEach(() => {
		resetDismissals();
		localStorage.clear();
	});

	it("TOOLTIPS has at least 5 entries", () => {
		expect(TOOLTIPS.length).toBeGreaterThanOrEqual(5);
	});

	it("each tooltip has required fields", () => {
		for (const t of TOOLTIPS) {
			expect(t.id).toBeTruthy();
			expect(t.message).toBeTruthy();
			expect(t.target).toBeTruthy();
			expect(["top", "bottom", "left", "right"]).toContain(t.position);
		}
	});

	it("isDismissed returns false initially", () => {
		expect(isDismissed("track-source")).toBe(false);
	});

	it("dismiss marks tooltip as dismissed", () => {
		dismiss("track-source");
		expect(isDismissed("track-source")).toBe(true);
	});

	it("LESSONS has at least 1 entry", () => {
		expect(LESSONS.length).toBeGreaterThanOrEqual(1);
	});

	it("getLessonProgress returns 0 initially", () => {
		expect(getLessonProgress("lesson-first-beat")).toBe(0);
	});

	it("setLessonProgress persists step", () => {
		setLessonProgress("lesson-first-beat", 3);
		expect(getLessonProgress("lesson-first-beat")).toBe(3);
	});
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/beatlab/onboarding.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement onboarding.ts**

```ts
// src/lib/beatlab/onboarding.ts

// ── Types ──────────────────────────────────────────────────

export interface TooltipDef {
	id: string;
	target: string;
	message: string;
	position: "top" | "bottom" | "left" | "right";
	trigger: "visible" | "first-interaction";
}

export interface LessonStep {
	highlight: string;
	message: string;
	waitFor: "click" | "action" | "next";
	action?: string;
}

export interface Lesson {
	id: string;
	title: string;
	steps: LessonStep[];
}

// ── Tooltip definitions ────────────────────────────────────

export const TOOLTIPS: TooltipDef[] = [
	{
		id: "track-source",
		target: "[data-tooltip-target='track-source']",
		message: "Pick where your sound comes from — samples, synth, or SoundFont",
		position: "bottom",
		trigger: "visible",
	},
	{
		id: "track-mode",
		target: "[data-tooltip-target='track-mode']",
		message: "Toggle between Rhythm (drum triggers) and Melody (pitched notes)",
		position: "bottom",
		trigger: "visible",
	},
	{
		id: "scene-bar",
		target: "[data-tooltip-target='scene-bar']",
		message: "Each scene is a full snapshot — build different sections here",
		position: "top",
		trigger: "first-interaction",
	},
	{
		id: "piano-roll",
		target: "[data-tooltip-target='piano-roll']",
		message: "Switch to Piano Roll for longer melodies and chords",
		position: "top",
		trigger: "first-interaction",
	},
	{
		id: "add-track",
		target: "[data-tooltip-target='add-track']",
		message: "Add more tracks with the + button",
		position: "left",
		trigger: "visible",
	},
];

// ── Lesson definitions ─────────────────────────────────────

export const LESSONS: Lesson[] = [
	{
		id: "lesson-first-beat",
		title: "Make Your First Beat",
		steps: [
			{ highlight: "[data-lesson='step-grid']", message: "Click any cell to add a hit. Try the first row — that's your kick drum.", waitFor: "action", action: "toggle-step" },
			{ highlight: "[data-lesson='step-grid']", message: "Great! Add a few more hits. Try putting snare hits on beats 2 and 4 (steps 5 and 13).", waitFor: "action", action: "toggle-step" },
			{ highlight: "[data-lesson='play-button']", message: "Press Play (or hit Space) to hear your beat!", waitFor: "click" },
			{ highlight: "[data-lesson='step-grid']", message: "Drag up on a lit step to increase its velocity — louder hits add groove.", waitFor: "action", action: "set-velocity" },
			{ highlight: "[data-lesson='bpm-control']", message: "Try changing the BPM to speed up or slow down your beat.", waitFor: "action", action: "change-bpm" },
			{ highlight: "[data-lesson='source-selector']", message: "Click SYN to switch this track to the synthesizer for a different sound.", waitFor: "click" },
		],
	},
];

// ── State management ───────────────────────────────────────

const STORAGE_KEY = "beatlab-onboarding-dismissed";
const LESSON_KEY = "beatlab-lesson-progress";

let dismissed: Set<string> = new Set();
let initialized = false;

function loadDismissed(): void {
	if (initialized) return;
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw) dismissed = new Set(JSON.parse(raw));
	} catch { /* ignore */ }
	initialized = true;
}

function saveDismissed(): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify([...dismissed]));
	} catch { /* ignore */ }
}

export function isDismissed(id: string): boolean {
	loadDismissed();
	return dismissed.has(id);
}

export function dismiss(id: string): void {
	loadDismissed();
	dismissed.add(id);
	saveDismissed();
}

export function resetDismissals(): void {
	dismissed = new Set();
	initialized = true;
	try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

export function getLessonProgress(lessonId: string): number {
	try {
		const raw = localStorage.getItem(LESSON_KEY);
		if (raw) {
			const progress = JSON.parse(raw);
			return progress[lessonId] ?? 0;
		}
	} catch { /* ignore */ }
	return 0;
}

export function setLessonProgress(lessonId: string, step: number): void {
	try {
		const raw = localStorage.getItem(LESSON_KEY);
		const progress = raw ? JSON.parse(raw) : {};
		progress[lessonId] = step;
		localStorage.setItem(LESSON_KEY, JSON.stringify(progress));
	} catch { /* ignore */ }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/beatlab/onboarding.test.ts`
Expected: PASS (all 7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/beatlab/onboarding.ts src/lib/beatlab/onboarding.test.ts
git commit -m "feat(beatlab): add onboarding system with tooltips and lesson definitions"
```

---

## Task 9: UI Components — TrackSourceSelector & TrackModeToggle

**Files:**
- Create: `src/components/beatlab/TrackSourceSelector.tsx`
- Create: `src/components/beatlab/TrackModeToggle.tsx`

- [ ] **Step 1: Implement TrackSourceSelector**

```tsx
// src/components/beatlab/TrackSourceSelector.tsx
import type { TrackSource } from "../../lib/audio/trackConfig";

interface Props {
	source: TrackSource;
	onChange: (source: TrackSource) => void;
}

const SOURCES: { key: TrackSource; label: string }[] = [
	{ key: "sample", label: "SMP" },
	{ key: "synth", label: "SYN" },
	{ key: "soundfont", label: "SF" },
	{ key: "ai", label: "AI" },
];

export function TrackSourceSelector({ source, onChange }: Props) {
	return (
		<div className="flex gap-0.5" data-tooltip-target="track-source">
			{SOURCES.map((s) => (
				<button
					key={s.key}
					onClick={() => onChange(s.key)}
					className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${
						source === s.key
							? "bg-accent text-white"
							: "bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
					}`}
				>
					{s.label}
				</button>
			))}
		</div>
	);
}
```

- [ ] **Step 2: Implement TrackModeToggle**

```tsx
// src/components/beatlab/TrackModeToggle.tsx
import type { TrackMode } from "../../lib/audio/trackConfig";

interface Props {
	mode: TrackMode;
	onChange: (mode: TrackMode) => void;
}

export function TrackModeToggle({ mode, onChange }: Props) {
	return (
		<div className="flex gap-0.5" data-tooltip-target="track-mode">
			<button
				onClick={() => onChange("rhythm")}
				className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${
					mode === "rhythm"
						? "bg-brand text-white"
						: "bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
				}`}
			>
				RHYTHM
			</button>
			<button
				onClick={() => onChange("melody")}
				className={`px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors ${
					mode === "melody"
						? "bg-brand text-white"
						: "bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
				}`}
			>
				MELODY
			</button>
		</div>
	);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/TrackSourceSelector.tsx src/components/beatlab/TrackModeToggle.tsx
git commit -m "feat(beatlab): add TrackSourceSelector and TrackModeToggle components"
```

---

## Task 10: UI Components — StarterPicker Modal

**Files:**
- Create: `src/components/beatlab/StarterPicker.tsx`

- [ ] **Step 1: Implement StarterPicker**

```tsx
// src/components/beatlab/StarterPicker.tsx
import { BEAT_STARTERS, type BeatStarter } from "../../lib/beatlab/starters";

interface Props {
	open: boolean;
	onSelect: (starter: BeatStarter) => void;
	onStartBlank: () => void;
}

export function StarterPicker({ open, onSelect, onStartBlank }: Props) {
	if (!open) return null;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
			<div className="bg-card border border-border rounded-xl p-8 max-w-lg w-full shadow-2xl">
				<h2 className="text-center text-lg font-bold text-text-primary mb-6">
					Pick a vibe to get started
				</h2>
				<div className="grid grid-cols-3 gap-3 mb-6">
					{BEAT_STARTERS.map((starter) => (
						<button
							key={starter.id}
							onClick={() => onSelect(starter)}
							className="flex flex-col items-center gap-1 p-4 rounded-lg bg-panel hover:bg-panel-hover border border-border/50 hover:border-accent transition-all"
						>
							<span className="text-sm font-semibold text-text-primary">
								{starter.name}
							</span>
							<span className="text-[10px] text-text-muted">
								{starter.bpm} BPM
							</span>
						</button>
					))}
				</div>
				<div className="text-center">
					<button
						onClick={onStartBlank}
						className="px-4 py-2 text-sm text-text-muted hover:text-text-primary border border-border/50 rounded-lg hover:bg-panel transition-colors"
					>
						Start blank
					</button>
				</div>
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/StarterPicker.tsx
git commit -m "feat(beatlab): add StarterPicker genre selection modal"
```

---

## Task 11: UI Components — SceneBar

**Files:**
- Create: `src/components/beatlab/SceneBar.tsx`

- [ ] **Step 1: Implement SceneBar**

```tsx
// src/components/beatlab/SceneBar.tsx
import { useState, useCallback } from "react";
import type { Scene } from "../../lib/beatlab/scenes";

interface Props {
	scenes: Scene[];
	activeIndex: number;
	onSelect: (index: number) => void;
	onAdd: () => void;
	onDuplicate: (index: number) => void;
	onDelete: (index: number) => void;
	onRename: (index: number, name: string) => void;
	autoAdvance: boolean;
	onToggleAutoAdvance: () => void;
	chainMode: boolean;
	onToggleChainMode: () => void;
}

export function SceneBar({
	scenes,
	activeIndex,
	onSelect,
	onAdd,
	onDuplicate,
	onDelete,
	onRename,
	autoAdvance,
	onToggleAutoAdvance,
	chainMode,
	onToggleChainMode,
}: Props) {
	const [editingIndex, setEditingIndex] = useState<number | null>(null);
	const [editValue, setEditValue] = useState("");

	const startRename = useCallback((index: number) => {
		setEditingIndex(index);
		setEditValue(scenes[index].name);
	}, [scenes]);

	const commitRename = useCallback(() => {
		if (editingIndex !== null && editValue.trim()) {
			onRename(editingIndex, editValue.trim());
		}
		setEditingIndex(null);
	}, [editingIndex, editValue, onRename]);

	return (
		<div className="flex items-center gap-2 px-3 py-1.5 bg-card/30 border-b border-border/50" data-tooltip-target="scene-bar">
			<span className="text-[9px] text-text-muted uppercase tracking-wider mr-1">Scenes</span>

			<div className="flex gap-1 overflow-x-auto">
				{scenes.map((scene, i) => (
					<button
						key={scene.id}
						onClick={() => onSelect(i)}
						onDoubleClick={() => startRename(i)}
						onContextMenu={(e) => {
							e.preventDefault();
							if (scenes.length > 1) onDelete(i);
						}}
						className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap transition-colors ${
							i === activeIndex
								? "text-white"
								: "bg-panel text-text-muted hover:text-text-primary"
						}`}
						style={i === activeIndex ? { backgroundColor: scene.color } : undefined}
					>
						{editingIndex === i ? (
							<input
								value={editValue}
								onChange={(e) => setEditValue(e.target.value)}
								onBlur={commitRename}
								onKeyDown={(e) => { if (e.key === "Enter") commitRename(); }}
								className="w-16 bg-transparent border-none text-white text-[10px] outline-none"
								autoFocus
							/>
						) : (
							`${String.fromCharCode(65 + i)}: ${scene.name}`
						)}
					</button>
				))}
			</div>

			<button
				onClick={onAdd}
				className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-panel text-text-muted hover:text-text-primary hover:bg-panel-hover"
			>
				+
			</button>

			<div className="ml-auto flex gap-1">
				<button
					onClick={onToggleAutoAdvance}
					className={`px-1.5 py-0.5 text-[9px] rounded ${
						autoAdvance ? "bg-accent text-white" : "bg-panel text-text-muted hover:text-text-primary"
					}`}
					title="Auto-advance through scenes"
				>
					&#8634;
				</button>
				<button
					onClick={onToggleChainMode}
					className={`px-1.5 py-0.5 text-[9px] rounded ${
						chainMode ? "bg-accent text-white" : "bg-panel text-text-muted hover:text-text-primary"
					}`}
					title="Chain mode — play scenes in order"
				>
					&#9939;
				</button>
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/beatlab/SceneBar.tsx
git commit -m "feat(beatlab): add SceneBar component with rename, auto-advance, chain mode"
```

---

## Task 12: UI Components — OnboardingTooltip & LessonOverlay

**Files:**
- Create: `src/components/beatlab/OnboardingTooltip.tsx`
- Create: `src/components/beatlab/LessonOverlay.tsx`

- [ ] **Step 1: Implement OnboardingTooltip**

```tsx
// src/components/beatlab/OnboardingTooltip.tsx
import { useEffect, useState, useCallback } from "react";
import { TOOLTIPS, isDismissed, dismiss, type TooltipDef } from "../../lib/beatlab/onboarding";

export function OnboardingTooltip() {
	const [active, setActive] = useState<TooltipDef | null>(null);

	const findNext = useCallback(() => {
		for (const tip of TOOLTIPS) {
			if (isDismissed(tip.id)) continue;
			const el = document.querySelector(tip.target);
			if (el) {
				setActive(tip);
				return;
			}
		}
		setActive(null);
	}, []);

	useEffect(() => {
		findNext();
		const interval = setInterval(findNext, 2000);
		return () => clearInterval(interval);
	}, [findNext]);

	const handleDismiss = useCallback(() => {
		if (active) {
			dismiss(active.id);
			setActive(null);
			setTimeout(findNext, 100);
		}
	}, [active, findNext]);

	useEffect(() => {
		if (!active) return;
		const timer = setTimeout(handleDismiss, 6000);
		return () => clearTimeout(timer);
	}, [active, handleDismiss]);

	if (!active) return null;

	const el = document.querySelector(active.target);
	if (!el) return null;

	const rect = el.getBoundingClientRect();
	const style: React.CSSProperties = { position: "fixed", zIndex: 9999 };

	switch (active.position) {
		case "bottom":
			style.top = rect.bottom + 8;
			style.left = rect.left + rect.width / 2;
			style.transform = "translateX(-50%)";
			break;
		case "top":
			style.bottom = window.innerHeight - rect.top + 8;
			style.left = rect.left + rect.width / 2;
			style.transform = "translateX(-50%)";
			break;
		case "left":
			style.top = rect.top + rect.height / 2;
			style.right = window.innerWidth - rect.left + 8;
			style.transform = "translateY(-50%)";
			break;
		case "right":
			style.top = rect.top + rect.height / 2;
			style.left = rect.right + 8;
			style.transform = "translateY(-50%)";
			break;
	}

	return (
		<div style={style} onClick={handleDismiss} className="cursor-pointer">
			<div className="bg-accent text-white text-[11px] px-3 py-2 rounded-lg shadow-lg max-w-[200px] leading-tight">
				{active.message}
			</div>
		</div>
	);
}
```

- [ ] **Step 2: Implement LessonOverlay**

```tsx
// src/components/beatlab/LessonOverlay.tsx
import { useState, useCallback } from "react";
import { LESSONS, setLessonProgress, type Lesson } from "../../lib/beatlab/onboarding";

interface Props {
	lessonId: string | null;
	initialStep?: number;
	onExit: () => void;
}

export function LessonOverlay({ lessonId, initialStep = 0, onExit }: Props) {
	const [stepIndex, setStepIndex] = useState(initialStep);

	const lesson = LESSONS.find((l) => l.id === lessonId);
	if (!lesson || !lessonId) return null;

	const currentStep = lesson.steps[stepIndex];
	if (!currentStep) {
		onExit();
		return null;
	}

	const advance = useCallback(() => {
		const next = stepIndex + 1;
		if (next >= lesson.steps.length) {
			setLessonProgress(lessonId, lesson.steps.length);
			onExit();
		} else {
			setStepIndex(next);
			setLessonProgress(lessonId, next);
		}
	}, [stepIndex, lesson, lessonId, onExit]);

	return (
		<>
			{/* Dimmed overlay */}
			<div className="fixed inset-0 z-40 bg-black/50 pointer-events-none" />

			{/* Instruction panel */}
			<div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-card border border-border rounded-xl p-4 shadow-2xl max-w-md w-full">
				<div className="flex items-center justify-between mb-2">
					<span className="text-[10px] text-text-muted">
						Step {stepIndex + 1} of {lesson.steps.length}
					</span>
					<button
						onClick={onExit}
						className="text-[10px] text-text-muted hover:text-text-primary"
					>
						Skip
					</button>
				</div>
				<p className="text-sm text-text-primary mb-3">{currentStep.message}</p>
				{currentStep.waitFor === "next" && (
					<button
						onClick={advance}
						className="px-3 py-1 text-sm bg-accent text-white rounded hover:bg-accent/80"
					>
						Next
					</button>
				)}
			</div>
		</>
	);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/OnboardingTooltip.tsx src/components/beatlab/LessonOverlay.tsx
git commit -m "feat(beatlab): add OnboardingTooltip and LessonOverlay components"
```

---

## Task 13: Main Hook — useBeatLabV2

**Files:**
- Create: `src/hooks/useBeatLabV2.ts`

This is the largest task — the new hook replaces `useBeatLab.ts` with the unified track model. It wires together TrackConfig, Scenes, AudioEngine, and SequencerV2.

- [ ] **Step 1: Implement useBeatLabV2 hook**

This hook is too large to include in full here. The implementation must:

1. Store `tracks: TrackState[]` (dynamic array)
2. Store `scenes: Scene[]` and `activeSceneIndex`
3. Wire up `AudioEngine` instance (created on mount)
4. Wire up `SequencerV2` instance (created on mount)
5. Provide all track manipulation functions:
   - `addTrack(opts)`, `removeTrack(trackId)`, `reorderTracks(fromIndex, toIndex)`
   - `setTrackSource(trackId, source)`, `setTrackMode(trackId, mode)`
   - `setTrackName(trackId, name)`, `setTrackColor(trackId, color)`
   - `setTrackVolume(trackId, vol)`, `setTrackPan(trackId, pan)`
   - `toggleTrackMute(trackId)`, `toggleTrackSolo(trackId)`
6. Provide pattern manipulation:
   - `toggleStep(trackId, step)`, `setVelocity(trackId, step, vel)`
   - `setNote(trackId, step, note)`, `clearTrack(trackId)`
   - `setPianoNotes(trackId, notes)`
7. Provide scene manipulation:
   - `addScene()`, `duplicateScene()`, `deleteScene(index)`
   - `selectScene(index)`, `renameScene(index, name)`
8. Transport: `play()`, `stop()`, current step listener
9. Undo/redo system (snapshot tracks + active scene)
10. `loadStarter(starter)` to initialize from a BeatStarter
11. Re-export `PianoNote` type from here (or from trackConfig.ts)

Key pattern: every mutation function calls the corresponding `AudioEngine` or `SequencerV2` method to keep audio state in sync with React state.

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit src/hooks/useBeatLabV2.ts`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useBeatLabV2.ts
git commit -m "feat(beatlab): add useBeatLabV2 hook with unified track model"
```

---

## Task 14: Refactor StepSequencer for Dynamic Tracks

**Files:**
- Modify: `src/components/beatlab/StepSequencer.tsx`

- [ ] **Step 1: Update StepSequencer props to use track IDs and per-track mode**

The StepSequencer must:
- Accept `tracks: TrackState[]` instead of relying on fixed 16 rows
- Render one row per track in the `tracks` array
- Use `track.config.mode` to determine if note badge is shown (melody mode)
- Use `track.config.color` for the step highlight color
- Use `track.config.name` for the label
- Call `onToggleStep(trackId, step)` instead of `onToggleStep(trackIndex, step)`

- [ ] **Step 2: Verify it renders without errors in the browser**

Run dev server: `npm run dev`
Open Beat Lab and verify the step grid renders with the dynamic track list.

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/StepSequencer.tsx
git commit -m "refactor(beatlab): update StepSequencer for dynamic tracks with per-track mode"
```

---

## Task 15: Refactor TrackStrip with Source/Mode Selectors

**Files:**
- Modify: `src/components/beatlab/TrackStrip.tsx`

- [ ] **Step 1: Update TrackStrip to include source/mode selectors and drag handle**

The TrackStrip must:
- Show drag handle (≡) on the left
- Show color dot + editable name
- Embed `TrackSourceSelector` and `TrackModeToggle` components
- Keep existing volume/pan/mute/solo controls
- Accept `trackId` and `TrackConfig` as props
- Fire callbacks: `onSetSource(trackId, source)`, `onSetMode(trackId, mode)`, `onRename(trackId, name)`

- [ ] **Step 2: Verify track strip renders correctly in browser**

Run dev server and check that each track shows source + mode controls.

- [ ] **Step 3: Commit**

```bash
git add src/components/beatlab/TrackStrip.tsx
git commit -m "refactor(beatlab): update TrackStrip with source/mode selectors and drag handle"
```

---

## Task 16: Wire BeatLabScreen to New Hook

**Files:**
- Modify: `src/screens/BeatLabScreen.tsx`

- [ ] **Step 1: Replace useBeatLab with useBeatLabV2**

- Import and use `useBeatLabV2` instead of `useBeatLab`
- Add `StarterPicker` modal (shown on first load when no tracks exist)
- Add `SceneBar` component above or below the step grid
- Add `OnboardingTooltip` component at root level
- Wire `TrackList` container with drag-and-drop reordering
- Update all callback props to use track IDs

- [ ] **Step 2: Add "+" button for adding tracks**

Below the track list, add a button that calls `addTrack({ name: "New Track", source: "sample", mode: "rhythm" })`.

- [ ] **Step 3: Verify full flow in browser**

- Load Beat Lab → StarterPicker appears
- Pick a genre → tracks load with pattern playing
- Add/remove tracks
- Switch source/mode per track
- Scenes work (add, switch, duplicate)
- Piano roll still works for melody tracks

- [ ] **Step 4: Commit**

```bash
git add src/screens/BeatLabScreen.tsx
git commit -m "feat(beatlab): wire BeatLabScreen to unified track model with starters and scenes"
```

---

## Task 17: Update CenterView and PianoRoll for Track ID

**Files:**
- Modify: `src/components/beatlab/CenterView.tsx`
- Modify: `src/components/beatlab/PianoRoll.tsx`

- [ ] **Step 1: Update CenterView**

- Remove import of `MELODIC_TRACKS` from `notes.ts`
- Accept `selectedTrack: TrackState | null` prop
- Use `selectedTrack.config.mode === "melody"` to determine piano roll visibility
- No more index-based checks

- [ ] **Step 2: Update PianoRoll**

- Accept `trackId: string` prop instead of numeric track index
- All callbacks use trackId
- Internal rendering logic unchanged

- [ ] **Step 3: Verify piano roll works for any melody-mode track**

Create a track at any position, set to melody mode, open piano roll — notes should play correctly.

- [ ] **Step 4: Commit**

```bash
git add src/components/beatlab/CenterView.tsx src/components/beatlab/PianoRoll.tsx
git commit -m "refactor(beatlab): update CenterView and PianoRoll to use track ID and mode"
```

---

## Task 18: Delete Old Files & Final Cleanup

**Files:**
- Delete: `src/lib/audio/engine.ts`
- Delete: `src/lib/audio/instrumentBank.ts`
- Delete: `src/hooks/useBeatLab.ts`
- Modify: `src/lib/audio/notes.ts` (remove `MELODIC_TRACKS`, `DEFAULT_TRACK_NOTES`)
- Rename: `src/hooks/useBeatLabV2.ts` → `src/hooks/useBeatLab.ts`

- [ ] **Step 1: Remove old engine and instrument bank**

```bash
git rm src/lib/audio/engine.ts src/lib/audio/instrumentBank.ts
```

- [ ] **Step 2: Remove MELODIC_TRACKS and DEFAULT_TRACK_NOTES from notes.ts**

Keep `noteToFreq`, `freqToNote`, `noteName`, and `NOTE_NAMES`. Delete the rest.

- [ ] **Step 3: Remove old useBeatLab and rename V2**

```bash
git rm src/hooks/useBeatLab.ts
git mv src/hooks/useBeatLabV2.ts src/hooks/useBeatLab.ts
```

Update all imports across the codebase that reference `useBeatLabV2` → `useBeatLab`.

- [ ] **Step 4: Fix all remaining imports**

Run: `npx tsc --noEmit`
Fix any broken imports referencing deleted modules (engine.ts, instrumentBank.ts, MELODIC_TRACKS, etc.)

- [ ] **Step 5: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass (old tests that reference deleted APIs will need updating or removal)

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "refactor(beatlab): remove old engine, instrument bank, and fixed-track model"
```

---

## Task 19: End-to-End Smoke Test

**Files:** None (manual verification)

- [ ] **Step 1: Start dev server and test full flow**

Run: `npm run dev`

Verify these scenarios:
1. First open → StarterPicker appears → select "Dark Trap" → 4 tracks load with beat playing
2. Add a new track (+ button) → set source to SYN → set mode to MELODY → draw notes in piano roll → hear synth
3. Switch a drum track's source from SMP to SYN → sound changes, pattern preserved
4. Reorder tracks via drag → no audio glitch
5. Add a scene → switch between scenes → pattern data is independent
6. Duplicate a scene → modify → original unchanged
7. Delete a track → removed from all scenes
8. Auto-advance mode → scenes cycle
9. Tooltips appear on first interaction → dismiss and don't reappear
10. Export still works (if connected)

- [ ] **Step 2: Run full test suite one final time**

Run: `npx vitest run`
Expected: PASS all tests

- [ ] **Step 3: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix(beatlab): address smoke test issues"
```

---

## Summary

| Task | What It Builds | Estimated Size |
|------|----------------|----------------|
| 1 | TrackConfig types + factories | Small |
| 2 | Scene types + helpers | Small |
| 3 | SamplePlayer class | Small |
| 4 | AudioEngine (dynamic channels) | Medium |
| 5 | Sequencer rewrite (ID-based) | Medium |
| 6 | Sample presets (kit conversion) | Medium |
| 7 | Beat Starters (6 genres) | Medium |
| 8 | Onboarding system | Small |
| 9 | Source/Mode UI components | Small |
| 10 | StarterPicker modal | Small |
| 11 | SceneBar component | Small |
| 12 | Tooltip + Lesson components | Small |
| 13 | useBeatLabV2 hook (main) | Large |
| 14 | StepSequencer refactor | Medium |
| 15 | TrackStrip refactor | Medium |
| 16 | BeatLabScreen wiring | Medium |
| 17 | CenterView + PianoRoll update | Small |
| 18 | Delete old files + cleanup | Small |
| 19 | End-to-end smoke test | Manual |

Tasks 1-8 are independent and can be parallelized. Tasks 9-12 are independent UI components. Tasks 13-19 are sequential (each depends on prior work).
