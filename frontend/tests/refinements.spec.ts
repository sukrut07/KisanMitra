import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "laptop", width: 1440, height: 900 },
  { name: "desktop", width: 1920, height: 1080 },
] as const;

for (const vp of VIEWPORTS) {
  test(`landing layout stays bounded with zero overflow or console errors (${vp.name} ${vp.width}x${vp.height})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/mr", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".km-story-boundary");

    // Scroll down into Soil, Climate, Crops, Dashboard, and Footer, then back up
    const checkpoints = ["#technology", "#climate", "#crops", "#organizations", "footer"];
    for (const sel of checkpoints) {
      await page.locator(sel).first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(180);

      // Assert no canvas or 3D renderer escapes .km-story-boundary into #crops onward
      const overlapCheck = await page.evaluate(() => {
        const boundary = document.querySelector(".km-story-boundary")?.getBoundingClientRect();
        const crops = document.querySelector("#crops")?.getBoundingClientRect();
        const renderer = document.querySelector(".km-atlas-renderer")?.getBoundingClientRect();
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth,
          rendererOutsideBoundary:
            Boolean(renderer && boundary) &&
            (renderer!.bottom > boundary!.bottom + 2 || renderer!.top < boundary!.top - 2),
          rendererOverlapsCrops:
            Boolean(renderer && crops) &&
            renderer!.bottom > crops!.top + 2 &&
            renderer!.top < crops!.bottom - 2,
        };
      });
      expect(overlapCheck.overflowX).toBe(false);
      expect(overlapCheck.rendererOutsideBoundary).toBe(false);
      expect(overlapCheck.rendererOverlapsCrops).toBe(false);
    }

    // Scroll back up cleanly
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("reduced motion disables WebGL canvases and localized Marathi/Gujarati labels render without leaks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/mr");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator(".km-dashboard-section")).not.toContainText("Farm Network");
  await expect(page.locator(".km-impact-section")).not.toContainText("METRIC 01");

  await page.getByLabel("Language").first().selectOption("gu");
  await expect(page).toHaveURL(/\/gu$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "gu");
  await expect(page.locator(".km-impact-section")).not.toContainText("METRIC 01");
  await expect(page.locator("footer")).not.toContainText("Open Farmer App");
});

test("soil strata tabs and interactive scene controls toggle cleanly", async ({ page }) => {
  const clockWarnings: string[] = [];
  page.on("console", (msg) => {
    if (msg.text().includes("THREE.Clock")) clockWarnings.push(msg.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/en");
  const heroStage = await page.locator(".km-hero-fallback-stage").boundingBox();
  expect(heroStage && heroStage.height).toBeGreaterThanOrEqual(300);
  await expect(page.locator(".km-hero-bg-wordmark")).toContainText("KisanMitra");
  if (heroStage) {
    await page.mouse.move(heroStage.x + heroStage.width * 0.5, heroStage.y + heroStage.height * 0.5);
  }

  await page.locator("#technology").scrollIntoViewIfNeeded();
  const explodeBtn = page.getByRole("button", { name: "Separate layers" });
  if (await explodeBtn.count()) {
    await explodeBtn.click();
    await expect(explodeBtn).toHaveAttribute("aria-pressed", "true");
    const rainBtn = page.getByRole("button", { name: "Rainfall" });
    await rainBtn.click();
    await expect(rainBtn).toHaveAttribute("aria-pressed", "true");
    const slot = page.locator(".km-soil-stage-slot");
    const box = await slot.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 5 });
      await page.mouse.up();
    }
    await page.getByRole("button", { name: "Reset view" }).click();
    await expect(explodeBtn).toHaveAttribute("aria-pressed", "false");
  }
  await page.getByRole("button", { name: /Root zone/i }).click();
  await expect(page.locator(".km-layer-detail")).toContainText(/Effective root depth/i);
  expect(clockWarnings).toEqual([]);
});

test("root /dashboard and /farmer routes redirect cleanly to locale portals", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await page.goto("/farmer");
  await expect(page).toHaveURL(/\/en\/farmer$/);
});

test("chatbot drawer computes NLP derived farm answers without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.request.post("/api/v1/register", {
    data: { name: "chat-tester", password: process.env.KM_TEST_PASSWORD },
  });
  await page.request.post("/api/v1/farms", {
    data: {
      name: "Chat plot",
      district: "Satara",
      soil: "Loam",
      irrigation: "Drip",
      lat: 17.68,
      lon: 74.0,
      area: 2,
      crop: "tomato",
      sown: "2026-10-01",
    },
  });
  await page.goto("/en/farmer");
  const launcher = page.getByRole("button", { name: "Open assistant" });
  await expect(launcher).toBeVisible();
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "KisanMitra Assistant" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Your question").fill("Give me a full farm summary today");
  await dialog.getByRole("button", { name: "Ask" }).click();
  await expect(dialog.locator(".km-chat-msg.is-assistant")).toBeVisible({ timeout: 10000 });
  await expect(dialog).toContainText(/Chat plot|tomato/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test("instant live demo button and dashboard crop scanner connect workflow", async ({ browser, page, baseURL }) => {
  await page.goto("/en/farmer");
  await page.getByRole("button", { name: "Explore live demo (no sign-in)" }).click();
  await expect(page.getByRole("heading", { name: "Field overview" })).toBeVisible({ timeout: 10000 });

  const expertCtx = await browser.newContext({ baseURL });
  const expertPage = await expertCtx.newPage();
  await expertPage.goto("/en/dashboard");
  await expertPage.getByRole("button", { name: "Explore live demo (no sign-in)" }).click();
  await expect(expertPage.getByRole("heading", { name: "Farm intelligence" })).toBeVisible({ timeout: 10000 });
  await expertPage.getByRole("button", { name: "Crop scanner" }).click();
  await expect(expertPage.getByRole("button", { name: "Connect mobile camera" })).toBeVisible();
  await expect(expertPage.getByRole("heading", { name: "Crop observation" })).toBeVisible();
  const shell = expertPage.locator(".km-dashboard-shell");
  await shell.hover({ position: { x: 420, y: 240 } });
  const dashX = await shell.evaluate((el) => (el as HTMLElement).style.getPropertyValue("--dash-x"));
  expect(dashX).not.toBe("");
  await expertCtx.close();
});

test("farm creation supports people with distinguishing icons, advisory sharing, and separated hero wordmark", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en");
  const titleBox = await page.locator(".km-hero-bg-wordmark").boundingBox();
  const stageBox = await page.locator(".km-hero-fallback-stage").boundingBox();
  expect(titleBox && stageBox).toBeTruthy();
  if (titleBox && stageBox) {
    expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(stageBox.y + 16);
  }

  await page.goto("/en/farmer");
  await page.getByRole("button", { name: "Explore live demo (no sign-in)" }).click();
  await expect(page.getByRole("heading", { name: "Field overview" })).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: /Register a farm/i }).click();
  for (const [name, value] of Object.entries({
    name: "Family Plot",
    district: "Satara",
    area: "2",
    soil: "Loam",
    irrigation: "Drip",
    lat: "17.7",
    lon: "74.0",
    sown: "2026-10-15",
  })) {
    await page.locator(`[name=${name}]`).fill(value);
  }
  await page.getByRole("button", { name: "Family member" }).click();
  await page.getByLabel("Person name").fill("Asha Deshmukh");
  await page.getByLabel("Phone (optional)").fill("9876543210");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByRole("button", { name: "Extension worker" }).click();
  await page.getByLabel("Person name").fill("Dr. Shinde");
  await page.getByRole("button", { name: "Add person" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".km-person-pill.is-family", { hasText: "Asha Deshmukh" }).first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".km-person-pill.is-extension", { hasText: "Dr. Shinde" }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Offline saved advisories & sharing" })).toBeVisible();
  await expect(page.locator(".km-visual-tile")).toHaveCount(3);
});
