import { describe, it, expect } from "vitest";
import { createMockIpc } from "../../tests/helpers/mockIpc";

import { register as registerEncoding } from "./encoding";
import { register as registerSettings } from "./settings";
import { register as registerSplice } from "./splice";
import { register as registerEditor } from "./editor";
import { register as registerVideospot } from "./videospot";

describe("handler registration", () => {
	it("encoding registers 14 handlers", () => {
		const ipc = createMockIpc();
		registerEncoding(ipc as never, {
			cache: {} as never,
			queue: {} as never,
			getSettings: () => ({} as never),
			setSettings: () => {},
			activeCancels: new Map(),
		});
		expect(ipc.channels()).toContain("probe_media");
		expect(ipc.channels()).toContain("enqueue_encode");
		expect(ipc.channels()).toContain("get_segment_path");
		expect(ipc.channels().length).toBe(14);
	});

	it("settings registers 3 handlers", () => {
		const ipc = createMockIpc();
		registerSettings(ipc as never, {} as never);
		expect(ipc.channels()).toContain("get_app_settings");
		expect(ipc.channels()).toContain("update_app_settings");
		expect(ipc.channels()).toContain("reset_app_settings");
		expect(ipc.channels().length).toBe(3);
	});

	it("splice registers 5 handlers", () => {
		const ipc = createMockIpc();
		registerSplice(ipc as never, {} as never);
		expect(ipc.channels().length).toBe(5);
	});

	it("editor registers 4 handlers", () => {
		const ipc = createMockIpc();
		registerEditor(ipc as never, {} as never);
		expect(ipc.channels().length).toBe(4);
	});

	it("videospot registers 4 handlers", () => {
		const ipc = createMockIpc();
		registerVideospot(ipc as never, {} as never);
		expect(ipc.channels().length).toBe(4);
	});
});
