import { useNavigate } from "react-router-dom";

const ACTIONS = [
	{ icon: "🎬", label: "Video Studio", description: "Edit & record video", path: "/editor" },
	{ icon: "🥁", label: "Beat Lab", description: "Produce beats & melodies", path: "/beat-lab" },
	{ icon: "🔊", label: "Sound Lab", description: "Audio tools & SFX", path: "/sound-lab" },
	{ icon: "🖼️", label: "Image Lab", description: "Graphics & design", path: "/image-lab" },
] as const;

export function QuickActions() {
	const navigate = useNavigate();

	return (
		<section>
			<h2
				className="text-xs font-semibold uppercase tracking-[0.2em] mb-4"
				style={{ color: "var(--color-text-muted)" }}
			>
				Quick Actions
			</h2>
			<div className="grid grid-cols-4 gap-3">
				{ACTIONS.map((action) => (
					<button
						key={action.path}
						onClick={() => navigate(action.path)}
						className="group flex flex-col items-center gap-2.5 p-5 rounded-xl border cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
						style={{
							borderColor: "var(--color-border)",
							background: "rgba(42, 42, 42, 0.45)",
						}}
					>
						<span className="text-2xl grayscale-[20%] group-hover:grayscale-0 transition-all duration-200">
							{action.icon}
						</span>
						<div className="text-center">
							<p className="text-sm font-semibold text-text-primary group-hover:text-brand transition-colors">
								{action.label}
							</p>
							<p className="text-[11px] mt-0.5" style={{ color: "var(--color-text-muted)" }}>
								{action.description}
							</p>
						</div>
					</button>
				))}
			</div>
		</section>
	);
}
