import { isElectron } from "../encoding/rustBridge";

export interface CreditBalance {
	balance: number;
	tier: "free" | "starter" | "creator" | "studio";
	tierStartedAt: string | null;
	updatedAt: string;
}

export interface CreditTransaction {
	id: number;
	action: "purchase" | "subscription_grant" | "ai_consume" | "refund";
	amount: number;
	balanceAfter: number;
	description: string;
	module: string | null;
	aiAction: string | null;
	createdAt: string;
}

export interface RedeemResult {
	success: boolean;
	message: string;
	balance?: CreditBalance;
}

export async function getBalance(): Promise<CreditBalance> {
	if (!isElectron()) return { balance: 0, tier: "free", tierStartedAt: null, updatedAt: "" };
	return window.atlas.invoke("credits_balance") as Promise<CreditBalance>;
}

export async function getHistory(limit?: number): Promise<CreditTransaction[]> {
	if (!isElectron()) return [];
	return window.atlas.invoke("credits_history", limit ? { limit } : undefined) as Promise<CreditTransaction[]>;
}

export async function redeemCode(code: string): Promise<RedeemResult> {
	if (!isElectron()) return { success: false, message: "Credits require the desktop app" };
	return window.atlas.invoke("credits_redeem", { code }) as Promise<RedeemResult>;
}
