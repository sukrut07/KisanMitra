import { test, expect } from "@playwright/test";

test("paired scanner and dashboard share one case and expert reply", async ({page, browser}) => {
  const password = process.env.KM_TEST_PASSWORD;
  const phoneContext = await browser.newContext({viewport:{width:390,height:844}});
  const phone = await phoneContext.newPage();
  try {
    await page.request.post("/api/v1/register", {data:{name:"pair-grower", password}});
    const farm = await page.request.post("/api/v1/farms", {data:{name:"Pairing plot", district:"Pune", soil:"Loam",
      irrigation:"Drip", lat:18.52, lon:73.86, area:1, crop:"tomato", sown:"2026-10-01"}});
    expect(farm.ok()).toBeTruthy();
    await page.request.post("/api/v1/login",{data:{name:"reviewer",password}});
    await page.goto("/en/dashboard");
    await page.getByRole("button",{name:"Connect mobile camera"}).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").selectOption({label:"Pairing plot"});
    const link = dialog.getByRole("link",{name:/Mobile crop scanner/});
    await expect(dialog.locator('img[alt="Scan with your phone camera"]')).toBeVisible();
    const target = new URL((await link.getAttribute("href"))!);
    await phone.goto(target.pathname + target.hash);
    await expect(phone.getByText("Pairing plot", {exact:false})).toBeVisible();
    expect(new URL(phone.url()).hash).toBe("");
    await phone.reload();
    await phone.getByLabel("Choose a crop photograph").setInputFiles("public/demo-crops/tomato/early-blight.jpg");
    await phone.getByRole("button",{name:"Analyze crop",exact:true}).click();
    await expect(phone.locator(".km-screening-result")).toBeVisible();
    await expect(dialog.locator(".km-screening-result")).toBeVisible();
    const downloadPromise = phone.waitForEvent("download");
    await phone.getByRole("button", {name:"Download report"}).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/KisanMitra-report-.*\.html/);
    const fs = await import("node:fs/promises");
    const report = await fs.readFile((await download.path())!, "utf8");
    expect(report).toContain("Pairing plot");
    expect(report).toContain("data:image/jpeg;base64,");

    const caseId = (await phone.locator(".km-screening-header small").first().innerText()).match(/#(\d+)/)![1];
    await expect(dialog.locator(".km-screening-header")).toContainText("#"+caseId);
    const review = await page.request.post("/api/v1/cases/"+caseId+"/review",{data:{reply:"Inspect the lower leaves."}});
    expect(review.ok()).toBeTruthy();
    await expect(phone.getByText("Inspect the lower leaves.", {exact:true})).toBeVisible();
    await phone.getByRole("combobox").selectOption("mr");
    await expect(phone.getByRole("heading",{name:"मोबाइल पीक स्कॅनर"})).toBeVisible();
    for (const width of [390,768,1280]) {
      await phone.setViewportSize({width,height:width===768?1024:844});
      expect(await phone.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    }
    await phone.locator("a.km-scan-logo").click();
    await expect(phone).toHaveURL(/\/mr$/);
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.locator("header a.km-brand-home-link").click();
    await expect(page).toHaveURL(/\/en$/);
  } finally { await phoneContext.close(); }
});

test("manual pairing accepts the code once and supports a camera capture", async ({ page, browser }) => {
  const password = process.env.KM_TEST_PASSWORD;
  await page.request.post("/api/v1/register", {data:{name:"manual-grower",password}});
  const farm = await page.request.post("/api/v1/farms", {data:{name:"Manual plot",district:"Pune",area:1,
    soil:"Loam",irrigation:"Drip",lat:18.52,lon:73.86,crop:"tomato",sown:"2026-10-01"}});
  const invitation = await page.request.post("/api/v1/scan-sessions",{data:{farm_id:(await farm.json()).id}});
  const {id,code} = await invitation.json();
  const mobile = await browser.newContext({viewport:{width:390,height:844}});
  try {
    const phone = await mobile.newPage();
    await phone.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement("canvas");
        canvas.width=320;canvas.height=240;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle="#385c2b";ctx.fillRect(0,0,320,240);
        return canvas.captureStream(15);
      };
    });
    await phone.goto("/en/scan");
    await phone.getByLabel("Pairing code").fill(code);
    await phone.getByRole("button",{name:"Connect to dashboard"}).click();
    await phone.getByRole("button",{name:"Live Camera"}).click();
    await phone.getByRole("button",{name:"Start camera"}).click();
    await phone.getByRole("button",{name:"Capture",exact:true}).click();
    await phone.getByRole("button",{name:"Analyze crop"}).click();
    await expect(phone.locator(".km-screening-result")).toBeVisible();
    expect((await (await page.request.get("/api/v1/scan-sessions/"+id)).json()).status).toBe("completed");
    expect((await page.request.post("/api/v1/scan-sessions/claim",{data:{credential:code}})).status()).toBe(410);
  } finally { await mobile.close(); }
});
