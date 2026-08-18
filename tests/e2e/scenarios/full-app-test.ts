import { launch, screenshot, clickNav, cleanup, type StudioSession } from "../harness";

const SHORT = 3_000;

async function tryClick(page: StudioSession["page"], selector: string, label: string): Promise<boolean> {
	try {
		await page.click(selector, { timeout: SHORT });
		console.log(`  [OK] ${label}`);
		return true;
	} catch {
		console.log(`  [SKIP] ${label} — element not found`);
		return false;
	}
}

async function tryFill(page: StudioSession["page"], selector: string, value: string, label: string): Promise<boolean> {
	try {
		const el = page.locator(selector).first();
		await el.waitFor({ timeout: SHORT });
		await el.click({ clickCount: 3 });
		await el.fill(value);
		console.log(`  [OK] ${label}`);
		return true;
	} catch {
		console.log(`  [SKIP] ${label} — element not found`);
		return false;
	}
}

// ───────────────────────────────────────────────
// HOME
// ───────────────────────────────────────────────
async function testHomeScreen(session: StudioSession) {
	const { page } = session;
	console.log("\n=== HOME SCREEN ===");
	await screenshot(page, "home-01-initial");

	const title = await page.locator(".brand-text").first().textContent({ timeout: SHORT }).catch(() => null);
	console.log(`  Hero title: ${title ?? "(not found)"}`);

	const toolPills = await page.$$(".tool-pill");
	console.log(`  Quick tool buttons: ${toolPills.length}`);

	const presetCards = await page.$$(".preset-card");
	console.log(`  Preset cards: ${presetCards.length}`);

	const recentCards = await page.$$(".recent-card");
	console.log(`  Recent project cards: ${recentCards.length}`);

	// Click a tool pill to test navigation
	if (toolPills.length > 0) {
		await tryClick(page, ".tool-pill:has-text('Beat Lab')", "Tool pill → Beat Lab");
		await page.waitForTimeout(500);
		await screenshot(page, "home-02-navigated-via-pill");
		// Go back
		await page.goBack();
		await page.waitForTimeout(500);
	}

	await screenshot(page, "home-03-final");
}

// ───────────────────────────────────────────────
// BEAT LAB
// ───────────────────────────────────────────────
async function testBeatLab(session: StudioSession) {
	const { page } = session;
	console.log("\n=== BEAT LAB ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Beat Lab");
	await page.waitForTimeout(1000);
	await screenshot(page, "beatlab-01-initial");

	// BPM
	await tryFill(page, "input[type='number']", "140", "Set BPM to 140");
	await screenshot(page, "beatlab-02-bpm");

	// Step count
	await tryClick(page, "button:has-text('32')", "Switch to 32 steps");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-03-32-steps");

	// Toggle step cells on the KICK row
	const kickRow = page.locator("text=KICK").first();
	if (await kickRow.isVisible({ timeout: SHORT }).catch(() => false)) {
		const kickRowBox = await kickRow.boundingBox();
		if (kickRowBox) {
			for (let i = 0; i < 8; i++) {
				const x = kickRowBox.x + kickRowBox.width + 30 + i * 28;
				const y = kickRowBox.y + kickRowBox.height / 2;
				await page.mouse.click(x, y);
				await page.waitForTimeout(50);
			}
			console.log("  [OK] Toggled 8 kick steps by coordinate");
		}
	}
	await screenshot(page, "beatlab-04-steps-toggled");

	// Play → wait → Stop
	if (await tryClick(page, "button:has-text('Play')", "Click Play")) {
		await page.waitForTimeout(2000);
		await screenshot(page, "beatlab-05-playing");
		await tryClick(page, "button:has-text('Stop')", "Click Stop");
		await page.waitForTimeout(300);
	}
	await screenshot(page, "beatlab-06-stopped");

	// Drum kit selector
	await tryClick(page, "button:has-text('Trap')", "Select Trap kit");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-07-trap-kit");

	// Click a drum pad
	const padArea = page.locator("text=KICK >> xpath=../../../..").locator("button").first();
	await tryClick(page, "button:has-text('KICK')", "Tap KICK pad");

	// Bottom dock tabs
	await tryClick(page, "button:has-text('FX Chain')", "FX Chain tab");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-08-fx-chain");

	await tryClick(page, "button:has-text('Synth')", "Synth tab");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-09-synth");

	await tryClick(page, "button:has-text('Samples')", "Samples tab");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-10-samples");

	await tryClick(page, "button:has-text('Arrange')", "Arrange tab");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-11-arrange");

	// Switch to Piano Roll view
	await tryClick(page, "button:has-text('Piano Roll')", "Switch to Piano Roll");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-12-piano-roll");

	// Switch back to Steps
	await tryClick(page, "button:has-text('Steps')", "Switch back to Steps");
	await page.waitForTimeout(300);

	// Test Undo/Redo
	await tryClick(page, "button:has-text('Undo')", "Undo");
	await tryClick(page, "button:has-text('Redo')", "Redo");

	// Clear
	await tryClick(page, "button:has-text('Clear')", "Clear pattern");
	await page.waitForTimeout(300);
	await screenshot(page, "beatlab-13-cleared");
}

