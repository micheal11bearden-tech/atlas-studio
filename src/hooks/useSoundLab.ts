import { useState, useCallback } from "react";

export type SoundLabTab = "generator" | "editor" | "sfx" | "voiceover";

export function useSoundLab() {
	const [activeTab, setActiveTab] = useState<SoundLabTab>("generator");

	const switchTab = useCallback((tab: SoundLabTab) => {
		setActiveTab(tab);
	}, []);

	return {
		activeTab,
		switchTab,
	};
}
