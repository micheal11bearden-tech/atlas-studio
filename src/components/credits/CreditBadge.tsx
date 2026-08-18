interface CreditBadgeProps {
	balance: number;
	tier?: string;
}

export function CreditBadge({ balance, tier }: CreditBadgeProps) {
	const tierColors: Record<string, string> = {
		free: "#6b7280",
		starter: "#3b82f6",
		creator: "#8b5cf6",
		studio: "#f59e0b",
	};

	const color = tierColors[tier ?? "free"] ?? tierColors.free;

	return (
		<div style={{
			display: "inline-flex",
			alignItems: "center",
			gap: "6px",
			padding: "4px 10px",
			borderRadius: "12px",
			background: `${color}20`,
			border: `1px solid ${color}40`,
			fontSize: "12px",
			fontWeight: 600,
			color,
		}}>
			<span>{balance}</span>
			<span style={{ opacity: 0.7, fontSize: "10px", textTransform: "uppercase" }}>credits</span>
		</div>
	);
}
