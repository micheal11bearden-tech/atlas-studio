import { useState, useCallback, useRef } from "react";
import { useAi } from "../../hooks/useAi";
import { useCredits } from "../../hooks/useCredits";
import { AI_CREDIT_COSTS } from "../../lib/ai/types";
import {
	buildGeneratePatternRequest,
	buildGenerateMelodyRequest,
	buildSuggestChordsRequest,
	buildGenerateArrangementRequest,
	buildRemixSectionRequest,
	parsePatternResponse,
	parseMelodyResponse,
	parseChordResponse,
	parseArrangementResponse,
	parseRemixResponse,
	melodyToPianoNotes,
	arrangementToBlocks,
	type BeatLabAiContext,
	type ChordResponse,
} from "../../lib/beatlab/aiActions";
import type { BeatPattern, PianoNote } from "../../hooks/useBeatLab";
import type { ArrangementBlock } from "../../hooks/useArrangement";

// ── Action Definitions ────────────────────────────────────

interface AiAction {
	id: string;
	label: string;
	description: string;
	costKey: string;
	placeholder: string;
}

const AI_ACTIONS: AiAction[] = [
	{
		id: "generate_pattern",
		label: "Pattern",
		description: "Generate a drum/melodic pattern",
		costKey: "beat-lab:generate_pattern",
		placeholder: "e.g. \"Trap beat with rolling hi-hats and 808 bass\"",
	},
	{
		id: "generate_melody",
		label: "Melody",
		description: "Generate a melody for the selected track",
		costKey: "beat-lab:generate_melody",
		placeholder: "e.g. \"Dark minor arpeggio, fast rhythm\"",
	},
	{
		id: "suggest_chords",
		label: "Chords",
		description: "Suggest a chord progression",
		costKey: "beat-lab:suggest_chords",
		placeholder: "e.g. \"Emotional pop progression in C minor\"",
	},
	{
		id: "generate_arrangement",
		label: "Arrange",
		description: "Generate a full song arrangement",
		costKey: "beat-lab:generate_arrangement",
		placeholder: "e.g. \"EDM structure with build-up and drop\"",
	},
	{
		id: "remix_section",
		label: "Remix",
		description: "Remix the current pattern",
		costKey: "beat-lab:remix_section",
		placeholder: "e.g. \"Make it more syncopated\" or \"Double-time the hi-hats\"",
	},
];

// ── Props ─────────────────────────────────────────────────

interface AiPromptBarProps {
	context: BeatLabAiContext;
	selectedTrack: number;
	patterns: BeatPattern[];
	onApplyPattern: (grid: number[][]) => void;
	onApplyMelody: (trackIndex: number, notes: PianoNote[]) => void;
	onApplyChords: (chords: ChordResponse) => void;
	onApplyArrangement: (blocks: ArrangementBlock[]) => void;
	onApplyRemix: (grid: number[][], noteGrid: number[][]) => void;
}

