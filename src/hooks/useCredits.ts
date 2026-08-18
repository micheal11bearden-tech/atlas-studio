import { useState, useCallback } from "react";
import {
	getBalance,
	getHistory,
	redeemCode,
	type CreditBalance,
	type CreditTransaction,
} from "../lib/credits/bridge";

export function useCredits() {
	const [balance, setBalance] = useState<CreditBalance | null>(null);
	const [history, setHistory] = useState<CreditTransaction[]>([]);
	const [loading, setLoading] = useState(false);

	const refreshBalance = useCallback(async () => {
		const result = await getBalance();
		setBalance(result);
		return result;
	}, []);

	const refreshHistory = useCallback(async (limit?: number) => {
		setLoading(true);
		try {
			const result = await getHistory(limit);
			setHistory(result);
		} finally {
			setLoading(false);
		}
	}, []);

	const redeem = useCallback(async (code: string) => {
		const result = await redeemCode(code);
		if (result.success && result.balance) {
			setBalance(result.balance);
		}
		return result;
	}, []);

	return { balance, history, loading, refreshBalance, refreshHistory, redeem };
}
