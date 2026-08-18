import { useState } from "react";
import { LESSONS, setLessonProgress } from "../../lib/beatlab/onboarding";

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

	const advance = () => {
		const next = stepIndex + 1;
		if (next >= lesson.steps.length) {
			setLessonProgress(lessonId, lesson.steps.length);
			onExit();
		} else {
			setStepIndex(next);
			setLessonProgress(lessonId, next);
		}
	};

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
