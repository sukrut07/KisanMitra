"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Layers3 } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { translator } from "../../app/strings";

export function DashboardShowcase({
  locale,
  dashboardHref,
}: {
  locale: Locale;
  dashboardHref: string;
}) {
  const d = MARKETING_COPY[locale].dashboard;
  const t = translator(locale);

  return (
    <section id="organizations" className="km-dashboard-section">
      <div id="dashboard-showcase" className="km-dashboard-inner">
        <div className="km-dashboard-head">
          <span className="km-eyebrow">
            <Layers3 size={14} /> {d.eyebrow}
          </span>
          <h2>{d.heading}</h2>
          <p>{d.lead}</p>
        </div>

        <div className="km-pipeline-strip" aria-label={d.eyebrow}>
          {d.workflow.map((step, idx) => (
            <div key={step} className="km-pipeline-step">
              <span>0{idx + 1}</span>
              <strong>{step}</strong>
              {idx < d.workflow.length - 1 && <ArrowRight size={14} className="km-pipeline-arrow" />}
            </div>
          ))}
        </div>

        <div className="km-desk-frame">
          <div className="km-desk-topbar">
            <span>{t("deskTopbarTitle")}</span>
            <small>{d.badge}</small>
          </div>
          <div className="km-desk-body">
            <aside className="km-desk-sidebar" aria-hidden="true">
              <span>{t("overview")}</span>
              <span>{t("network")}</span>
              <span>{t("climateIntel")}</span>
              <span>{t("soilIntel")}</span>
              <span>{t("simulator")}</span>
              <span>{t("surveillance")}</span>
              <span>{t("cases")}</span>
              <span>{t("agentMonitor")}</span>
            </aside>
            <div className="km-desk-main">
              <div className="km-desk-kpis">
                <div>
                  <small>{t("kpiLabel")}</small>
                  <strong>{t("kpiValue")}</strong>
                </div>
                <div>
                  <small>{t("geoLabel")}</small>
                  <strong>{t("geoValue")}</strong>
                </div>
                <div>
                  <small>{t("agentExecLabel")}</small>
                  <strong>{t("agentExecValue")}</strong>
                </div>
              </div>
              <div className="km-desk-action-row">
                <Link className="km-pill km-pill-forest" href={dashboardHref}>
                  <span>{d.openCta}</span>
                  <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
