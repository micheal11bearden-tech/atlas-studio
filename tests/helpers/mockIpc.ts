type IpcHandler = (event: unknown, ...args: unknown[]) => unknown;

export class MockIpcMain {
	private handlers = new Map<string, IpcHandler>();

	handle(channel: string, handler: IpcHandler): void {
		this.handlers.set(channel, handler);
	}

	async invoke(channel: string, ...args: unknown[]): Promise<unknown> {
		const handler = this.handlers.get(channel);
		if (!handler) throw new Error(`No handler registered for "${channel}"`);
		return handler(null, ...args);
	}

	hasHandler(channel: string): boolean {
		return this.handlers.has(channel);
	}

	channels(): string[] {
		return [...this.handlers.keys()];
	}
}

export function createMockIpc(): MockIpcMain {
	return new MockIpcMain();
}