// ───────────────────────────────────────────────
// SONIC LAB
// ───────────────────────────────────────────────
async function testSonicLab(session: StudioSession) {
	const { page } = session;
	console.log("\n=== SONIC LAB ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Sonic Lab");
	await page.waitForTimeout(500);
	await screenshot(page, "sonic-01-initial");

	await tryFill(page, "textarea", "A chill lo-fi hip hop beat with vinyl crackle and soft piano", "Fill prompt");
	await screenshot(page, "sonic-02-prompt");

	await tryClick(page, "button:has-text('Chill')", "Select Chill mood");
	await tryClick(page, "button:has-text('30s')", "Select 30s duration");

	const bpmSlider = page.locator("input[type='range']").first();
	if (await bpmSlider.isVisible({ timeout: SHORT }).catch(() => false)) {
		await bpmSlider.fill("85");
		console.log("  [OK] Set BPM slider to 85");
	}
	await screenshot(page, "sonic-03-configured");

	// Check if Generate button is visible and enabled
	const genBtn = page.locator("button:has-text('Generate')").first();
	if (await genBtn.isVisible({ timeout: SHORT }).catch(() => false)) {
		const disabled = await genBtn.isDisabled();
		console.log(`  Generate button: ${disabled ? "disabled" : "enabled"}`);
	}
	await screenshot(page, "sonic-04-ready");
}

// ───────────────────────────────────────────────
// VIDEO STUDIO
// ───────────────────────────────────────────────
async function testVideoStudio(session: StudioSession) {
	const { page } = session;
	console.log("\n=== VIDEO STUDIO ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Video Studio");
	await page.waitForTimeout(500);
	await screenshot(page, "video-01-initial");

	// Project name
	await tryFill(page, "input[type='text']", "Test Project Alpha", "Set project name");
	await screenshot(page, "video-02-named");

	// Toolbar buttons
	await tryClick(page, "button:has-text('Import')", "Import button");
	await page.waitForTimeout(300);
	await screenshot(page, "video-03-import");

	await tryClick(page, "button:has-text('Effects')", "Effects button");
	await page.waitForTimeout(300);
	await screenshot(page, "video-04-effects");

	await tryClick(page, "button:has-text('Captions')", "Captions button");
	await page.waitForTimeout(300);
	await screenshot(page, "video-05-captions");

	// Save
	await tryClick(page, "button:has-text('Save')", "Save project");
	await page.waitForTimeout(300);
	await screenshot(page, "video-06-saved");

	// Load dialog
	await tryClick(page, "button:has-text('Load')", "Load button");
	await page.waitForTimeout(300);
	await screenshot(page, "video-07-load-dialog");
	// Close dialog if open
	await page.keyboard.press("Escape");
	await page.waitForTimeout(200);
}

// ───────────────────────────────────────────────
// SPLICE LAB
// ───────────────────────────────────────────────
async function testSpliceLab(session: StudioSession) {
	const { page } = session;
	console.log("\n=== SPLICE LAB ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Splice Lab");
	await page.waitForTimeout(500);
	await screenshot(page, "splice-01-initial");

	// Add tracks
	if (await tryClick(page, "button:has-text('Add Track')", "Add Track")) {
		await page.waitForTimeout(300);
		await screenshot(page, "splice-02-one-track");

		await tryClick(page, "button:has-text('Add Track')", "Add second track");
		await page.waitForTimeout(300);
		await screenshot(page, "splice-03-two-tracks");
	}

	// Toolbar buttons
	await tryClick(page, "button:has-text('Split')", "Split button");
	await tryClick(page, "button:has-text('Fade In')", "Fade In button");
	await tryClick(page, "button:has-text('Fade Out')", "Fade Out button");

	// Transport
	const playBtn = page.locator("button:has-text('▶'), button:has-text('Play')").first();
	if (await playBtn.isVisible({ timeout: SHORT }).catch(() => false)) {
		await playBtn.click();
		console.log("  [OK] Play transport");
		await page.waitForTimeout(1000);
		await screenshot(page, "splice-04-playing");
		await page.keyboard.press("Escape");
		await page.waitForTimeout(300);
	}

	await screenshot(page, "splice-05-final");
}

