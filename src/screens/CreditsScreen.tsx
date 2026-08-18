import { useEffect, useState } from "react";
import { useCreditsContext } from "../context/CreditsContext";
import { CreditBadge } from "../components/credits/CreditBadge";
import { PlanCards } from "../components/credits/PlanCard";
import { CreditPackCards } from "../components/credits/CreditPackCard";
import { UsageHistory } from "../components/credits/UsageHistory";

export function CreditsScreen() {
	const { balance, history, loading, refreshBalance, refreshHistory, redeem } = useCreditsContext();
	const [redeemCode, setRedeemCode] = useState("");
	const [redeemStatus, setRedeemStatus] = useState<{ msg: string; ok: boolean } | null>(null);
	const [redeeming, setRedeeming] = useState(false);

	useEffect(() => {
		refreshBalance();
		refreshHistory(50);
	}, [refreshBalance, refreshHistory]);

	const handleRedeem = async () => {
		if (!redeemCode.trim()) return;
		setRedeeming(true);
		setRedeemStatus(null);
		try {
			const result = await redeem(redeemCode.trim());
			setRedeemStatus({ msg: result.message, ok: result.success });
			if (result.success) setRedeemCode("");
		} finally {
			setRedeeming(false);
		}
	};

	return (
		<div className="h-full overflow-y-auto p-8">
			{/* Header */}
			<div className="flex items-center justify-between mb-8">
				<div>
					<p className="text-xs uppercase tracking-widest text-brand font-semibold mb-1">Account</p>
					<h1 className="text-2xl font-bold text-text-primary">Credits & Plans</h1>
				</div>
				{balance && <CreditBadge balance={balance.balance} tier={balance.tier} />}
			</div>

			<div className="max-w-4xl space-y-10">
				{/* Plans */}
				<section>
					<h2
						className="text-xs font-semibold uppercase tracking-[0.2em] mb-4"
						style={{ color: "var(--color-text-muted)" }}
					>
						Plans
					</h2>
					<PlanCards currentTier={balance?.tier ?? "free"} />
				</section>

				{/* Credit Packs */}
				<section>
					<h2
						className="text-xs font-semibold uppercase tracking-[0.2em] mb-4"
						style={{ color: "var(--color-text-muted)" }}
					>
						Buy Credits
					</h2>
					<CreditPackCards />
				</section>

				{/* Redeem Code */}
				<section>
					<h2
						className="text-xs font-semibold uppercase tracking-[0.2em] mb-4"
						style={{ color: "var(--color-text-muted)" }}
					>
						Redeem Code
					</h2>
					<div
						className="flex items-center gap-3 p-4 rounded-xl border"
						style={{ borderColor: "var(--color-border)", background: "var(--color-card)" }}
					>
						<input
							type="text"
							value={redeemCode}
							onChange={(e) => setRedeemCode(e.target.value)}
							onKeyDown={(e) => e.key === "Enter" && handleRedeem()}
							placeholder="Enter redemption code"
							className="flex-1 bg-panel text-sm text-text-primary px-3 py-2 rounded-lg border border-border focus:border-accent focus:outline-none placeholder:text-text-muted/50"
						/>
						<button
							onClick={handleRedeem}
							disabled={redeeming || !redeemCode.trim()}
							className="px-5 py-2 rounded-lg text-sm font-semibold transition-colors"
							style={{
								background: "var(--color-accent)",
								color: "#fff",
								opacity: redeeming || !redeemCode.trim() ? 0.5 : 1,
								cursor: redeeming ? "wait" : "pointer",
							}}
						>
							{redeeming ? "Redeeming..." : "Redeem"}
						</button>
					</div>
					{redeemStatus && (
						<p
							className="text-xs mt-2 px-1"
							style={{ color: redeemStatus.ok ? "#10b981" : "#ef4444" }}
						>
							{redeemStatus.msg}
						</p>
					)}
				</section>

				{/* Usage History */}
				<section>
					<h2
						className="text-xs font-semibold uppercase tracking-[0.2em] mb-4"
						style={{ color: "var(--color-text-muted)" }}
					>
						Usage History
					</h2>
					<UsageHistory transactions={history} loading={loading} />
				</section>
			</div>
		</div>
	);
}
