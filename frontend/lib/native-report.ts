import type { Farm, FarmTwin } from "../app/types";
import type { Translate } from "../components/shared/PeopleIcons";
import { personRoleLabel } from "../components/shared/PeopleIcons";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function downloadNativeFarmDocument({
  locale,
  t,
  farm,
  twin,
  adviceText,
  farmNature,
  extraTitle,
}: {
  locale: string;
  t: Translate;
  farm: Farm;
  twin?: FarmTwin | null;
  adviceText?: string;
  farmNature?: string;
  extraTitle?: string;
}) {
  const title = extraTitle || `${t("screeningReport")} · ${farm.name}`;
  const peopleRows = (farm.people || [])
    .map(
      (p) =>
        `<li><strong>${escapeHtml(p.name)}</strong> — ${escapeHtml(personRoleLabel(p.role, t))}${
          p.contact ? ` (${escapeHtml(p.contact)})` : ""
        }</li>`,
    )
    .join("");

  const stageHtml = twin?.crop_stage
    ? `<tr><th>${escapeHtml(t("crop"))}</th><td>${escapeHtml(t(twin.crop_stage.crop))} (${escapeHtml(
        twin.crop_stage.stage,
      )} · Kc ${twin.crop_stage.kc})</td></tr>
       <tr><th>${escapeHtml(t("waterBudget"))}</th><td>${Math.round(
         twin.water_budget.estimated_demand_litres,
       ).toLocaleString(locale)} L</td></tr>`
    : "";

  const soilReadings = twin?.soil_profile?.confirmed_report?.values || [];
  const soilHtml = soilReadings.length
    ? `<tr><th>${escapeHtml(t("soil"))}</th><td>${soilReadings
        .map((r) => `${escapeHtml(r.parameter)}: ${escapeHtml(String(r.value))} ${escapeHtml(r.unit)}`)
        .join(" · ")}</td></tr>`
    : "";

  const natureHtml = farmNature
    ? `<tr><th>${escapeHtml(t("farmNatureLabel"))}</th><td>${escapeHtml(farmNature)}</td></tr>`
    : "";

  const adviceBlock = adviceText
    ? `<section class="box"><h2>${escapeHtml(t("advice"))}</h2><p>${escapeHtml(adviceText)}</p></section>`
    : "";

  const html = `<!doctype html>
<html lang="${escapeHtml(locale)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, -apple-system, "Noto Sans Devanagari", "Noto Sans", sans-serif; color: #0c160d; background: #f3f2e9; margin: 0; padding: 28px; line-height: 1.55; }
  .sheet { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #d7d5c8; border-radius: 14px; padding: 28px; }
  header { border-bottom: 2px solid #285d11; padding-bottom: 14px; margin-bottom: 18px; }
  header small { color: #285d11; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
  h1 { margin: 6px 0 4px; font-size: 1.5rem; }
  table { width: 100%; border-collapse: collapse; margin: 14px 0; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #e6e4d8; font-size: 0.95rem; }
  th { width: 34%; color: #475247; font-weight: 600; }
  .box { background: #f7f9f4; border: 1px solid #cfe0c6; border-radius: 10px; padding: 14px 16px; margin-top: 16px; }
  h2 { margin: 0 0 8px; font-size: 1.05rem; color: #14291a; }
  ul { margin: 6px 0 0; padding-left: 20px; }
  footer { margin-top: 20px; font-size: 0.8rem; color: #5b665b; }
</style>
</head>
<body>
  <article class="sheet">
    <header>
      <small>KisanMitra · ${escapeHtml(locale.toUpperCase())}</small>
      <h1>${escapeHtml(title)}</h1>
      <div>${escapeHtml(farm.district)} · ${escapeHtml(String(farm.area))} ${escapeHtml(t("acresUnit"))}</div>
    </header>
    <table>
      <tbody>
        <tr><th>${escapeHtml(t("farm"))}</th><td>${escapeHtml(farm.name)}</td></tr>
        <tr><th>${escapeHtml(t("district"))}</th><td>${escapeHtml(farm.district)}</td></tr>
        <tr><th>${escapeHtml(t("area"))}</th><td>${escapeHtml(String(farm.area))} ${escapeHtml(t("acresUnit"))}</td></tr>
        <tr><th>${escapeHtml(t("soil"))}</th><td>${escapeHtml(farm.soil)}</td></tr>
        <tr><th>${escapeHtml(t("irrigation"))}</th><td>${escapeHtml(farm.irrigation)}</td></tr>
        ${natureHtml}
        ${stageHtml}
        ${soilHtml}
      </tbody>
    </table>
    ${adviceBlock}
    ${
      peopleRows
        ? `<section class="box"><h2>${escapeHtml(t("farmPeopleTitle"))}</h2><ul>${peopleRows}</ul></section>`
        : ""
    }
    <footer>
      ${escapeHtml(t("reportPrintHint"))} · ${escapeHtml(new Date().toLocaleString(locale))}
    </footer>
  </article>
</body>
</html>`;

  const blob = new Blob(["\uFEFF" + html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kisanmitra-farm-${farm.id}-${locale}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
