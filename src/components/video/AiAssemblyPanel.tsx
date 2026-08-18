import { useState, useCallback } from "react";
import { useAi } from "../../hooks/useAi";
import { useCredits } from "../../hooks/useCredits";
import { AI_CREDIT_COSTS } from "../../lib/ai/types";
import {
	buildAssemblyRequest,
	buildSuggestTransitionsRequest,
	parseAssemblyResponse,
	parseTransitionsResponse,
	type AssemblyResult,
	type TransitionsResult,
	type ClipDescriptor,
} from "../../lib/video/aiActions";

// ── Style Options ─────────────────────────────────────────

const STYLES = [
	"Cinematic",
	"Fast Cuts",
	"Chill",
	"Documentary",
	"Music Video",
	"Social Media",
] as const;

type VideoStyle = typeof STYLES[number];

// ── Mode ──────────────────────────────────────────────────

type PanelMode = "assembly" | "transitions";

// ── Props ─────────────────────────────────────────────────

interface AiAssemblyPanelProps {
	clips: ClipDescriptor[];
	onApplyAssembly: (result: AssemblyResult) => void;
	onApplyTransitions: (result: TransitionsResult) => void;
}

// ── Component ─────────────────────────────────────────────

export function AiAssemblyPanel({
	clips,
	onApplyAssembly,
	onApplyTransitions,
}: AiAssemblyPanelProps) {
	const { request: aiRequest, isLoading, cancel, lastError, clearError } = useAi();
	const { balance, refreshBalance } = useCredits();

	const [mode, setMode] = useState<PanelMode>("assembly");
	const [style, setStyle] = useState<VideoStyle>("Cinematic");
	const [prompt, setPrompt] = useState("");
	const [lastResult, setLastResult] = useState<string | null>(null);

	const assemblyCost = AI_CREDIT_COSTS["video-studio:ai_assembly"] ?? 5;
	const transitionsCost = AI_CREDIT_COSTS["video-studio:suggest_transitions"] ?? 1;
	const creditCost = mode === "assembly" ? assemblyCost : transitionsCost;
	const hasCredits = (balance?.balance ?? 0) >= creditCost;
	const hasClips = clips.length > 0;

	const handleSubmit = useCallback(async () => {
		if (isLoading || !hasClips || !hasCredits) return;
		clearError();
		setLastResult(null);

		let req;
		if (mode === "assembly") {
			req = buildAssemblyRequest(clips, style, prompt.trim() || undefined);
		} else {
			req = buildSuggestTransitionsRequest(clips, [], prompt.trim() || undefined);
		}

		const response = await aiRequest(req);
		if (!response.success) return;

		if (mode === "assembly") {
			const parsed = parseAssemblyResponse(response.data, clips.length);
			if (parsed.clips.length > 0) {
				onApplyAssembly(parsed);
				setLastResult(parsed.description);
			}
		} else {
			const parsed = parseTransitionsResponse(response.data, clips.length);
			if (parsed.transitions.length > 0) {
				onApplyTransitions(parsed);
				setLastResult(parsed.description);
			}
		}

		await refreshBalance();
		setPrompt("");
	}, [
		isLoading, hasClips, hasCredits, mode, clips, style, prompt,
		aiRequest, clearError, refreshBalance, onApplyAssembly, onApplyTransitions,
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
		<div className="flex flex-col gap-2 p-3 bg-card border border-border rounded-lg">
			{/* Header row: title + mode tabs */}
			<div className="flex items-center justify-between gap-2">
				<div className="flex items-center gap-2">
					<div className="flex items-center justify-center w-5 h-5 rounded bg-brand/20 text-brand text-[10px] font-bold shrink-0">
						AI
					</div>
					<span className="text-[11px] font-semibold text-text-primary">AI Assembly</span>
				</div>
				<div className="flex items-center gap-1">
					{(["assembly", "transitions"] as PanelMode[]).map((m) => (
						<button
							key={m}
							onClick={() => { setMode(m); setLastResult(null); clearError(); }}
							disabled={isLoading}
							className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors disabled:opacity-50 ${
								mode === m
									? "bg-brand/20 border-brand/40 text-brand"
									: "bg-transparent border-border text-text-muted hover:text-text-primary"
							}`}
						>
							{m === "assembly" ? "Assemble" : "Transitions"}
						</button>
					))}
				</div>
			</div>

			{/* Style selector row */}
			{mode === "assembly" && (
				<div className="flex items-center gap-2">
					<span className="text-[10px] text-text-muted shrink-0">Style</span>
					<select
						value={style}
						onChange={(e) => setStyle(e.target.value as VideoStyle)}
						disabled={isLoading}
						className="flex-1 bg-panel border border-border rounded px-2 py-0.5 text-[10px] font-medium text-text-primary outline-none focus:border-accent cursor-pointer disabled:opacity-50"
					>
						{STYLES.map((s) => (
							<option key={s} value={s}>{s}</option>
						))}
					</select>
				</div>
			)}

			{/* Prompt row */}
			<div className="flex items-center gap-2 px-2 py-1 bg-panel/60 border border-border rounded">
				<input
					type="text"
					value={prompt}
					onChange={(e) => setPrompt(e.target.value)}
					onKeyDown={handleKeyDown}
					placeholder={
						mode === "assembly"
							? `Optional: describe your vision for a ${style.toLowerCase()} edit`
							: "Optional: describe transition preferences"
					}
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
						disabled={!hasClips || !hasCredits}
						title={
							!hasClips
								? "Add clips to the timeline first"
								: !hasCredits
								? "Insufficient credits"
								: undefined
						}
						className="px-2.5 py-1 text-[10px] font-semibold rounded bg-brand/20 text-brand border border-brand/30 hover:bg-brand/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
					>
						Go
					</button>
				)}
			</div>

			{/* Status / result line */}
			{(isLoading || lastError || lastResult || !hasClips) && (
				<div className="flex items-center gap-2 px-1 text-[10px]">
					{isLoading && (
						<span className="text-brand animate-pulse">Analyzing clips...</span>
					)}
					{!isLoading && lastError && (
						<span className="text-red-400 truncate">{lastError}</span>
					)}
					{!isLoading && !lastError && lastResult && (
						<span className="text-text-muted truncate">{lastResult}</span>
					)}
					{!isLoading && !lastError && !lastResult && !hasClips && (
						<span className="text-text-muted">Add clips to the timeline to enable AI assembly.</span>
					)}
				</div>
			)}
		</div>
	);
}
