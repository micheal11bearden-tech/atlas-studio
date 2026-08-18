import { useSoundLab, type SoundLabTab } from "../hooks/useSoundLab";
import { AudioScreen } from "./AudioScreen";
import { SpliceLabScreen } from "./SpliceLabScreen";
import { SfxBrowser } from "../components/soundlab/SfxBrowser";
import { VoiceoverPanel } from "../components/soundlab/VoiceoverPanel";

const TABS: { id: SoundLabTab; label: string; icon: string }[] = [
	{ id: "generator", label: "Generator", icon: "🎵" },
	{ id: "editor", label: "Editor", icon: "✂️" },
	{ id: "sfx", label: "SFX", icon: "💥" },
	{ id: "voiceover", label: "Voiceover", icon: "🎙️" },
];

export function SoundLabScreen() {
	const { activeTab, switchTab } = useSoundLab();

	return (
		<div className="h-full flex flex-col">
			{/* Header + Tab Bar */}
			<div className="px-6 pt-4 pb-0 border-b border-border">
				<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">
					Sound Lab
				</p>
				<h1 className="text-2xl font-bold text-text-primary">Audio Workstation</h1>
				<p className="text-sm text-text-muted mt-0.5 mb-3">
					Generate, edit, mix, and record audio
				</p>

				{/* Tab bar */}
				<div className="flex gap-1">
					{TABS.map((tab) => (
						<button
							key={tab.id}
							onClick={() => switchTab(tab.id)}
							className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition-colors ${
								activeTab === tab.id
									? "bg-panel text-accent border-t border-x border-accent/30 -mb-px"
									: "text-text-muted hover:text-text-secondary hover:bg-card/50"
							}`}
						>
							<span className="mr-1.5">{tab.icon}</span>
							{tab.label}
						</button>
					))}
				</div>
			</div>

			{/* Tab content */}
			<div className="flex-1 min-h-0">
				{activeTab === "generator" && <GeneratorTab />}
				{activeTab === "editor" && <EditorTab />}
				{activeTab === "sfx" && <SfxBrowser />}
				{activeTab === "voiceover" && <VoiceoverPanel />}
			</div>
		</div>
	);
}

function GeneratorTab() {
	return <AudioScreen embedded />;
}

function EditorTab() {
	return <SpliceLabScreen embedded />;
}
