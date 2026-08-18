import { useCreditsContext } from "../../context/CreditsContext";
import { useProjectContext } from "../../context/ProjectContext";

export function StatsBar() {
	const { balance } = useCreditsContext();
	const { recentProjects } = useProjectContext();

	const stats = [
		{
			label: "Projects",
			value: recentProjects.length.toString(),
			color: "var(--color-accent)",
		},
		{
			label: "AI Credits",
			value: balance ? balance.balance.toString() : "—",
			color: "#f4d08a",
		},
		{
			label: "Tier",
			value: balance ? balance.tier.charAt(0).toUpperCase() + balance.tier.slice(1) : "—",
			color: "#5aa7ff",
		},
	];

	return (
		<section>
			<div className="flex items-center gap-3">
				{stats.map((stat) => (
					<div
						key={stat.label}
						className="flex-1 flex items-center gap-3 px-4 py-3 rounded-xl border"
						style={{
							borderColor: "var(--color-border)",
							background: "rgba(42, 42, 42, 0.3)",
						}}
					>
						<div
							className="w-2 h-2 rounded-full shrink-0"
							style={{ background: stat.color }}
						/>
						<div>
							<p className="text-lg font-bold text-text-primary leading-tight">
								{stat.value}
							</p>
							<p className="text-[10px] uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
								{stat.label}
							</p>
						</div>
					</div>
				))}
			</div>
		</section>
	);
}
