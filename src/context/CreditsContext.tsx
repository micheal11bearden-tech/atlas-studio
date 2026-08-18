import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import {
	getBalance,
	getHistory,
	redeemCode,
	type CreditBalance,
	type CreditTransaction,
	type RedeemResult,
} from "../lib/credits/bridge";

interface CreditsContextValue {
	balance: CreditBalance | null;
	history: CreditTransaction[];
	loading: boolean;
	refreshBalance: () => Promise<CreditBalance>;
	refreshHistory: (limit?: number) => Promise<void>;
	redeem: (code: string) => Promise<RedeemResult>;
	hasEnough: (cost: number) => boolean;
}

const CreditsContext = createContext<CreditsContextValue | null>(null);

export function CreditsProvider({ children }: { children: ReactNode }) {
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

	const hasEnough = useCallback((cost: number) => {
		return (balance?.balance ?? 0) >= cost;
	}, [balance]);

	useEffect(() => {
		refreshBalance();
	}, [refreshBalance]);

	return (
		<CreditsContext.Provider value={{
			balance,
			history,
			loading,
			refreshBalance,
			refreshHistory,
			redeem,
			hasEnough,
		}}>
			{children}
		</CreditsContext.Provider>
	);
}

export function useCreditsContext(): CreditsContextValue {
	const ctx = useContext(CreditsContext);
	if (!ctx) throw new Error("useCreditsContext must be used within CreditsProvider");
	return ctx;
}
