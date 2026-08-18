import type { CreditStore } from "../credits/creditStore";
import type { AiRequest, AiResponse } from "../../src/lib/ai/types";

export class CreditGate {
	constructor(private creditStore: CreditStore) {}

	async execute(
		request: AiRequest,
		handler: (request: AiRequest) => Promise<unknown>,
	): Promise<AiResponse> {
		const cost = request.estimatedCredits;

		if (cost > 0 && !this.creditStore.hasEnough(cost)) {
			return {
				success: false,
				data: null,
				creditsConsumed: 0,
				error: `Insufficient credits: need ${cost}, have ${this.creditStore.getBalance().balance}`,
			};
		}

		try {
			const data = await handler(request);

			if (cost > 0) {
				const actionKey = `${request.module}:${request.action}`;
				this.creditStore.deduct(cost, `AI: ${request.action}`, request.module, actionKey);
			}

			return {
				success: true,
				data,
				creditsConsumed: cost,
				error: null,
			};
		} catch (err) {
			return {
				success: false,
				data: null,
				creditsConsumed: 0,
				error: err instanceof Error ? err.message : "Unknown AI error",
			};
		}
	}
}
