import { expect, test } from "@playwright/test";

test("camera capture, stream cleanup, camera switch, upload, demo crop gallery, and expert analytics", async ({
  page,
  browser,
}) => {
  const expertCtx = await browser.newContext();
  const expertPage = await expertCtx.newPage();

  // Register farmer and seed a tomato plot cleanly via API
  await page.request.post("/api/v1/register", {
    data: { name: "cam-farmer", password: process.env.KM_TEST_PASSWORD },
  });
  await page.request.post("/api/v1/farms", {
    data: {
      name: "Cam Plot",
      district: "Pune",
      soil: "Loam",
      irrigation: "Drip",
      lat: 18.52,
      lon: 73.86,
      area: 1.5,
      crop: "tomato",
      sown: "2026-10-01",
    },
  });

  // Track MediaStream creation & track stops in browser context
  await page.addInitScript(() => {
    (window as unknown as { __stoppedTracks: number; __camStarts: number }).__stoppedTracks = 0;
    (window as unknown as { __camStarts: number }).__camStarts = 0;
    const makeStream = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#2d5a27";
      ctx.fillRect(0, 0, 320, 240);
      ctx.fillStyle = "#9c6d3b";
      ctx.beginPath();
      ctx.arc(160, 120, 42, 0, Math.PI * 2);
      ctx.fill();
      const stream = canvas.captureStream(15);
      for (const t of stream.getTracks()) {
        const origStop = t.stop.bind(t);
        t.stop = () => {
          (window as unknown as { __stoppedTracks: number }).__stoppedTracks++;
          return origStop();
        };
      }
      return stream;
    };
    navigator.mediaDevices.getUserMedia = async () => {
      (window as unknown as { __camStarts: number }).__camStarts++;
      return makeStream();
    };
    navigator.mediaDevices.enumerateDevices = async () =>
      [
        { deviceId: "cam-back", kind: "videoinput", label: "Rear Field Camera", groupId: "g1", toJSON: () => ({}) },
        { deviceId: "cam-front", kind: "videoinput", label: "Front Camera", groupId: "g1", toJSON: () => ({}) },
      ] as MediaDeviceInfo[];
  });

  await page.goto("/en/farmer");
  await page.getByRole("button", { name: "Expert cases", exact: true }).click();

  // Verify 3 scan modes visible
  await expect(page.getByRole("tab", { name: "Upload Image" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Live Camera" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Try Demo Crop" })).toBeVisible();

  // Test Live Camera start -> switch -> capture -> cleanup
  await page.getByRole("tab", { name: "Live Camera" }).click();
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByRole("button", { name: "Capture" })).toBeVisible();
  await page.getByRole("button", { name: "Switch camera" }).click();
  expect(await page.evaluate(() => (window as unknown as { __camStarts: number }).__camStarts)).toBe(2);
  expect(await page.evaluate(() => (window as unknown as { __stoppedTracks: number }).__stoppedTracks)).toBeGreaterThanOrEqual(1);

  await page.getByRole("button", { name: "Capture" }).click();
  await expect(page.getByRole("button", { name: "Retake" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __stoppedTracks: number }).__stoppedTracks)).toBeGreaterThanOrEqual(2);

  await page.getByLabel("Field notes").fill("Captured from camera scanner");
  await page.getByRole("button", { name: "Request expert review" }).click();
  await expect(page.locator(".km-screening-result")).toBeVisible();

  // Test Try Demo Crop gallery -> renders genuine manifest items & runs Try Scan
  await page.getByRole("tab", { name: "Try Demo Crop" }).click();
  await expect(page.locator(".km-demo-crop-card")).toHaveCount(14);
  await page.locator(".km-demo-crop-card button", { hasText: "Try Scan" }).first().click();
  await expect(page.locator(".km-screening-result")).toBeVisible();

  // Expert signs into dashboard Crop Health analytics and inspects the submitted camera capture
  await expertPage.goto("/en/dashboard");
  await expertPage.getByLabel("Account name").fill("reviewer");
  await expertPage.getByLabel("Password").fill(process.env.KM_TEST_PASSWORD!);
  await expertPage.getByRole("button", { name: "Sign in", exact: true }).click();
  await expertPage.getByRole("button", { name: "Crop Health", exact: true }).click();
  await expect(expertPage.getByRole("heading", { name: "Crop Health", level: 2 })).toBeVisible();
  await expect(expertPage.locator(".stats")).toBeVisible();
  await expect(expertPage.getByText("Captured from camera scanner").first()).toBeVisible();

  // Logo in marketing navigates cleanly to /[locale]/dashboard preserving language
  await page.goto("/hi");
  await page.locator("a.km-brand").click();
  await expect(page).toHaveURL(/\/hi\/dashboard$/);

  await expertCtx.close();
});

test("camera permission denial displays guidance while upload mode stays available", async ({ page }) => {
  await page.request.post("/api/v1/register", {
    data: { name: "denied-farmer", password: process.env.KM_TEST_PASSWORD },
  });
  await page.request.post("/api/v1/farms", {
    data: {
      name: "Denied Cam Plot",
      district: "Nashik",
      soil: "Black",
      irrigation: "Sprinkler",
      lat: 20.0,
      lon: 73.79,
      area: 2,
      crop: "potato",
      sown: "2026-10-01",
    },
  });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Permission denied", "NotAllowedError");
    };
  });
  await page.goto("/en/farmer");
  await page.getByRole("button", { name: "Expert cases", exact: true }).click();
  await page.getByRole("tab", { name: "Live Camera" }).click();
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByText(/Camera permission denied/i)).toBeVisible();
  await page.getByRole("tab", { name: "Upload Image" }).click();
  await expect(page.getByLabel("Crop photograph")).toBeVisible();
});
