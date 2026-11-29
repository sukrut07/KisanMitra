"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Clock3, HelpCircle, ScanLine, ShieldCheck } from "lucide-react";
import type { State } from "../../app/types";
import type { Translate } from "../../app/panels";
import { formatScreeningLabel } from "../../lib/crop-scanner";
import { EmptyState, SectionCard, StatCard, StatusBadge } from "../ui/WorkspacePrimitives";

export function CropHealthAnalytics({ state, t }: { state: State; t: Translate }) {
  const cases = state.cases || [];
  const recentMobile = cases.filter((c) => c.screening.source === "mobile_pairing").slice(0, 5);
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
    <SectionCard title={t("cropHealth")} subtitle={t("cropAnalyticsNote")}>
      <div className="stats km-crop-stats">
        <StatCard label={t("totalScans")} value={totalScans} icon={ScanLine} />
        <StatCard label={t("preliminary")} value={preliminaryCount} icon={CheckCircle2} tone="highlight" />
        <StatCard label={t("uncertain")} value={uncertainCount} icon={HelpCircle} />
        <StatCard label={t("pending")} value={pendingExpert} icon={Clock3} tone={pendingExpert ? "warn" : "default"} />
        <StatCard label={t("expertVerifiedCount")} value={expertConfirmed} icon={ShieldCheck} tone="forest" />
      </div>

      {recentMobile.length > 0 && (
        <div className="km-recent-mobile">
          <h3>{t("recentMobile")}</h3>
          <ul className="km-mobile-feed">
            {recentMobile.map((item) => (
              <li key={item.id}>
                <span>
                  #{item.id} · {state.farms.find((f) => f.id === item.farm_id)?.name}
                </span>
                <StatusBadge tone={item.screening.status === "preliminary" ? "healthy" : "warning"}>
                  {t(item.screening.status)}
                </StatusBadge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {chartData.length > 0 ? (
        <div className="km-chart-box">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" opacity={0.6} />
              <XAxis dataKey="condition" tick={{ fontSize: 12, fill: "var(--muted)" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted)" }} />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--line)",
                  borderRadius: "10px",
                  color: "var(--ink)",
                }}
              />
              <Bar dataKey="count" fill="#285d11" radius={[8, 8, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState icon={ScanLine} message={t("noScansYet")} />
      )}
    </SectionCard>
  );
}
