import { describe, expect, it } from "vitest";
import { translator } from "../app/strings";
import { CROP_EXPLORER_ITEMS, MARKETING_COPY } from "../data/marketingContent";
import enMessages from "../messages/en.json";
import mrMessages from "../messages/mr.json";
import hiMessages from "../messages/hi.json";

describe("KisanMitra localization and crop scoping", () => {
  it("translates core farmer and dashboard strings across en, mr, hi", () => {
    for (const loc of ["en", "mr", "hi"] as const) {
      const t = translator(loc);
      expect(t("farmer")).not.toBe("farmer");
      expect(t("dashboard")).not.toBe("dashboard");
      expect(t("tomato")).not.toBe("tomato");
      expect(t("surveillance")).not.toBe("surveillance");
    }
  });

  it("keeps message catalogs aligned across locales", () => {
    expect(enMessages.farmer.tabs.length).toBe(5);
    expect(mrMessages.farmer.tabs.length).toBe(5);
    expect(hiMessages.farmer.tabs.length).toBe(5);
    expect(enMessages.dashboard.modules.length).toBe(14);
    expect(mrMessages.dashboard.modules.length).toBe(14);
    expect(hiMessages.dashboard.modules.length).toBe(14);
  });

  it("separates vision-supported crops from advisory-only crops honestly", () => {
    const visionCrops = CROP_EXPLORER_ITEMS.filter((c) => c.visionSupported).map((c) => c.id);
    const advisoryOnly = CROP_EXPLORER_ITEMS.filter((c) => !c.visionSupported).map((c) => c.id);
    expect(visionCrops).toEqual(["tomato", "potato", "pepper"]);
    expect(advisoryOnly).toEqual(["onion", "soybean", "wheat", "rice", "maize"]);
    expect(MARKETING_COPY.en.soil.layers.length).toBe(6);
  });
});

import { regionalLocales, languages } from "../lib/locales";
import { loadCatalog } from "../lib/load-catalog";
it("supplies the same nonempty translation keys for all six new languages", async () => {
  expect(Object.keys(languages)).toHaveLength(9);
  const keys = Object.keys((await loadCatalog("gu"))!).sort();
  for (const locale of regionalLocales) {
    const table = (await loadCatalog(locale))!;
    expect(Object.keys(table).sort()).toEqual(keys);
    expect(Object.values(table).every(value => value.trim().length > 0)).toBe(true);
  }
});
