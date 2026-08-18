import { useState } from "react";
import { useSettings } from "../hooks/useSettings";
import type { AppSettings } from "../lib/settings/bridge";

function SelectSetting<K extends keyof AppSettings>({
	label,
	description,
	settingKey,
	options,
	settings,
	onUpdate,
}: {
	label: string;
	description: string;
	settingKey: K;
	options: { value: AppSettings[K]; label: string }[];
	settings: AppSettings;
	onUpdate: <T extends keyof AppSettings>(key: T, value: AppSettings[T]) => void;
}) {
	return (
		<div className="flex items-center justify-between p-4 bg-card rounded-xl border border-border">
			<div>
				<p className="text-sm font-semibold text-text-primary">{label}</p>
				<p className="text-xs text-text-muted">{description}</p>
			</div>
			<select
				value={settings[settingKey] as string}
				onChange={(e) => onUpdate(settingKey, e.target.value as AppSettings[K])}
				className="bg-panel text-sm text-text-primary px-3 py-1.5 rounded-lg border border-border focus:border-accent focus:outline-none cursor-pointer"
			>
				{options.map((opt) => (
					<option key={String(opt.value)} value={String(opt.value)}>
						{opt.label}
					</option>
				))}
			</select>
		</div>
	);
}

function ApiKeySetting({
	label,
	description,
	settingKey,
	settings,
	onUpdate,
}: {
	label: string;
	description: string;
	settingKey: "openaiApiKey" | "elevenlabsApiKey";
	settings: AppSettings;
	onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}) {
	const [visible, setVisible] = useState(false);
	const value = settings[settingKey];

	return (
		<div className="flex items-center justify-between gap-4 p-4 bg-card rounded-xl border border-border">
			<div className="shrink-0">
				<p className="text-sm font-semibold text-text-primary">{label}</p>
				<p className="text-xs text-text-muted">{description}</p>
			</div>
			<div className="flex items-center gap-2">
				<input
					type={visible ? "text" : "password"}
					value={value}
					placeholder="Not set"
					onChange={(e) => onUpdate(settingKey, e.target.value)}
					className="w-48 bg-panel text-sm text-text-primary px-3 py-1.5 rounded-lg border border-border focus:border-accent focus:outline-none placeholder:text-text-muted/50"
				/>
				<button
					onClick={() => setVisible((v) => !v)}
					className="text-xs text-text-muted hover:text-text-primary px-2 py-1.5 rounded-md hover:bg-border transition-colors"
				>
					{visible ? "Hide" : "Show"}
				</button>
			</div>
		</div>
	);
}

function SectionHeader({ title }: { title: string }) {
	return (
		<h2
			className="text-xs font-semibold uppercase tracking-[0.2em] mt-8 mb-3 first:mt-0"
			style={{ color: "var(--color-text-muted)" }}
		>
			{title}
		</h2>
	);
}

export function SettingsScreen() {
	const { settings, updateSetting, resetSettings, loading } = useSettings();

	if (loading) {
		return (
			<div className="h-full flex items-center justify-center">
				<p className="text-sm text-text-muted">Loading settings...</p>
			</div>
		);
	}

	return (
		<div className="h-full overflow-y-auto p-8">
			<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">Account</p>
			<h1 className="text-2xl font-bold text-text-primary mb-6">Settings</h1>

			<div className="max-w-xl space-y-3">
				{/* General */}
				<SectionHeader title="General" />
				<SelectSetting
					label="Theme"
					description="App color scheme"
					settingKey="theme"
					options={[
						{ value: "dark", label: "Dark" },
						{ value: "light", label: "Light" },
						{ value: "system", label: "System" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>
				<SelectSetting
					label="Default Resolution"
					description="Export resolution for new projects"
					settingKey="defaultResolution"
					options={[
						{ value: "720p", label: "720p" },
						{ value: "1080p", label: "1080p" },
						{ value: "4k", label: "4K" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>
				<SelectSetting
					label="GPU Acceleration"
					description="Hardware encoding"
					settingKey="gpuAcceleration"
					options={[
						{ value: "auto", label: "Auto" },
						{ value: "on", label: "On" },
						{ value: "off", label: "Off" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>
				<SelectSetting
					label="Auto-Save Interval"
					description="How often to auto-save project state"
					settingKey="autosaveInterval"
					options={[
						{ value: "off", label: "Off" },
						{ value: "30", label: "Every 30s" },
						{ value: "60", label: "Every 1 min" },
						{ value: "120", label: "Every 2 min" },
						{ value: "300", label: "Every 5 min" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>

				{/* AI Configuration */}
				<SectionHeader title="AI Configuration" />
				<SelectSetting
					label="AI Model"
					description="Default model for AI actions"
					settingKey="aiModel"
					options={[
						{ value: "gpt-4.1", label: "GPT-4.1 (Best quality)" },
						{ value: "gpt-4.1-mini", label: "GPT-4.1 Mini (Faster)" },
						{ value: "gpt-4.1-nano", label: "GPT-4.1 Nano (Cheapest)" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>
				<ApiKeySetting
					label="OpenAI API Key"
					description="Override the built-in key (optional)"
					settingKey="openaiApiKey"
					settings={settings}
					onUpdate={updateSetting}
				/>
				<ApiKeySetting
					label="ElevenLabs API Key"
					description="For voice generation features"
					settingKey="elevenlabsApiKey"
					settings={settings}
					onUpdate={updateSetting}
				/>

				{/* Audio */}
				<SectionHeader title="Audio" />
				<SelectSetting
					label="Input Device"
					description="Microphone for recording"
					settingKey="audioInputDevice"
					options={[
						{ value: "default", label: "System Default" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>
				<SelectSetting
					label="Output Device"
					description="Speaker/headphone for playback"
					settingKey="audioOutputDevice"
					options={[
						{ value: "default", label: "System Default" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>
				<SelectSetting
					label="Sample Rate"
					description="Audio quality for recording and playback"
					settingKey="sampleRate"
					options={[
						{ value: "44100", label: "44.1 kHz (CD)" },
						{ value: "48000", label: "48 kHz (Standard)" },
						{ value: "96000", label: "96 kHz (High-res)" },
					]}
					settings={settings}
					onUpdate={updateSetting}
				/>

				{/* Storage */}
				<SectionHeader title="Storage" />
				<div className="flex items-center justify-between p-4 bg-card rounded-xl border border-border">
					<div>
						<p className="text-sm font-semibold text-text-primary">Project Location</p>
						<p className="text-xs text-text-muted">
							{settings.storageLocation || "Default (app data folder)"}
						</p>
					</div>
					<button
						onClick={() => {
							// In Electron, this would open a folder picker dialog
							// For now it's a stub
						}}
						className="text-xs text-accent hover:text-accent-soft px-3 py-1.5 rounded-lg border border-border hover:border-accent transition-colors cursor-pointer"
					>
						Change
					</button>
				</div>

				{/* Reset */}
				<div className="pt-6 border-t border-border">
					<button
						onClick={resetSettings}
						className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text-primary bg-card hover:bg-border rounded-lg border border-border transition-colors cursor-pointer"
					>
						Reset All to Defaults
					</button>
				</div>
			</div>
		</div>
	);
}
