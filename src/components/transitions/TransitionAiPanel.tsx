import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import type { TransitionScene } from "../../lib/video/transitions/types";
import { buildTransitionPrompt, parseAiTransitionResponse } from "../../lib/video/transitions/aiSchema";
import { suggestTransitions, type ClipContext, type TransitionSuggestion } from "../../lib/video/transitions/suggestions";
import { buildPresetScene } from "../../lib/video/transitions/presets";

interface TransitionAiPanelProps {
	scene: TransitionScene;
	onSceneChange: (scene: TransitionScene) => void;
	clipContext?: ClipContext;
}

export function TransitionAiPanel({
	scene,
	onSceneChange,
	clipContext,
}: TransitionAiPanelProps) {
	const [prompt, setPrompt] = useState("");
	const [isGenerating, setIsGenerating] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [progressStep, setProgressStep] = useState(0);
	const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

	useEffect(() => {
		if (isGenerating) {
			setProgressStep(0);
			progressTimerRef.current = setInterval(() => {
				setProgressStep((s) => Math.min(s + 1, 4));
			}, 1200);
		} else {
			if (progressTimerRef.current) {
				clearInterval(progressTimerRef.current);
				progressTimerRef.current = null;
			}
			setProgressStep(0);
		}
		return () => {
			if (progressTimerRef.current) clearInterval(progressTimerRef.current);
		};
	}, [isGenerating]);

	const [selectedMood, setSelectedMood] = useState<ClipContext["mood"]>(clipContext?.mood);
	const [selectedGenre, setSelectedGenre] = useState<ClipContext["genre"]>(clipContext?.genre);

	const suggestions = useMemo(() => {
		const ctx: ClipContext = {
			durationMs: scene.durationMs,
			mood: selectedMood,
			genre: selectedGenre,
			...clipContext,
			...(selectedMood ? { mood: selectedMood } : {}),
			...(selectedGenre ? { genre: selectedGenre } : {}),
		};
		return suggestTransitions(ctx);
	}, [scene.durationMs, selectedMood, selectedGenre, clipContext]);

	const handleApplySuggestion = useCallback((suggestion: TransitionSuggestion) => {
		const preset = buildPresetScene(suggestion.presetId, scene.durationMs);
		if (preset) onSceneChange(preset);
	}, [scene.durationMs, onSceneChange]);

	const handleGenerate = useCallback(async () => {
		if (!prompt.trim()) return;
		setIsGenerating(true);
		setError(null);

		try {
			const { systemPrompt } = buildTransitionPrompt(prompt, {
				width: 1920,
				height: 1080,
				durationMs: scene.durationMs,
			});

			const response = await window.electronAPI?.invokeAi(
				"video-studio:generate_transition",
				prompt,
				{
					systemPrompt,
					width: 1920,
					height: 1080,
					durationMs: scene.durationMs,
				},
			);

			if (response) {
				const parsed = parseAiTransitionResponse(response);
				parsed.metadata = {
					...parsed.metadata,
					aiGenerated: true,
					aiPrompt: prompt,
				};
				onSceneChange(parsed);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Generation failed");
		} finally {
			setIsGenerating(false);
		}
	}, [prompt, scene.durationMs, onSceneChange]);

	const handleRefine = useCallback(async () => {
		if (!prompt.trim()) return;
		setIsGenerating(true);
		setError(null);

		try {
			const { systemPrompt } = buildTransitionPrompt(prompt, {
				width: 1920,
				height: 1080,
				durationMs: scene.durationMs,
			});

			const response = await window.electronAPI?.invokeAi(
				"video-studio:refine_transition",
				prompt,
				{
					systemPrompt,
					existingScene: JSON.stringify(scene),
				},
			);

			if (response) {
				const parsed = parseAiTransitionResponse(response);
				onSceneChange(parsed);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Refinement failed");
		} finally {
			setIsGenerating(false);
		}
	}, [prompt, scene, onSceneChange]);

	return (
		<div className="space-y-4">
			<div>
				<label className="text-xs text-zinc-400 block mb-1">Describe your transition</label>
				<textarea
					value={prompt}
					onChange={(e) => setPrompt(e.target.value)}
					placeholder="e.g., cinematic star iris reveal with gold sparks flying off the edges and a lens distortion effect"
					className="w-full h-24 bg-zinc-800 border border-zinc-700 rounded px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 resize-none"
				/>
			</div>

			<div className="flex gap-2">
				<button
					onClick={handleGenerate}
					disabled={isGenerating || !prompt.trim()}
					className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white text-xs rounded font-medium"
				>
					{isGenerating ? "Generating..." : "Generate New"}
				</button>
				{scene.nodes.length > 0 && (
					<button
						onClick={handleRefine}
						disabled={isGenerating || !prompt.trim()}
						className="flex-1 py-1.5 bg-zinc-700 hover:bg-zinc-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs rounded"
					>
						Refine Current
					</button>
				)}
			</div>

			{isGenerating && (
				<div className="space-y-2">
					<div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
						<div className="h-full bg-blue-500 rounded-full animate-pulse transition-all duration-700" style={{ width: `${Math.min((progressStep + 1) * 25, 95)}%` }} />
					</div>
					<div className="flex justify-between text-[10px]">
						{["Analyzing", "Building nodes", "Adding motion", "Polishing"].map((step, i) => (
							<span key={step} className={progressStep >= i ? "text-blue-400" : "text-zinc-600"}>
								{step}
							</span>
						))}
					</div>
				</div>
			)}

			{error && (
				<p className="text-xs text-red-400 bg-red-900/20 rounded px-2 py-1">{error}</p>
			)}

			{scene.metadata.aiGenerated && scene.metadata.aiPrompt && (
				<div className="bg-zinc-800/50 rounded px-3 py-2">
					<p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1">Generated from</p>
					<p className="text-xs text-zinc-400 italic">"{scene.metadata.aiPrompt}"</p>
				</div>
			)}

			{/* AI Suggestions */}
			<div className="border-t border-zinc-800 pt-3">
				<p className="text-[10px] text-zinc-500 uppercase tracking-wider mb-2">Smart Suggestions</p>
				<div className="flex gap-1 mb-2">
					<select
						value={selectedMood ?? ""}
						onChange={(e) => setSelectedMood((e.target.value || undefined) as ClipContext["mood"])}
						className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-300"
					>
						<option value="">Mood...</option>
						<option value="energetic">Energetic</option>
						<option value="calm">Calm</option>
						<option value="dramatic">Dramatic</option>
						<option value="playful">Playful</option>
						<option value="cinematic">Cinematic</option>
					</select>
					<select
						value={selectedGenre ?? ""}
						onChange={(e) => setSelectedGenre((e.target.value || undefined) as ClipContext["genre"])}
						className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-300"
					>
						<option value="">Genre...</option>
						<option value="music_video">Music Video</option>
						<option value="vlog">Vlog</option>
						<option value="commercial">Commercial</option>
						<option value="narrative">Narrative</option>
						<option value="social">Social</option>
					</select>
				</div>
				{suggestions.length > 0 ? (
					<div className="space-y-1">
						{suggestions.map((s) => (
							<button
								key={s.presetId}
								onClick={() => handleApplySuggestion(s)}
								className="w-full flex items-center gap-2 px-2 py-1.5 bg-zinc-800/50 hover:bg-zinc-800 rounded text-left group"
							>
								<div className="w-1.5 h-1.5 rounded-full bg-blue-500" style={{ opacity: s.confidence }} />
								<div className="flex-1 min-w-0">
									<span className="text-xs text-zinc-300 group-hover:text-white">{s.label}</span>
									<span className="text-[10px] text-zinc-600 ml-2">{s.reason}</span>
								</div>
								<span className="text-[9px] text-zinc-600">{Math.round(s.confidence * 100)}%</span>
							</button>
						))}
					</div>
				) : (
					<p className="text-[10px] text-zinc-600 text-center py-2">Select mood/genre for suggestions</p>
				)}
			</div>
		</div>
	);
}
