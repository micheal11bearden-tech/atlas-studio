import { launch, screenshot, clickNav, cleanup } from "../harness";

async function main() {
	console.log("Launching Atlas Studio...");
	const session = await launch();
	const { page } = session;

	await screenshot(page, "01-home");

	// Expand sidebar and navigate to Beat Lab
	await page.hover("aside");
	await page.waitForTimeout(300);
	await screenshot(page, "02-sidebar-expanded");

	await clickNav(page, "Beat Lab");
	await screenshot(page, "03-beatlab");

	// Navigate to Video Studio
	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Video Studio");
	await screenshot(page, "04-video-studio");

	// Back to home
	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Home");
	await screenshot(page, "05-home-return");

	console.log("All screenshots captured. Cleaning up...");
	await cleanup(session);
	console.log("Done!");
}

main().catch((err) => {
	console.error("Test failed:", err);
	process.exit(1);
});
