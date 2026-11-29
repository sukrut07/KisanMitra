import { test, expect } from "@playwright/test";
test("Marathi mobile farmer and independent expert complete a case", async ({
  browser,
  page,
  baseURL,
}) => {
  const mobile = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const farmer = await mobile.newPage();
  await farmer.goto("/en/farmer");
  await farmer.getByLabel("Language").selectOption("mr");
  await farmer.getByRole("button", { name: "खाते उघडा", exact: true }).click();
  await farmer.locator("[name=name]").fill("pilot-grower");
  await farmer.locator("[name=password]").fill(process.env.KM_TEST_PASSWORD!);
  await farmer.getByRole("button", { name: "खाते उघडा", exact: true }).click();
  await farmer.getByRole("button", { name: /शेत नोंदणी/ }).click();
  for (const [name, value] of Object.entries({
    name: "Test plot",
    district: "Pune",
    area: "1",
    soil: "Loam",
    irrigation: "Drip",
    lat: "18.52",
    lon: "73.86",
    sown: "2026-11-01",
  }))
    await farmer.locator("[name=" + name + "]").fill(value);
  await farmer.getByRole("button", { name: "साठवा", exact: true }).click();
  await expect(
    farmer.getByRole("heading", { name: "स्थानिक हवामान" }),
  ).toBeVisible();
  await expect(farmer.getByRole("link", { name: "Open-Meteo" })).toBeVisible({
    timeout: 15000,
  });
  await farmer.getByRole("button", { name: "सल्ला ऑफलाइन साठवा" }).click();
  await farmer.getByRole("button", { name: "पूर्ण करा", exact: true }).click();
  await farmer.getByRole("button", { name: "तज्ज्ञ प्रकरणे", exact: true }).click();
  await farmer.getByLabel("पिकाचा फोटो").setInputFiles("public/icon192.png");
  await farmer.getByLabel("निरीक्षण नोंदी").fill("Test observation");
  await farmer.getByRole("button", { name: "तज्ज्ञ परीक्षण मागवा" }).click();
  await expect(farmer.getByRole("heading", { name: "तपासणी मॉडेल उपलब्ध नाही" })).toBeVisible();
  await page.goto("/en/dashboard");
  await page.getByLabel("Account name").fill("reviewer");
  await page.getByLabel("Password").fill(process.env.KM_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".stats").getByText("Completed")).toBeVisible();
  await page.getByRole("button", { name: "Expert cases" }).click();
  await expect(page.getByText("Test observation")).toBeVisible();
  const caseCard = page.locator("article", { hasText: "Test observation" });
  await caseCard.getByLabel("Expert response").fill("उद्या पुन्हा निरीक्षण नोंदवा.");
  await caseCard.getByRole("button", { name: "Send response" }).click();
  await expect(farmer.getByText("उद्या पुन्हा निरीक्षण नोंदवा.")).toBeVisible({
    timeout: 12000,
  });
  await farmer.getByRole("button", { name: "वाचले", exact: true }).click();
  await farmer
    .getByRole("button", { name: "पाणी नियोजन", exact: true })
    .click();
  await farmer.getByRole("button", { name: "पर्यायांची तुलना" }).click();
  await expect(farmer.getByText(/10,117/)).toBeVisible();
  await farmer.getByRole("button", { name: "रंग बदला" }).click();
  await farmer.reload();
  await expect(farmer.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await farmer.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await farmer.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await mobile.setOffline(true);
  await farmer.reload();
  await expect(farmer.getByRole("heading", { name: /Offline/ })).toBeVisible();
  await expect(farmer.getByText("Test plot")).toBeVisible();
  await mobile.setOffline(false);
  await farmer.reload();
  await expect(
    farmer.getByRole("heading", { name: "शेताचा आढावा" }),
  ).toBeVisible();
  await mobile.close();
});
test("public entry changes language and routes to the Hindi farmer portal", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Language").selectOption("hi");
  await page.getByRole("link", { name: "किसान कार्यक्षेत्र" }).click();
  await expect(page).toHaveURL(/hi\/farmer$/);
  await expect(page.getByLabel("खाते का नाम")).toBeVisible();
});
test('public soil layers and crop explorer work without WebGL',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');
 await expect(page.locator('canvas')).toHaveCount(0);
 await page.getByRole('button',{name:/Soil structure/}).click();
 await expect(page.getByText('A reviewed soil card records', {exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Soybean'}).click();
 await expect(page.getByText(/Glycine max/)).toBeVisible();
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');
 await page.getByRole('button',{name:'Menu'}).click();
 await page.locator('.mobile-menu').getByText('Crop intelligence').click();
 await expect(page).toHaveURL(/#crops$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
})
test('a farmer confirms soil measurements and a diary note reaches an expert',async({browser,page,baseURL})=>{
 const c=await browser.newContext({baseURL}),farmer=await c.newPage();
 await c.request.post('/api/v1/register',{data:{name:'diary-grower',password:process.env.KM_TEST_PASSWORD}});
 await c.request.post('/api/v1/farms',{data:{name:'Diary plot',district:'Pune',soil:'Clay',irrigation:'Drip',lat:18.5,lon:73.8,area:1,crop:'tomato',sown:'2026-10-01'}});
 await farmer.goto('/en/farmer');
 await farmer.getByRole('button',{name:'Soil health cards'}).click();
 await farmer.getByLabel('Report source').fill('District laboratory');
 await farmer.getByLabel('Test date').fill('2026-11-20');
 await farmer.getByLabel('Value',{exact:true}).fill('6.7');
 await farmer.getByRole('button',{name:'Confirm and save'}).click();
 await expect(farmer.getByText('District laboratory · 2026-11-20')).toBeVisible();
 await farmer.getByRole('button',{name:'Farm diary'}).click();
 await farmer.getByLabel('Field notes').fill('I irrigated the tomato plot');
 await expect(farmer.getByLabel('Activity type')).toHaveValue('irrigation');
 await c.setOffline(true);
 await farmer.getByRole('button',{name:'Confirm and save'}).click();
 await expect(farmer.getByText('Saved on this device for synchronization')).toBeVisible();
 await c.setOffline(false);
 await expect(farmer.getByText('I irrigated the tomato plot',{exact:true})).toBeVisible({timeout:15000});
 await page.request.post('/api/v1/login',{data:{name:'reviewer',password:process.env.KM_TEST_PASSWORD}});
 await page.goto('/en/dashboard');await page.getByRole('button',{name:'Farm history'}).click();
 await expect(page.getByText(/Farm diary · #/)).toBeVisible();
 await c.close();
})
test("KisanMitra 2.0 marketing subpages, 8-crop explorer, and 14-module dashboard workflows", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Potato/ }).click();
  await expect(page.getByText(/Solanum tuberosum/)).toBeVisible();
  await page.getByRole("button", { name: /Maize/ }).click();
  await expect(page.getByText(/Zea mays/)).toBeVisible();

  await page.goto("/en/technology");
  await expect(page.getByText("Climate-to-Action Engine")).toBeVisible();

  // Separate farmer + expert check on 2.0 Twin & Dashboard modules
  const fCtx = await browser.newContext({ baseURL });
  const fPage = await fCtx.newPage();
  await fCtx.request.post("/api/v1/register", {
    data: { name: "v2-grower", password: process.env.KM_TEST_PASSWORD },
  });
  await fCtx.request.post("/api/v1/farms", {
    data: {
      name: "Sahyadri Plot",
      district: "Nashik",
      soil: "Black cotton",
      irrigation: "Drip",
      lat: 20.0,
      lon: 73.78,
      area: 2,
      crop: "potato",
      sown: "2026-11-01",
    },
  });
  await fPage.goto("/en/farmer");
  await fPage.getByRole("button", { name: "My Farm", exact: true }).first().click();
  await expect(fPage.getByText(/FAO-56 7-day water budget/)).toBeVisible();
  await fCtx.close();

  await page.request.post("/api/v1/login", {
    data: { name: "reviewer", password: process.env.KM_TEST_PASSWORD },
  });
  await page.goto("/en/dashboard");
  await page.getByRole("button", { name: "Disease Surveillance" }).click();
  await expect(page.getByText(/Regional Disease Surveillance/)).toBeVisible();

  await page.getByRole("button", { name: "Farm Simulator" }).click();
  await page.getByRole("button", { name: "Compare scenarios" }).click();
  await expect(page.getByText(/Scenario A:/)).toBeVisible();

  await page.getByRole("button", { name: "AI Agent Monitor" }).click();
  await expect(page.getByText(/Central Model Registry/)).toBeVisible();

  await page.getByRole("button", { name: "Impact Analytics" }).click();
  await expect(page.getByText(/Impact Analytics Ledger/)).toBeVisible();

  await page.getByRole("button", { name: "Farm network" }).click();
  await page.getByRole("button", { name: /Sahyadri Plot/ }).click();
  await expect(page.getByText(/Farm Digital Twin/)).toBeVisible();
});

test("localized article survives reload and plays the Hindi sample", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: {
      speak: (speech: SpeechSynthesisUtterance) => {
        document.body.dataset.spoken = speech.lang + " " + speech.text;
      },
      cancel: () => {},
    }});
  });
  await page.goto("/en/technology");
  await page.getByLabel("Language").selectOption("hi");
  await expect(page).toHaveURL(/hi\/technology$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "खेती के फैसलों के पीछे का विज्ञान" })).toBeVisible();
  await page.locator("a.km-brand").click();
  await expect(page).toHaveURL(/\/hi\/dashboard$/);
  await page.getByRole("link", { name: "होम" }).first().click();
  await expect(page).toHaveURL(/\/hi$/);
  await expect(page.locator(".km-brand img")).toHaveAttribute("src", "/brand/logo.svg#light");
  await page.locator("#farmers").getByRole("button", { name: "सुनें" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", /^hi-IN .*खेत/);
  await page.getByRole("button", { name: "रोकें" }).click();
});

