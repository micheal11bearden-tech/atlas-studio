// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { CreditStore } from "./creditStore";

const SCHEMA = `
CREATE TABLE credits (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	action TEXT NOT NULL,
	amount REAL NOT NULL,
	balance_after REAL NOT NULL,
	description TEXT NOT NULL,
	module TEXT,
	ai_action TEXT,
	created_at TEXT NOT NULL
);

CREATE TABLE credit_balance (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	balance REAL NOT NULL DEFAULT 0,
	tier TEXT DEFAULT 'free',
	tier_started_at TEXT,
	updated_at TEXT NOT NULL
);
`;

describe("CreditStore", () => {
	let db: Database.Database;
	let store: CreditStore;

	beforeEach(() => {
		db = new Database(":memory:");
		db.exec(SCHEMA);
		const now = new Date().toISOString();
		db.prepare("INSERT INTO credit_balance (id, balance, tier, updated_at) VALUES (1, 10, 'free', ?)").run(now);
		db.prepare("INSERT INTO credits (action, amount, balance_after, description, created_at) VALUES ('subscription_grant', 10, 10, 'Welcome credits', ?)").run(now);
		store = new CreditStore(db);
	});

	afterEach(() => {
		db.close();
	});

	it("gets the current balance", () => {
		const balance = store.getBalance();
		expect(balance.balance).toBe(10);
		expect(balance.tier).toBe("free");
	});

	it("checks if balance is sufficient", () => {
		expect(store.hasEnough(5)).toBe(true);
		expect(store.hasEnough(10)).toBe(true);
		expect(store.hasEnough(11)).toBe(false);
	});

	it("deducts credits", () => {
		const balance = store.deduct(3, "Generated beat", "beat-lab", "generate_pattern");
		expect(balance.balance).toBe(7);
	});

	it("throws on insufficient credits", () => {
		expect(() => store.deduct(15, "Too expensive")).toThrow("Insufficient credits");
	});

	it("refunds credits", () => {
		store.deduct(5, "AI action failed");
		const balance = store.refund(5, "Refund for failed action");
		expect(balance.balance).toBe(10);
	});

	it("adds credits via purchase", () => {
		const balance = store.addCredits(50, "purchase", "Bought 50 credit pack");
		expect(balance.balance).toBe(60);
	});

	it("records transaction history", () => {
		store.deduct(2, "Pattern gen", "beat-lab", "generate_pattern");
		store.deduct(4, "Image gen", "image-lab", "generate_image");

		const history = store.getHistory(5);
		expect(history.length).toBe(3);
		expect(history[0].action).toBe("ai_consume");
		expect(history[0].amount).toBe(-4);
	});

	it("redeems a valid code", () => {
		const result = store.redeem("CREDITS-50");
		expect(result.success).toBe(true);
		expect(result.balance!.balance).toBe(60);
	});

	it("rejects an invalid code", () => {
		const result = store.redeem("INVALID");
		expect(result.success).toBe(false);
	});

	it("sets tier on tier-based redemption", () => {
		const result = store.redeem("CREATOR-TRIAL");
		expect(result.success).toBe(true);
		expect(result.balance!.tier).toBe("creator");
		expect(result.balance!.balance).toBe(310);
	});
});
