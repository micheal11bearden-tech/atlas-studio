import type { CreditTransaction } from "../../lib/credits/bridge";

const ACTION_LABELS: Record<string, string> = {
	purchase: "Purchase",
	subscription_grant: "Monthly Grant",
	ai_consume: "AI Usage",
	refund: "Refund",
};

const ACTION_COLORS: Record<string, string> = {
	purchase: "#3b82f6",
	subscription_grant: "#10b981",
	ai_consume: "#f59e0b",
	refund: "#8b5cf6",
};

interface UsageHistoryProps {
	transactions: CreditTransaction[];
	loading: boolean;
}

export function UsageHistory({ transactions, loading }: UsageHistoryProps) {
	if (loading) {
		return (
			<div className="py-8 text-center">
				<p className="text-sm text-text-muted">Loading history...</p>
			</div>
		);
	}

	if (transactions.length === 0) {
		return (
			<div className="py-8 text-center">
				<p className="text-sm text-text-muted">No transactions yet</p>
				<p className="text-xs text-text-tertiary mt-1">AI actions and purchases will appear here</p>
			</div>
		);
	}

	return (
		<div className="space-y-1">
			{transactions.map((tx) => (
				<div
					key={tx.id}
					className="flex items-center justify-between px-4 py-3 rounded-lg"
					style={{ background: "rgba(42, 42, 42, 0.3)" }}
				>
					<div className="flex items-center gap-3">
						<div
							className="w-2 h-2 rounded-full shrink-0"
							style={{ background: ACTION_COLORS[tx.action] ?? "#6b7280" }}
						/>
						<div>
							<p className="text-sm text-text-primary">
								{tx.description || ACTION_LABELS[tx.action] || tx.action}
							</p>
							{tx.module && (
								<p className="text-[10px] text-text-muted uppercase tracking-wider">
									{tx.module}{tx.aiAction ? ` · ${tx.aiAction}` : ""}
								</p>
							)}
						</div>
					</div>
					<div className="text-right">
						<p
							className="text-sm font-semibold"
							style={{ color: tx.amount >= 0 ? "#10b981" : "#ef4444" }}
						>
							{tx.amount >= 0 ? "+" : ""}{tx.amount}
						</p>
						<p className="text-[10px] text-text-muted">
							{new Date(tx.createdAt).toLocaleDateString()}
						</p>
					</div>
				</div>
			))}
		</div>
	);
}
