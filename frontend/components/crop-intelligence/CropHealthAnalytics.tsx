"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { State } from "../../app/types";
import type { Translate } from "../../app/panels";
import { formatScreeningLabel } from "../../lib/crop-scanner";

export function CropHealthAnalytics({ state, t }: { state: State; t: Translate }) {
  const cases = state.cases || [];
  const recentMobile = cases.filter(c => c.screening.source === "mobile_pairing").slice(0, 5);
  const totalScans = cases.length;
  const preliminaryCount = cases.filter((c) => c.screening.status === "preliminary").length;
  const uncertainCount = cases.filter((c) =>
    ["uncertain", "unsupported_crop", "model_unavailable"].includes(c.screening.status),
  ).length;
  const pendingExpert = cases.filter((c) => !c.reply).length;
  const expertConfirmed = cases.filter((c) => Boolean(c.reply)).length;

  const condMap = new Map<string, number>();
  for (const c of cases) {
    const key = c.screening.label
      ? formatScreeningLabel(c.screening.label, t)
      : t(c.screening.status || "uncertain");
    condMap.set(key, (condMap.get(key) || 0) + 1);
  }
  const chartData = Array.from(condMap.entries()).map(([condition, count]) => ({ condition, count }));

  return (
    <section>
      <h2>{t("cropHealth")}</h2>
      <small>{t("cropAnalyticsNote")}</small>
      <div className="stats km-crop-stats">
        <div>
          <small>{t("totalScans")}</small>
          <strong>{totalScans}</strong>
        </div>
        <div>
          <small>{t("preliminary")}</small>
          <strong>{preliminaryCount}</strong>
        </div>
        <div>
          <small>{t("uncertain")}</small>
          <strong>{uncertainCount}</strong>
        </div>
        <div>
          <small>{t("pending")}</small>
          <strong>{pendingExpert}</strong>
        </div>
        <div>
          <small>{t("expertVerifiedCount")}</small>
          <strong>{expertConfirmed}</strong>
        </div>
      </div>

      {recentMobile.length > 0 && <div>
        <h3>{t("recentMobile")}</h3>
        <ul>{recentMobile.map(item => <li key={item.id}>
          #{item.id} · {state.farms.find(f => f.id === item.farm_id)?.name} · {t(item.screening.status)}
        </li>)}</ul>
      </div>}
      {chartData.length > 0 && (
        <div style={{ width: "100%", height: 220, marginTop: 12 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
              <XAxis dataKey="condition" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#285d11" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
