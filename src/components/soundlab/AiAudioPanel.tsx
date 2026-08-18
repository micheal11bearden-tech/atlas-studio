import { useState, useCallback } from "react";
import { useAi } from "../../hooks/useAi";
import { useCredits } from "../../hooks/useCredits";
import { AI_CREDIT_COSTS } from "../../lib/ai/types";
import {
	buildFindSfxRequest,
	buildCleanAudioRequest,
	buildAiSuggestionsRequest,
	parseFindSfxResponse,
	parseCleanAudioResponse,
	parseAiSuggestionsResponse,
	type SoundLabAiContext,
	type FindSfxResponse,
	type CleanAudioResponse,
	type AiSuggestionResponse,
} from "../../lib/soundlab/aiActions";

type AiAction = "find_sfx" | "clean_audio" | "ai_suggestions";

const ACTIONS: { id: AiAction; label: string; placeholder: string; creditKey: string }[] = [
	{
		id: "find_sfx",
		label: "Find SFX",
		placeholder: "Describe the sound you need...",
		creditKey: "sound-lab:find_sfx",
	},
	{
		id: "clean_audio",
		label: "Clean Audio",
		placeholder: "Describe what needs fixing (e.g., remove hiss, warm up vocals)...",
		creditKey: "sound-lab:clean_audio",
	},
	{
		id: "ai_suggestions",
		label: "Suggestions",
		placeholder: "Ask for creative ideas or next steps...",
		creditKey: "sound-lab:ai_suggestions",
	},
];

type AiResult = FindSfxResponse | CleanAudioResponse | AiSuggestionResponse;

interface AiAudioPanelProps {
	context: SoundLabAiContext;
	onSfxResult?: (result: FindSfxResponse) => void;
	onCleanResult?: (result: CleanAudioResponse) => void;
	onSuggestResult?: (result: AiSuggestionResponse) => void;
}

export function AiAudioPanel({ context, onSfxResult, onCleanResult, onSuggestResult }: AiAudioPanelProps) {
	const { request, isLoading, cancel, lastError } = useAi();
	const { balance } = useCredits();
	const [action, setAction] = useState<AiAction>("find_sfx");
	const [prompt, setPrompt] = useState("");
	const [result, setResult] = useState<{ action: AiAction; data: AiResult } | null>(null);

	const currentAction = ACTIONS.find((a) => a.id === action)!;
	const cost = AI_CREDIT_COSTS[currentAction.creditKey] ?? 1;
	const canAfford = (balance?.balance ?? 0) >= cost;

	const handleSubmit = useCallback(async () => {
		if (!prompt.trim() || isLoading || !canAfford) return;

		let aiRequest;
		switch (action) {
			case "find_sfx":
				aiRequest = buildFindSfxRequest(context, prompt.trim());
				break;
			case "clean_audio":
				aiRequest = buildCleanAudioRequest(context, prompt.trim());
				break;
			case "ai_suggestions":
				aiRequest = buildAiSuggestionsRequest(context, prompt.trim());
				break;
		}

		const response = await request(aiRequest);
		if (!response.success) return;

		let parsed: AiResult;
		switch (action) {
			case "find_sfx":
				parsed = parseFindSfxResponse(response.data);
				onSfxResult?.(parsed as FindSfxResponse);
				break;
			case "clean_audio":
				parsed = parseCleanAudioResponse(response.data);
				onCleanResult?.(parsed as CleanAudioResponse);
				break;
			case "ai_suggestions":
				parsed = parseAiSuggestionsResponse(response.data);
				onSuggestResult?.(parsed as AiSuggestionResponse);
				break;
		}
		setResult({ action, data: parsed! });
	}, [prompt, isLoading, canAfford, action, context, request, onSfxResult, onCleanResult, onSuggestResult]);

	return (
		<div className="border-t border-border bg-card/50 px-4 py-3">
			<div className="flex items-center gap-2">
				{/* Action selector */}
				<select
					value={action}
					onChange={(e) => { setAction(e.target.value as AiAction); setResult(null); }}
					className="bg-panel border border-border rounded-lg px-2 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
				>
					{ACTIONS.map((a) => (
						<option key={a.id} value={a.id}>{a.label}</option>
					))}
				</select>

				{/* Prompt input */}
				<input
					type="text"
					value={prompt}
					onChange={(e) => setPrompt(e.target.value)}
					onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); if (e.key === "Escape") cancel(); }}
					placeholder={currentAction.placeholder}
					disabled={isLoading}
					className="flex-1 bg-panel border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted/50 focus:outline-none focus:border-accent disabled:opacity-50"
				/>

				{/* Credit cost badge */}
				<span className={`text-[10px] font-medium px-2 py-1 rounded-full border ${
					canAfford
						? "border-accent/30 text-accent-soft bg-accent/10"
						: "border-red-500/30 text-red-400 bg-red-500/10"
				}`}>
					{cost} cr
				</span>

				{/* Submit / Cancel */}
				{isLoading ? (
					<button
						onClick={cancel}
						className="px-3 py-1.5 text-xs font-medium text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-lg transition-colors"
					>
						Cancel
					</button>
				) : (
					<button
						onClick={handleSubmit}
						disabled={!prompt.trim() || !canAfford}
						className="px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent-soft rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
					>
						Generate
					</button>
				)}
			</div>

			{/* Error */}
			{lastError && (
				<p className="text-[10px] text-red-400 mt-1.5">{lastError}</p>
			)}

			{/* Result display */}
			{result && (
				<div className="mt-2 p-2 bg-panel rounded-lg border border-border">
					{result.action === "find_sfx" && (
						<SfxResults data={result.data as FindSfxResponse} />
					)}
					{result.action === "clean_audio" && (
						<CleanResults data={result.data as CleanAudioResponse} />
					)}
					{result.action === "ai_suggestions" && (
						<SuggestionResults data={result.data as AiSuggestionResponse} />
					)}
				</div>
			)}
		</div>
	);
}

function SfxResults({ data }: { data: FindSfxResponse }) {
	return (
		<div>
			<p className="text-[10px] text-text-muted mb-1">{data.description}</p>
			<div className="flex flex-wrap gap-1">
				{data.suggestions.map((s, i) => (
					<span
						key={i}
						className="px-2 py-0.5 text-[10px] bg-accent/10 text-accent-soft border border-accent/20 rounded-full"
						title={s.reason}
					>
						{s.query} ({s.category})
					</span>
				))}
			</div>
		</div>
	);
}

function CleanResults({ data }: { data: CleanAudioResponse }) {
	return (
		<div>
			<p className="text-[10px] text-text-muted mb-1">{data.description}</p>
			<div className="space-y-1">
				{data.steps.map((s, i) => (
					<div key={i} className="flex items-center gap-2 text-[10px]">
						<span className="font-mono text-accent-soft bg-accent/10 px-1.5 py-0.5 rounded">
							{s.effect}
						</span>
						<span className="text-text-secondary">{s.reason}</span>
					</div>
				))}
			</div>
		</div>
	);
}

function SuggestionResults({ data }: { data: AiSuggestionResponse }) {
	return (
		<div>
			<p className="text-[10px] text-text-muted mb-1">{data.description}</p>
			<div className="space-y-1">
				{data.suggestions.map((s, i) => (
					<div key={i} className="text-[10px]">
						<span className="font-semibold text-text-primary">{s.label}</span>
						<span className="text-text-muted ml-1">— {s.detail}</span>
					</div>
				))}
			</div>
		</div>
	);
}
