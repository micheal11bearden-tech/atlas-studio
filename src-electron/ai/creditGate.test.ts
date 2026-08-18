// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { CreditStore } from "../credits/creditStore";
import { CreditGate } from "./creditGate";
import type { AiRequest } from "../../src/lib/ai/types";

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

function makeRequest(credits: number): AiRequest {
	return {
		module: "beat-lab",
		action: "generate_pattern",
		context: {},
		prompt: "Make a trap beat",
		estimatedCredits: credits,
	};
}

describe("CreditGate", () => {
	let db: Database.Database;
	let creditStore: CreditStore;
	let gate: CreditGate;

	beforeEach(() => {
		db = new Database(":memory:");
		db.exec(SCHEMA);
		const now = new Date().toISOString();
		db.prepare("INSERT INTO credit_balance (id, balance, tier, updated_at) VALUES (1, 10, 'free', ?)").run(now);
		creditStore = new CreditStore(db);
		gate = new CreditGate(creditStore);
	});

	afterEach(() => {
		db.close();
	});

	it("executes handler and deducts credits on success", async () => {
		const handler = async () => ({ pattern: [1, 0, 1, 0] });
		const response = await gate.execute(makeRequest(2), handler);

		expect(response.success).toBe(true);
		expect(response.creditsConsumed).toBe(2);
		expect(response.data).toEqual({ pattern: [1, 0, 1, 0] });
		expect(creditStore.getBalance().balance).toBe(8);
	});

	it("rejects when insufficient credits", async () => {
		const handler = async () => ({});
		const response = await gate.execute(makeRequest(15), handler);

		expect(response.success).toBe(false);
		expect(response.creditsConsumed).toBe(0);
		expect(response.error).toContain("Insufficient credits");
		expect(creditStore.getBalance().balance).toBe(10);
	});

	it("does not deduct credits when handler throws", async () => {
		const handler = async () => { throw new Error("API rate limited"); };
		const response = await gate.execute(makeRequest(2), handler);

		expect(response.success).toBe(false);
		expect(response.creditsConsumed).toBe(0);
		expect(response.error).toBe("API rate limited");
		expect(creditStore.getBalance().balance).toBe(10);
	});

	it("allows free actions (0 credits)", async () => {
		const handler = async () => ({ captions: [] });
		const response = await gate.execute(makeRequest(0), handler);

		expect(response.success).toBe(true);
		expect(response.creditsConsumed).toBe(0);
		expect(creditStore.getBalance().balance).toBe(10);
	});
});
