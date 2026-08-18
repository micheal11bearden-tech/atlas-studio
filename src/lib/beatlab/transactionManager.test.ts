import { describe, it, expect, vi, beforeEach } from "vitest";
import { TransactionManager, type BeatLabState } from "./transactionManager";

// ── Helper ────────────────────────────────────────────────────

function makeState(overrides: Partial<BeatLabState> = {}): BeatLabState {
	return {
		tracks: [],
		scenes: [],
		activeSceneIndex: 0,
		bpm: 120,
		swing: 0,
		masterVolume: 0.8,
		autoAdvance: false,
		chainMode: false,
		automationLanes: [],
		buses: [],
		...overrides,
	};
}

// ── Tests ─────────────────────────────────────────────────────

describe("TransactionManager", () => {
	let onChange: ReturnType<typeof vi.fn>;
	let mgr: TransactionManager;

	beforeEach(() => {
		onChange = vi.fn();
		mgr = new TransactionManager(makeState(), onChange);
	});

	it("apply mutates state and notifies onChange", () => {
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		expect(mgr.state.bpm).toBe(140);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith(mgr.state);
	});

	it("undo reverts last transaction", () => {
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		mgr.undo();
		expect(mgr.state.bpm).toBe(120);
		expect(onChange).toHaveBeenCalledTimes(2);
	});

	it("redo reapplies after undo", () => {
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		mgr.undo();
		mgr.redo();
		expect(mgr.state.bpm).toBe(140);
		expect(onChange).toHaveBeenCalledTimes(3);
	});

	it("apply clears redo stack", () => {
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		mgr.undo();
		expect(mgr.canRedo).toBe(true);
		mgr.apply("change swing", (s) => { s.swing = 0.5; });
		expect(mgr.canRedo).toBe(false);
	});

	it("canUndo reflects undo stack state", () => {
		expect(mgr.canUndo).toBe(false);
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		expect(mgr.canUndo).toBe(true);
		mgr.undo();
		expect(mgr.canUndo).toBe(false);
	});

	it("canRedo reflects redo stack state", () => {
		expect(mgr.canRedo).toBe(false);
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		expect(mgr.canRedo).toBe(false);
		mgr.undo();
		expect(mgr.canRedo).toBe(true);
		mgr.redo();
		expect(mgr.canRedo).toBe(false);
	});

	it("undoLabel returns label from top of undo stack", () => {
		expect(mgr.undoLabel).toBeNull();
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		expect(mgr.undoLabel).toBe("change bpm");
		mgr.apply("change swing", (s) => { s.swing = 0.5; });
		expect(mgr.undoLabel).toBe("change swing");
		mgr.undo();
		expect(mgr.undoLabel).toBe("change bpm");
	});

	it("redoLabel returns label from top of redo stack", () => {
		expect(mgr.redoLabel).toBeNull();
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		mgr.undo();
		expect(mgr.redoLabel).toBe("change bpm");
		mgr.redo();
		expect(mgr.redoLabel).toBeNull();
	});

	it("respects maxDepth — oldest transactions are dropped", () => {
		const limited = new TransactionManager(makeState(), onChange, 3);
		limited.apply("op1", (s) => { s.bpm = 100; });
		limited.apply("op2", (s) => { s.bpm = 110; });
		limited.apply("op3", (s) => { s.bpm = 120; });
		// This 4th apply should push op1 off the bottom of the stack
		limited.apply("op4", (s) => { s.bpm = 130; });

		// Undo 3 times — should reach the state after op1 (bpm=100), not initial (120)
		limited.undo(); // reverts op4 → bpm=120
		limited.undo(); // reverts op3 → bpm=110
		limited.undo(); // reverts op2 → bpm=100
		// op1 was dropped, nothing left to undo
		expect(limited.canUndo).toBe(false);
		expect(limited.state.bpm).toBe(100);
	});

	it("resetHistory clears both stacks and sets new state without calling onChange", () => {
		mgr.apply("change bpm", (s) => { s.bpm = 140; });
		mgr.undo();
		onChange.mockClear();

		const fresh = makeState({ bpm: 90 });
		mgr.resetHistory(fresh);

		expect(mgr.state.bpm).toBe(90);
		expect(mgr.canUndo).toBe(false);
		expect(mgr.canRedo).toBe(false);
		expect(onChange).not.toHaveBeenCalled();
	});

	it("no-op apply (zero patches) does not push to undo stack or call onChange", () => {
		mgr.apply("no-op", (_s) => { /* no mutation */ });
		expect(mgr.canUndo).toBe(false);
		expect(onChange).not.toHaveBeenCalled();
	});

	it("handles complex mutations with arrays and nested objects", () => {
		const initial = makeState({
			scenes: [
				{
					id: "scn-1",
					name: "Verse",
					steps: 16,
					trackData: {
						"trk-a": { grid: [0, 0, 0, 0], noteGrid: [60, 60, 60, 60], pianoNotes: [] },
					},
					trackMutes: {},
					color: "#3498db",
				},
			],
		});
		const complexMgr = new TransactionManager(initial, onChange);

		// Mutate nested scene track data
		complexMgr.apply("set beat", (s) => {
			s.scenes[0]!.trackData["trk-a"]!.grid[0] = 100;
		});
		expect(complexMgr.state.scenes[0]!.trackData["trk-a"]!.grid[0]).toBe(100);

		// Add a new track entry to a scene
		complexMgr.apply("add track data", (s) => {
			s.scenes[0]!.trackData["trk-b"] = {
				grid: [0, 0, 0, 0],
				noteGrid: [60, 60, 60, 60],
				pianoNotes: [],
			};
		});
		expect(complexMgr.state.scenes[0]!.trackData["trk-b"]).toBeDefined();

		// Undo the track-data add
		complexMgr.undo();
		expect(complexMgr.state.scenes[0]!.trackData["trk-b"]).toBeUndefined();

		// Undo the beat mutation
		complexMgr.undo();
		expect(complexMgr.state.scenes[0]!.trackData["trk-a"]!.grid[0]).toBe(0);
	});

	it("undo does nothing when stack is empty", () => {
		expect(() => mgr.undo()).not.toThrow();
		expect(mgr.state.bpm).toBe(120);
		expect(onChange).not.toHaveBeenCalled();
	});

	it("redo does nothing when stack is empty", () => {
		expect(() => mgr.redo()).not.toThrow();
		expect(mgr.state.bpm).toBe(120);
		expect(onChange).not.toHaveBeenCalled();
	});
});