// ───────────────────────────────────────────────
// IMAGE LAB
// ───────────────────────────────────────────────
async function testImageLab(session: StudioSession) {
	const { page } = session;
	console.log("\n=== IMAGE LAB ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Image Lab");
	await page.waitForTimeout(500);
	await screenshot(page, "imagelab-01-initial");

	// Verify main layout (toolbar, canvas, layer panel, inspector)
	const toolbar = page.locator("button:has-text('Select')").first();
	const hasToolbar = await toolbar.isVisible({ timeout: SHORT }).catch(() => false);
	console.log(`  Toolbar visible: ${hasToolbar}`);

	// Tool mode buttons
	await tryClick(page, "button:has-text('Select')", "Select tool");
	await tryClick(page, "button:has-text('Text')", "Text tool");
	await page.waitForTimeout(200);
	await screenshot(page, "imagelab-02-text-tool");

	// Click canvas to add a text element (text tool is active)
	const canvasArea = page.locator("[class*='overflow-hidden']").nth(2);
	if (await canvasArea.isVisible({ timeout: SHORT }).catch(() => false)) {
		const box = await canvasArea.boundingBox();
		if (box) {
			await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
			await page.waitForTimeout(300);
			console.log("  [OK] Clicked canvas to add text element");
		}
	}
	await screenshot(page, "imagelab-03-text-added");

	// Switch to Select tool and check layer panel
	await tryClick(page, "button:has-text('Select')", "Switch to Select tool");
	await page.waitForTimeout(300);

	// Check if a layer appeared
	const layerItems = await page.$$("text=📝");
	console.log(`  Layer items with text icon: ${layerItems.length}`);

	// Add a shape via shape tool button/dropdown
	const shapeBtn = page.locator("button:has-text('Shape')").first();
	if (await shapeBtn.isVisible({ timeout: SHORT }).catch(() => false)) {
		await shapeBtn.click();
		await page.waitForTimeout(200);
		// Click rectangle in dropdown if visible
		await tryClick(page, "button:has-text('Rectangle')", "Select Rectangle shape");
		await page.waitForTimeout(300);
	}
	await screenshot(page, "imagelab-04-shape-tool");

	// Open Templates gallery
	await tryClick(page, "button:has-text('Templates')", "Open Templates");
	await page.waitForTimeout(500);
	await screenshot(page, "imagelab-05-templates");

	// Check template categories are visible
	const allTab = page.locator("button:has-text('All')").first();
	const hasCategories = await allTab.isVisible({ timeout: SHORT }).catch(() => false);
	console.log(`  Template categories visible: ${hasCategories}`);

	// Click a template card (first one)
	const templateCards = page.locator("[style*='cursor: pointer']");
	const cardCount = await templateCards.count();
	console.log(`  Template cards: ${cardCount}`);
	if (cardCount > 0) {
		await templateCards.first().click();
		await page.waitForTimeout(500);
		console.log("  [OK] Selected first template");
	}
	await screenshot(page, "imagelab-06-template-applied");

	// Check that elements appeared in layer panel
	const layerRows = await page.$$("[draggable='true']");
	console.log(`  Layer rows after template: ${layerRows.length}`);

	// Click an element on canvas to select it
	const firstElement = page.locator("[style*='position: absolute'][style*='cursor: move']").first();
	if (await firstElement.isVisible({ timeout: SHORT }).catch(() => false)) {
		await firstElement.click();
		await page.waitForTimeout(300);
		console.log("  [OK] Selected element on canvas");
	}
	await screenshot(page, "imagelab-07-element-selected");

	// Check inspector shows properties
	const inspectorLabel = page.locator("text=Transform").first();
	const hasInspector = await inspectorLabel.isVisible({ timeout: SHORT }).catch(() => false);
	console.log(`  Inspector visible: ${hasInspector}`);
	await screenshot(page, "imagelab-08-inspector");

	// Open Export panel
	await tryClick(page, "button:has-text('Export')", "Open Export panel");
	await page.waitForTimeout(300);
	await screenshot(page, "imagelab-09-export");

	// Check export format options
	const pngOption = page.locator("text=PNG").first();
	const hasPng = await pngOption.isVisible({ timeout: SHORT }).catch(() => false);
	console.log(`  Export PNG option: ${hasPng}`);

	const jpegOption = page.locator("text=JPEG").first();
	const hasJpeg = await jpegOption.isVisible({ timeout: SHORT }).catch(() => false);
	console.log(`  Export JPEG option: ${hasJpeg}`);

	// Close export panel
	await tryClick(page, "button:has-text('Cancel')", "Close Export panel");
	await page.waitForTimeout(200);

	// Test undo (Ctrl+Z)
	await page.keyboard.press("Control+z");
	await page.waitForTimeout(200);
	console.log("  [OK] Undo (Ctrl+Z)");

	// Test redo (Ctrl+Y)
	await page.keyboard.press("Control+y");
	await page.waitForTimeout(200);
	console.log("  [OK] Redo (Ctrl+Y)");

	await screenshot(page, "imagelab-10-final");
}

