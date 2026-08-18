import { useCreditsContext } from "../../context/CreditsContext";

interface AiCreditCostProps {
	cost: number;
	label?: string;
}

export function AiCreditCost({ cost, label }: AiCreditCostProps) {
	const { hasEnough } = useCreditsContext();
	const canAfford = hasEnough(cost);

	return (
		<span
			className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold"
			style={{
				background: canAfford ? "rgba(244, 208, 138, 0.1)" : "rgba(239, 68, 68, 0.1)",
				color: canAfford ? "#f4d08a" : "#ef4444",
				border: `1px solid ${canAfford ? "rgba(244, 208, 138, 0.25)" : "rgba(239, 68, 68, 0.25)"}`,
			}}
		>
			<span>{cost}</span>
			<span style={{ opacity: 0.7 }}>{label ?? "credits"}</span>
		</span>
	);
}