export function AiPromptBar({
	context,
	selectedTrack,
	patterns,
	onApplyPattern,
	onApplyMelody,
	onApplyChords,
	onApplyArrangement,
	onApplyRemix,
}: AiPromptBarProps) {
	const { request: aiRequest, isLoading, cancel, lastError, clearError } = useAi();
	const { balance, refreshBalance } = useCredits();
	const [prompt, setPrompt] = useState("");
	const [actionIndex, setActionIndex] = useState(0);
	const [lastResult, setLastResult] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	const currentAction = AI_ACTIONS[actionIndex];
	const creditCost = AI_CREDIT_COSTS[currentAction.costKey] ?? 1;
	const hasCredits = (balance?.balance ?? 0) >= creditCost;

	const handleSubmit = useCallback(async () => {
		if (!prompt.trim() || isLoading) return;
		clearError();
		setLastResult(null);

		let req;
		switch (currentAction.id) {
			case "generate_pattern":
				req = buildGeneratePatternRequest(context, prompt);
				break;
			case "generate_melody":
				req = buildGenerateMelodyRequest(context, prompt, selectedTrack);
				break;
			case "suggest_chords":
				req = buildSuggestChordsRequest(context, prompt);
				break;
			case "generate_arrangement":
				req = buildGenerateArrangementRequest(context, prompt, patterns);
				break;
			case "remix_section":
				req = buildRemixSectionRequest(context, prompt);
				break;
			default:
				return;
		}

		const response = await aiRequest(req);
		if (!response.success) return;

		switch (currentAction.id) {
			case "generate_pattern": {
				const parsed = parsePatternResponse(response.data);
				if (parsed) {
					onApplyPattern(parsed.grid);
					setLastResult(parsed.description);
				}
				break;
			}
			case "generate_melody": {
				const parsed = parseMelodyResponse(response.data, context.stepCount);
				if (parsed) {
					onApplyMelody(parsed.trackIndex, melodyToPianoNotes(parsed));
					setLastResult(parsed.description);
				}
				break;
			}
			case "suggest_chords": {
				const parsed = parseChordResponse(response.data);
				if (parsed) {
					onApplyChords(parsed);
					setLastResult(`${parsed.progression} — ${parsed.description}`);
				}
				break;
			}
			case "generate_arrangement": {
				const parsed = parseArrangementResponse(response.data);
				if (parsed) {
					onApplyArrangement(arrangementToBlocks(parsed, patterns));
					setLastResult(parsed.description);
				}
				break;
			}
			case "remix_section": {
				const parsed = parseRemixResponse(response.data, context.stepCount);
				if (parsed) {
					onApplyRemix(parsed.grid, parsed.noteGrid);
					setLastResult(parsed.description);
				}
				break;
			}
		}

		await refreshBalance();
		setPrompt("");
	}, [
		prompt, isLoading, currentAction, context, selectedTrack, patterns,
		aiRequest, clearError, refreshBalance,
		onApplyPattern, onApplyMelody, onApplyChords, onApplyArrangement, onApplyRemix,
	]);

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			handleSubmit();
		}
		if (e.key === "Escape") {
			if (isLoading) cancel();
			else setPrompt("");
		}
	};

	return (
		<div className="flex flex-col gap-1">
			{/* Main bar */}
			<div className="flex items-center gap-2 px-3 py-1.5 bg-panel/50 border border-border rounded-lg">
				{/* AI icon */}
				<div className="flex items-center justify-center w-5 h-5 rounded bg-brand/20 text-brand text-[10px] font-bold shrink-0">
					AI
				</div>

				{/* Action selector */}
				<select
					value={actionIndex}
					onChange={(e) => setActionIndex(Number(e.target.value))}
					className="bg-card border border-border rounded px-1.5 py-0.5 text-[10px] font-semibold text-text-primary outline-none cursor-pointer"
					disabled={isLoading}
				>
					{AI_ACTIONS.map((action, i) => (
						<option key={action.id} value={i}>
							{action.label}
						</option>
					))}
				</select>

				{/* Prompt input */}
				<input
					ref={inputRef}
					type="text"
					value={prompt}
					onChange={(e) => setPrompt(e.target.value)}
					onKeyDown={handleKeyDown}
					placeholder={currentAction.placeholder}
					disabled={isLoading}
					className="flex-1 bg-transparent text-[11px] text-text-primary placeholder:text-text-muted/50 outline-none min-w-0"
				/>

				{/* Credit cost badge */}
				<div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${
					hasCredits ? "bg-brand/10 text-brand" : "bg-red-500/10 text-red-400"
				}`}>
					<span>{creditCost}</span>
					<span className="opacity-70">cr</span>
				</div>

				{/* Submit / Cancel */}
				{isLoading ? (
					<button
						onClick={cancel}
						className="px-2.5 py-1 text-[10px] font-semibold rounded bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors shrink-0"
					>
						Cancel
					</button>
				) : (
					<button
						onClick={handleSubmit}
						disabled={!prompt.trim() || !hasCredits}
						className="px-2.5 py-1 text-[10px] font-semibold rounded bg-brand/20 text-brand border border-brand/30 hover:bg-brand/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
					>
						Generate
					</button>
				)}
			</div>

			{/* Status line */}
			{(isLoading || lastError || lastResult) && (
				<div className="flex items-center gap-2 px-3 text-[10px]">
					{isLoading && (
						<span className="text-brand animate-pulse">Generating...</span>
					)}
					{lastError && (
						<span className="text-red-400">{lastError}</span>
					)}
					{lastResult && !isLoading && !lastError && (
						<span className="text-text-muted truncate">{lastResult}</span>
					)}
				</div>
			)}
		</div>
	);
}