test("dictated notes remain editable before the farmer saves", async ({ page }) => {
  await page.addInitScript(() => {
    class Dictation {
      lang = "";
      onresult!: (event: unknown) => void;
      onend!: () => void;
      start() {
        document.body.dataset.dictationLang = this.lang;
        this.onresult({ results: [[{ transcript: "मी शेताला पाणी दिले" }]] });
        this.onend();
      }
      abort() {}
      stop() { this.onend(); }
    }
    Object.defineProperty(window, "SpeechRecognition", { value: Dictation });
  });
  await page.request.post("/api/v1/register", { data: { name: "voice-grower", password: process.env.KM_TEST_PASSWORD } });
  await page.request.post("/api/v1/farms", { data: {
    name: "Voice plot", district: "Pune", soil: "Clay", irrigation: "Drip", lat: 18.5,
    lon: 73.8, area: 1, crop: "tomato", sown: "2026-10-01",
  } });
  await page.goto("/mr/farmer");
  await page.getByRole("button", { name: "शेत दैनंदिनी", exact: true }).click();
  await page.getByRole("button", { name: "बोलून नोंदवा" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-dictation-lang", "mr-IN");
  const notes = page.locator("textarea").first();
  await expect(notes).toHaveValue("मी शेताला पाणी दिले");
  await notes.fill("आज ठिबक सिंचन केले");
  await expect(notes).toHaveValue("आज ठिबक सिंचन केले");
});

test("server dictation sends a 16 kHz mono WAV when browser recognition is absent", async ({ page }) => {
  await page.request.post("/api/v1/register", { data: { name: "wav-grower", password: process.env.KM_TEST_PASSWORD } });
  await page.request.post("/api/v1/farms", { data: {
    name: "Recording plot", district: "Pune", soil: "Clay", irrigation: "Drip", lat: 18.5,
    lon: 73.8, area: 1, crop: "tomato", sown: "2026-10-01",
  } });
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", { value: undefined });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined });
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const tone = context.createOscillator();
      const destination = context.createMediaStreamDestination();
      tone.connect(destination);
      tone.start();
      await context.resume();
      (window as unknown as { __kmTestAudio?: unknown }).__kmTestAudio = { context, tone, destination };
      return destination.stream;
    };
  });
  await page.route("**/voice/status?language=*", route => route.fulfill({ json: { bhashini_configured: true } }));
  let format: number[] = [];
  await page.route("**/voice/transcribe", route => {
    const body = route.request().postDataBuffer()!;
    const header = body.subarray(body.indexOf("RIFF"));
    if (header.toString("ascii", 8, 12) === "WAVE") {
      format = [header.readUInt16LE(20), header.readUInt16LE(22), header.readUInt32LE(24), header.readUInt16LE(34)];
    }
    return route.fulfill({ json: { transcript: "Field note" } });
  });
  await page.goto("/en/farmer");
  await page.getByRole("button", { name: "Farm diary", exact: true }).click();
  await page.getByRole("button", { name: "Dictate notes" }).click();
  const stop = page.getByRole("button", { name: "Stop", exact: true });
  await expect(stop).toBeVisible();
  // Capture enough audio frames for a complete encoded container.
  await page.waitForTimeout(1000);
  await stop.click();
  await expect(page.getByLabel("Field notes")).toHaveValue("Field note");
  expect(format).toEqual([1, 1, 16000, 16]);
});
