import { vi } from "vitest";

type MockHandler = (...args: unknown[]) => unknown;

const handlers = new Map<string, MockHandler>();

export const mockAtlas = {
	invoke: vi.fn(async (channel: string, ...args: unknown[]) => {
		const handler = handlers.get(channel);
		if (!handler) throw new Error(`No mock handler for channel "${channel}"`);
		return handler(...args);
	}),
	on: vi.fn(),
	removeListener: vi.fn(),
};

export function mockChannel(channel: string, handler: MockHandler): void {
	handlers.set(channel, handler);
}

export function clearMocks(): void {
	handlers.clear();
	mockAtlas.invoke.mockClear();
	mockAtlas.on.mockClear();
	mockAtlas.removeListener.mockClear();
}

export function installMockBridge(): void {
	(globalThis as Record<string, unknown>).window = {
		...(globalThis as Record<string, unknown>).window as object,
		atlas: mockAtlas,
	};
}
