import type Database from "better-sqlite3";

export type CreditTier = "free" | "starter" | "creator" | "studio";

export interface CreditBalance {
	balance: number;
	tier: CreditTier;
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

interface BalanceRow {
	balance: number;
	tier: string;
	tier_started_at: string | null;
	updated_at: string;
}

interface TransactionRow {
	id: number;
	action: string;
	amount: number;
	balance_after: number;
	description: string;
	module: string | null;
	ai_action: string | null;
	created_at: string;
}

export class CreditStore {
	constructor(private db: Database.Database) {}

	getBalance(): CreditBalance {
		const row = this.db.prepare("SELECT balance, tier, tier_started_at, updated_at FROM credit_balance WHERE id = 1").get() as BalanceRow;
		return {
			balance: row.balance,
			tier: row.tier as CreditTier,
			tierStartedAt: row.tier_started_at,
			updatedAt: row.updated_at,
		};
	}

	getHistory(limit: number = 50): CreditTransaction[] {
		const rows = this.db.prepare(
			"SELECT * FROM credits ORDER BY id DESC LIMIT ?",
		).all(limit) as TransactionRow[];
		return rows.map((row) => ({
			id: row.id,
			action: row.action as CreditTransaction["action"],
			amount: row.amount,
			balanceAfter: row.balance_after,
			description: row.description,
			module: row.module,
			aiAction: row.ai_action,
			createdAt: row.created_at,
		}));
	}

	hasEnough(cost: number): boolean {
		const { balance } = this.getBalance();
		return balance >= cost;
	}

	deduct(
		cost: number,
		description: string,
		module?: string,
		aiAction?: string,
	): CreditBalance {
		const current = this.getBalance();
		if (current.balance < cost) {
			throw new Error(`Insufficient credits: need ${cost}, have ${current.balance}`);
		}

		const now = new Date().toISOString();
		const newBalance = current.balance - cost;

		this.db.prepare(`
			INSERT INTO credits (action, amount, balance_after, description, module, ai_action, created_at)
			VALUES ('ai_consume', ?, ?, ?, ?, ?, ?)
		`).run(-cost, newBalance, description, module ?? null, aiAction ?? null, now);

		this.db.prepare(
			"UPDATE credit_balance SET balance = ?, updated_at = ? WHERE id = 1",
		).run(newBalance, now);

		return this.getBalance();
	}

	refund(
		amount: number,
		description: string,
		module?: string,
		aiAction?: string,
	): CreditBalance {
		const current = this.getBalance();
		const now = new Date().toISOString();
		const newBalance = current.balance + amount;

		this.db.prepare(`
			INSERT INTO credits (action, amount, balance_after, description, module, ai_action, created_at)
			VALUES ('refund', ?, ?, ?, ?, ?, ?)
		`).run(amount, newBalance, description, module ?? null, aiAction ?? null, now);

		this.db.prepare(
			"UPDATE credit_balance SET balance = ?, updated_at = ? WHERE id = 1",
		).run(newBalance, now);

		return this.getBalance();
	}

	addCredits(
		amount: number,
		action: "purchase" | "subscription_grant",
		description: string,
	): CreditBalance {
		const current = this.getBalance();
		const now = new Date().toISOString();
		const newBalance = current.balance + amount;

		this.db.prepare(`
			INSERT INTO credits (action, amount, balance_after, description, created_at)
			VALUES (?, ?, ?, ?, ?)
		`).run(action, amount, newBalance, description, now);

		this.db.prepare(
			"UPDATE credit_balance SET balance = ?, updated_at = ? WHERE id = 1",
		).run(newBalance, now);

		return this.getBalance();
	}

	setTier(tier: CreditTier): CreditBalance {
		const now = new Date().toISOString();
		this.db.prepare(
			"UPDATE credit_balance SET tier = ?, tier_started_at = ?, updated_at = ? WHERE id = 1",
		).run(tier, now, now);
		return this.getBalance();
	}

	redeem(code: string): { success: boolean; message: string; balance?: CreditBalance } {
		const codeMap: Record<string, { credits: number; tier?: CreditTier; description: string }> = {
			"STARTER-TRIAL": { credits: 100, tier: "starter", description: "Starter trial activated" },
			"CREATOR-TRIAL": { credits: 300, tier: "creator", description: "Creator trial activated" },
			"STUDIO-TRIAL": { credits: 750, tier: "studio", description: "Studio trial activated" },
			"CREDITS-50": { credits: 50, description: "Redeemed 50 credit pack" },
			"CREDITS-200": { credits: 200, description: "Redeemed 200 credit pack" },
			"CREDITS-500": { credits: 500, description: "Redeemed 500 credit pack" },
		};

		const reward = codeMap[code.toUpperCase()];
		if (!reward) {
			return { success: false, message: "Invalid code" };
		}

		if (reward.tier) {
			this.setTier(reward.tier);
		}

		const balance = this.addCredits(reward.credits, "purchase", reward.description);
		return { success: true, message: reward.description, balance };
	}
}