// ───────────────────────────────────────────────
// SETTINGS
// ───────────────────────────────────────────────
async function testSettings(session: StudioSession) {
	const { page } = session;
	console.log("\n=== SETTINGS ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Settings");
	await page.waitForTimeout(500);
	await screenshot(page, "settings-01-initial");

	// Select dropdowns
	const selects = page.locator("select");
	const selectCount = await selects.count();
	console.log(`  Select dropdowns: ${selectCount}`);

	if (selectCount > 0) {
		// Change theme
		await selects.first().selectOption({ index: 1 });
		console.log("  [OK] Changed first select (Theme)");
		await page.waitForTimeout(300);
		await screenshot(page, "settings-02-theme-changed");
	}

	// API key input
	if (await tryFill(page, "input[type='password']", "sk-test-key-12345", "Fill API key")) {
		await screenshot(page, "settings-03-api-key");
		await tryClick(page, "button:has-text('Show')", "Show API key");
		await page.waitForTimeout(200);
		await screenshot(page, "settings-04-key-visible");
	}

	// Reset button
	await tryClick(page, "button:has-text('Reset')", "Reset to defaults");
	await page.waitForTimeout(300);
	await screenshot(page, "settings-05-reset");
}

// ───────────────────────────────────────────────
// SUBSCRIPTIONS
// ───────────────────────────────────────────────
async function testSubscriptions(session: StudioSession) {
	const { page } = session;
	console.log("\n=== SUBSCRIPTIONS ===");

	await page.hover("aside");
	await page.waitForTimeout(300);
	await clickNav(page, "Subscriptions");
	await page.waitForTimeout(500);
	await screenshot(page, "subs-01-initial");

	// Check plan cards
	const freeText = await page.locator("text=Free").first().isVisible({ timeout: SHORT }).catch(() => false);
	const proText = await page.locator("text=Pro").first().isVisible({ timeout: SHORT }).catch(() => false);
	const studioText = await page.locator("text=Studio").first().isVisible({ timeout: SHORT }).catch(() => false);
	console.log(`  Plans visible — Free: ${freeText}, Pro: ${proText}, Studio: ${studioText}`);

	// Check upgrade buttons
	const upgradeButtons = await page.$$("button:has-text('Upgrade')");
	console.log(`  Upgrade buttons: ${upgradeButtons.length}`);

	await screenshot(page, "subs-02-plans");
}

// ───────────────────────────────────────────────
// MAIN
// ───────────────────────────────────────────────
async function main() {
	console.log("Launching Atlas Studio for full app test...\n");
	const session = await launch();

	const tests = [
		testHomeScreen,
		testBeatLab,
		testSonicLab,
		testVideoStudio,
		testSpliceLab,
		testImageLab,
		testSettings,
		testSubscriptions,
	];

	let passed = 0;
	let failed = 0;

	for (const test of tests) {
		try {
			await test(session);
			passed++;
		} catch (err) {
			failed++;
			console.error(`  [FAIL] ${test.name}:`, (err as Error).message);
			await screenshot(session.page, `ERROR-${test.name}`);
		}
	}

	console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
	console.log("Screenshots saved to tests/e2e/shots/");
	await cleanup(session);
}

main().catch((err) => {
	console.error("Fatal error:", err);
	process.exit(1);
});
