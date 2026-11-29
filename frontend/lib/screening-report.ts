import type { Case } from "../app/types";
import type { Translate } from "../app/panels";
import { formatScreeningLabel } from "./crop-scanner";

type Result = Pick<Case, "id" | "screening" | "created" | "reply" | "reviewer" | "read">;

export function reportHtml(item: Result, farm: string, crop: string, locale: string, image: string, t: Translate) {
  const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const s = item.screening;
  const rows = (s.top_candidates || []).map(c => `<tr><td>${escape(formatScreeningLabel(c.label, t))}</td><td>${(c.score * 100).toFixed(1)}%</td></tr>`).join("");
  return `<!doctype html><html lang="${escape(locale)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>KisanMitra — ${escape(t("screeningReport"))} #${item.id}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;color:#173f2c;max-width:760px;margin:32px auto;padding:0 22px}h1{font-size:28px}small{color:#52645b}img{max-width:100%;max-height:320px;object-fit:contain}table{width:100%;border-collapse:collapse}td{padding:10px;border-bottom:1px solid #d5dfd4}section{margin:24px 0}p{white-space:pre-wrap}@media print{body{margin:0}section{break-inside:avoid}}</style>
<header><b>KisanMitra</b><h1>${escape(t("screeningReport"))} #${item.id}</h1>
<p>${escape(farm)} · ${escape(t(crop))}<br>${escape(new Date(item.created*1000).toLocaleString(locale))}</p></header>
<img src="${escape(image)}" alt="${escape(t("photo"))}">
<section><h2>${escape(t(s.status))}</h2><p>${escape(formatScreeningLabel(s.label,t))}</p>
${s.reason === "crop_mismatch" ? `<p>${escape(t("cropMismatchHint"))} ${escape(t(s.predicted_crop_hint || ""))}. ${escape(t("confirmCrop"))}</p>` : ""}
<p>${escape(t("expertEscalationNotice"))}</p><table>${rows}</table><small>${escape(t("softmaxDisclaimer"))}</small>
<p>${escape(s.limitations || "")}</p><p>${escape((s.quality_warnings || []).join("\n"))}</p></section>
<section><h2>${escape(t("review"))}</h2><p>${escape(item.reply || t("pending"))}</p><small>${escape(item.reviewer || "")}</small></section>
<footer><small>${escape(s.version || t("model_unavailable"))} · ${escape(s.inference_ms ?? "—")} ms</small><p>${escape(t("reportPrintHint"))}</p></footer></html>`;
}

export async function downloadReport(item: Result, farm: string, crop: string, locale: string, imageSrc: string, t: Translate) {
  const response = await fetch(imageSrc, {cache:"no-store"});
  if (!response.ok) throw new Error("Image unavailable");
  const photo = await response.blob();
  if (!photo.type.startsWith("image/")) throw new Error("Invalid image");
  const image = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(photo);
  });
  const url = URL.createObjectURL(new Blob([reportHtml(item, farm, crop, locale, image, t)], {type:"text/html;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = `KisanMitra-report-${item.id}-${locale}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
