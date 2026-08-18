import type { IpcMain } from "electron";
import type { CreditStore } from "../credits/creditStore";

export function register(ipcMain: IpcMain, creditStore: CreditStore): void {
	ipcMain.handle("credits_balance", () => {
		return creditStore.getBalance();
	});

	ipcMain.handle("credits_history", (
		_event,
		args?: { limit?: number },
	) => {
		return creditStore.getHistory(args?.limit);
	});

	ipcMain.handle("credits_redeem", (
		_event,
		args: { code: string },
	) => {
		return creditStore.redeem(args.code);
	});
}
