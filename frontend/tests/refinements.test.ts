import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isLocale, languages, regionalLocales, registerCatalog, translated } from "../lib/locales";
import { workspaceUrl } from "../app/types";

describe("localization catalogs & utilities", () => {
  it("supports all 9 required locales with native script display names", () => {
    const expected = ["en", "mr", "hi", "gu", "pa", "kn", "ta", "te", "bn"];
    expect(Object.keys(languages)).toEqual(expected);
    for (const code of expected) {
      expect(isLocale(code)).toBe(true);
    }
    expect(isLocale("xx")).toBe(false);
  });

  it("ships complete, translated regional catalogs for gu, pa, kn, ta, te, bn", () => {
    const requiredSharedKeys = [
      "KisanMitra Intelligence · FPO & Agronomist Workspace",
      "Database-backed KPIs",
      "Geospatial Surveillance",
      "Agent Execution",
      "METRIC",
      "FIG.",
      "STRATA 01",
      "06 / FARMER PWA",
      "Farmer workspace",
      "Expert dashboard",
      "Reset demo session",
      "Upload Image",
      "Live Camera",
      "Try Demo Crop",
      "Top model softmax scores",
      "Total scans",
    ];
    for (const loc of regionalLocales) {
      const catalogPath = path.join(process.cwd(), "messages", `${loc}.json`);
      const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8")) as Record<string, string>;
      registerCatalog(loc, catalog);
      expect(Object.keys(catalog).length).toBeGreaterThanOrEqual(450);
      for (const k of requiredSharedKeys) {
        expect(catalog[k], `${loc} missing key: ${k}`).toBeTruthy();
        expect(catalog[k], `${loc} key left untranslated: ${k}`).not.toBe(k);
        expect(translated(loc, k)).toBe(catalog[k]);
      }
    }
  });
});

describe("demo workspace URL scoping", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "document");
  });

  it("appends workspace role query param only when demo role is active", () => {
    expect(workspaceUrl("/workspace")).toBe("/api/v1/workspace");
    expect(workspaceUrl("/demo/session?workspace=farmer")).toBe("/api/v1/demo/session?workspace=farmer");

    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { documentElement: { dataset: { demoRole: "expert" } } },
    });
    expect(workspaceUrl("/workspace")).toBe("/api/v1/workspace?workspace=expert");
    expect(workspaceUrl("/cases/1/review?ok=1")).toBe("/api/v1/cases/1/review?ok=1&workspace=expert");
  });
});
