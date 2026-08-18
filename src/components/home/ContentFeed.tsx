import { useNavigate } from "react-router-dom";

const TEMPLATES = [
	{ name: "Music Video", icon: "🎤", description: "Beat-synced visuals with AI", path: "/editor" },
	{ name: "Short Form", icon: "📱", description: "TikTok, Reels, Shorts", path: "/editor" },
	{ name: "Beat Tape", icon: "🎹", description: "Produce & export beats", path: "/beat-lab" },
	{ name: "Sound Design", icon: "🎛️", description: "Layer & mix audio", path: "/sound-lab" },
	{ name: "Album Art", icon: "🎨", description: "Cover art & promo graphics", path: "/image-lab" },
	{ name: "Blank Canvas", icon: "✨", description: "Start from scratch", path: "/editor" },
] as const;

export function ContentFeed() {
	const navigate = useNavigate();

	return (
		<section>
			<div className="flex items-baseline justify-between mb-4">
				<h2
					className="text-xs font-semibold uppercase tracking-[0.2em]"
					style={{ color: "var(--color-text-muted)" }}
				>
					New Project
				</h2>
				<span className="text-[11px]" style={{ color: "var(--color-text-tertiary)" }}>
					Choose a template
				</span>
			</div>
			<div className="grid grid-cols-3 gap-3">
				{TEMPLATES.map((tpl) => (
					<button
						key={tpl.name}
						onClick={() => navigate(tpl.path)}
						className="group flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer text-left transition-all duration-200 hover:-translate-y-0.5"
						style={{
							borderColor: "rgba(62, 62, 62, 0.6)",
							background: "rgba(42, 42, 42, 0.45)",
						}}
					>
						<span className="text-xl mt-0.5 grayscale-[30%] group-hover:grayscale-0 transition-all duration-200">
							{tpl.icon}
						</span>
						<div>
							<p className="font-semibold text-sm text-text-primary group-hover:text-brand transition-colors">
								{tpl.name}
							</p>
							<p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
								{tpl.description}
							</p>
						</div>
					</button>
				))}
			</div>
		</section>
	);
}
