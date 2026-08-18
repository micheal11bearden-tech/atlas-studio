interface Plan {
	name: string;
	price: string;
	credits: string;
	features: string[];
	highlight?: boolean;
}

const PLANS: Plan[] = [
	{
		name: "Free",
		price: "$0",
		credits: "10 credits/month",
		features: ["Basic AI actions", "All modules accessible", "720p export"],
	},
	{
		name: "Creator",
		price: "$9.99",
		credits: "200 credits/month",
		features: ["All AI actions", "Priority processing", "1080p export", "No watermark"],
		highlight: true,
	},
	{
		name: "Studio",
		price: "$24.99",
		credits: "Unlimited credits",
		features: ["Everything in Creator", "4K export", "Team sharing", "API access", "Custom models"],
	},
];

interface PlanCardProps {
	currentTier: string;
}

export function PlanCards({ currentTier }: PlanCardProps) {
	return (
		<div className="grid grid-cols-3 gap-4">
			{PLANS.map((plan) => {
				const isCurrent = plan.name.toLowerCase() === currentTier;
				return (
					<div
						key={plan.name}
						className="relative p-5 rounded-xl border transition-all duration-200"
						style={{
							borderColor: plan.highlight
								? "rgba(244, 208, 138, 0.4)"
								: isCurrent
									? "var(--color-accent)"
									: "var(--color-border)",
							background: plan.highlight
								? "rgba(244, 208, 138, 0.04)"
								: "var(--color-card)",
						}}
					>
						{plan.highlight && (
							<span
								className="absolute -top-2.5 left-4 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
								style={{ background: "#f4d08a", color: "#1e1e1e" }}
							>
								Popular
							</span>
						)}
						<h3 className="text-base font-bold text-text-primary">{plan.name}</h3>
						<p className="text-2xl font-bold mt-1" style={{ color: "var(--color-accent-soft)" }}>
							{plan.price}
							<span className="text-xs text-text-muted font-normal">/mo</span>
						</p>
						<p className="text-xs mt-1" style={{ color: "#f4d08a" }}>{plan.credits}</p>
						<ul className="mt-4 space-y-2">
							{plan.features.map((f) => (
								<li key={f} className="text-xs text-text-secondary flex items-center gap-2">
									<span className="text-accent text-[10px]">✓</span>
									{f}
								</li>
							))}
						</ul>
						<button
							className="w-full mt-5 py-2 rounded-lg text-sm font-semibold transition-colors"
							style={{
								background: isCurrent ? "var(--color-border)" : "var(--color-accent)",
								color: isCurrent ? "var(--color-text-muted)" : "#fff",
								cursor: isCurrent ? "default" : "pointer",
							}}
						>
							{isCurrent ? "Current Plan" : "Upgrade"}
						</button>
					</div>
				);
			})}
		</div>
	);
}
