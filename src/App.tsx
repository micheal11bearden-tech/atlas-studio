import { useEffect, useState } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import { Sidebar } from "./components/Sidebar";
import { WelcomeModal } from "./components/shared/WelcomeModal";
import { HomeScreen } from "./screens/HomeScreen";
import { VideoStudioScreen } from "./screens/VideoStudioScreen";
import { BeatLabScreen } from "./screens/BeatLabScreen";
import { VideoSpotScreen } from "./screens/VideoSpotScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { CreditsScreen } from "./screens/CreditsScreen";
import { ImageLabScreen } from "./screens/ImageLabScreen";
import { SoundLabScreen } from "./screens/SoundLabScreen";
import { useTheme } from "./hooks/useTheme";
import { getAppSettings, updateAppSettings } from "./lib/settings/bridge";

export default function App() {
	useTheme();
	const [showWelcome, setShowWelcome] = useState(false);

	useEffect(() => {
		getAppSettings().then((settings) => {
			if (!settings.hasSeenWelcome) setShowWelcome(true);
		});
	}, []);

	function dismissWelcome() {
		setShowWelcome(false);
		updateAppSettings({ hasSeenWelcome: true });
	}

	return (
		<HashRouter>
			<div className="flex h-screen w-screen overflow-hidden bg-panel">
				<Sidebar />
				<main className="flex-1 min-w-0 overflow-hidden">
					<Routes>
						<Route path="/" element={<HomeScreen />} />
						<Route path="/editor" element={<VideoStudioScreen />} />
						<Route path="/sound-lab" element={<SoundLabScreen />} />
						<Route path="/beat-lab" element={<BeatLabScreen />} />
						<Route path="/video-spot" element={<VideoSpotScreen />} />
						<Route path="/image-lab" element={<ImageLabScreen />} />
						<Route path="/credits" element={<CreditsScreen />} />
						<Route path="/settings" element={<SettingsScreen />} />
					</Routes>
				</main>
				{showWelcome && <WelcomeModal onDismiss={dismissWelcome} />}
			</div>
		</HashRouter>
	);
}
