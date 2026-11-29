import { expect, it } from "vitest";
import { reportHtml } from "../lib/screening-report";
import { translator } from "../app/strings";

it("escapes farm and reviewer content and preserves a localized self-contained report", () => {
  const html = reportHtml({
    id: 12, created: 1795940000, reply: "<script>alert(1)</script>",
    reviewer: "Expert", read: false, screening: {status:"uncertain", reason:"crop_mismatch",
      predicted_crop_hint:"tomato", confidence:0.82, top_candidates:[{label:"pepper/healthy",score:0.04}]},
  }, '<img src=x onerror="alert(1)">', "pepper", "mr", "data:image/jpeg;base64,AA==", translator("mr"));
  expect(html).toContain('lang="mr"');
  expect(html).toContain("पीक तपासणी अहवाल");
  expect(html).toContain("4.0%");
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(html).toContain("data:image/jpeg;base64,AA==");
});
