import { expect, test } from "@playwright/test";

test("PS 03 full farmer-to-expert comprehension, calendar, offline sharing, validation, and impact workflow", async ({
  browser,
  baseURL,
}) => {
  const farmerCtx = await browser.newContext({ baseURL });
  const expertCtx = await browser.newContext({ baseURL });
  const farmer = await farmerCtx.newPage();
  const expert = await expertCtx.newPage();

  // 1. Register farmer & create farm
  const uname = "ps03-grower-" + Date.now();
  await farmerCtx.request.post("/api/v1/register", {
    data: { name: uname, password: process.env.KM_TEST_PASSWORD },
  });
  await farmerCtx.request.post("/api/v1/farms", {
    data: {
      name: "PS03 Demo Plot",
      district: "Satara",
      area: 2,
      soil: "Loam",
      irrigation: "Drip",
      lat: 17.68,
      lon: 74.0,
      crop: "tomato",
      sown: "2026-10-01",
      people: [
        { name: "Kiran Patil", role: "family", contact: "9876543210" },
        { name: "Dr. Rao", role: "extension", contact: "9822011223" },
      ],
    },
  });

  await farmer.goto("/en/farmer");
  await expect(farmer.getByRole("heading", { name: "Field overview" })).toBeVisible({ timeout: 10000 });

  // 2. Adaptive calendar: add custom task and reschedule
  await farmer.getByRole("button", { name: "Calendar", exact: true }).click();
  await farmer.getByRole("button", { name: "+ Add activity" }).click();
  await farmer.locator("form.km-people-builder button", { hasText: "Save" }).click();
  await expect(farmer.getByText("irrigation_check")).toBeVisible();
  await farmer.getByRole("button", { name: "Reschedule" }).first().click();
  await farmer.getByRole("button", { name: "Skip" }).click();
  await expect(farmer.getByText("skipped").first()).toBeVisible();

  // 3. Overview: save offline advisory, check download + SMS/WhatsApp share + submit comprehension & savings
  await farmer.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(farmer.getByRole("link", { name: "Open-Meteo" })).toBeVisible({ timeout: 15000 });
  const saveOffline = farmer.getByRole("button", { name: "Save advisory offline" });
  if (await saveOffline.isVisible()) await saveOffline.click();
  await expect(farmer.getByRole("button", { name: "Download summary" })).toBeVisible();
  await expect(farmer.getByRole("link", { name: /WhatsApp/ }).first()).toBeVisible();

  await farmer.getByLabel("Next planned action").fill("Check drip moisture before irrigation");
  await farmer.getByRole("button", { name: "Save feedback" }).first().click();
  await expect(farmer.getByRole("button", { name: "Feedback recorded" }).first()).toBeVisible();

  await farmer.locator("[name=baseWater]").fill("8000");
  await farmer.locator("[name=currWater]").fill("6000");
  await farmer.locator("[name=baseFert]").fill("2000");
  await farmer.locator("[name=currFert]").fill("1500");
  await farmer.locator("[name=avoidedInr]").fill("5000");
  await farmer.getByRole("button", { name: "Save feedback" }).last().click();

  // 4. Submit observation case & validate from Expert Dashboard
  await farmer.getByRole("button", { name: "Expert cases", exact: true }).click();
  await farmer.getByLabel("Crop photograph").setInputFiles("public/icon192.png");
  await farmer.getByLabel("Field notes").fill("Leaf curl check for PS03 validation");
  await farmer.getByRole("button", { name: "Request expert review" }).click();
  await expect(farmer.getByText("Leaf curl check for PS03 validation")).toBeVisible({ timeout: 10000 });

  await expertCtx.request.post("/api/v1/login", {
    data: { name: "reviewer", password: process.env.KM_TEST_PASSWORD },
  });
  await expert.goto("/en/dashboard");
  await expert.getByRole("button", { name: "Expert cases" }).click();
  const card = expert.locator("article", { hasText: "Leaf curl check for PS03 validation" });
  await card.getByLabel("Expert response").fill("Continue monitoring, avoid unnecessary spray.");
  await card.getByRole("button", { name: "Send response" }).click();
  await expect(card.getByText("Continue monitoring, avoid unnecessary spray.")).toBeVisible();

  // 5. Impact Analytics displays real PS 03 metrics
  await expert.getByRole("button", { name: "Impact Analytics" }).click();
  await expect(expert.getByText("Comprehension rate").first()).toBeVisible({ timeout: 10000 });
  await expect(expert.getByText("Water savings").first()).toBeVisible();
  await expect(expert.getByText("Expert acceptance").first()).toBeVisible();

  await farmerCtx.close();
  await expertCtx.close();
});
