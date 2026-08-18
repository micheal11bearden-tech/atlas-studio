export function SubscriptionScreen() {
	return (
		<div className="h-full overflow-y-auto p-8">
			<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">Account</p>
			<h1 className="text-2xl font-bold text-text-primary mb-6">Subscriptions</h1>

			<div className="grid grid-cols-3 gap-6 max-w-3xl">
				{[
					{
						name: "Free",
						price: "$0",
						features: ["5 exports/month", "720p max", "Watermark"],
						current: true,
					},
					{
						name: "Pro",
						price: "$9.99",
						features: ["Unlimited exports", "4K resolution", "No watermark", "Priority rendering"],
						current: false,
					},
					{
						name: "Studio",
						price: "$24.99",
						features: ["Everything in Pro", "API access", "Team collaboration", "Custom branding"],
						current: false,
					},
				].map((plan) => (
					<div
						key={plan.name}
						className={`p-6 rounded-xl border ${
							plan.current
								? "border-accent bg-sidebar-active-start"
								: "border-border bg-card"
						}`}
					>
						<h3 className="text-lg font-bold text-text-primary">{plan.name}</h3>
						<p className="text-2xl font-bold text-accent-soft mt-1">
							{plan.price}
							<span className="text-xs text-text-muted font-normal">/mo</span>
						</p>
						<ul className="mt-4 space-y-2">
							{plan.features.map((f) => (
								<li key={f} className="text-sm text-text-secondary flex items-center gap-2">
									<span className="text-accent text-xs">✓</span>
									{f}
								</li>
							))}
						</ul>
						<button
							className={`w-full mt-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
								plan.current
									? "bg-border text-text-muted cursor-default"
									: "bg-accent hover:bg-accent-soft text-white cursor-pointer"
							}`}
						>
							{plan.current ? "Current Plan" : "Upgrade"}
						</button>
					</div>
				))}
			</div>
		</div>
	);
}
