const cache = new Map<string, AudioBuffer>();

export function setBuffer(sourceId: string, buffer: AudioBuffer): void {
	cache.set(sourceId, buffer);
}

export function getBuffer(sourceId: string): AudioBuffer | undefined {
	return cache.get(sourceId);
}

export function hasBuffer(sourceId: string): boolean {
	return cache.has(sourceId);
}

export function removeBuffer(sourceId: string): void {
	cache.delete(sourceId);
}

export function clearAll(): void {
	cache.clear();
}
