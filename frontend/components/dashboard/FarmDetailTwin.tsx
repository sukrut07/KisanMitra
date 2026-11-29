"use client";
import { useEffect, useState } from "react";
import { api, FarmTwin } from "../../app/types";
import { Translate } from "../../app/panels";

const TABS = [
  "overview",
  "cropCycle",
  "weather",
  "soil",
  "irrigation",
  "observations",
  "advisories",
  "cases",
  "history",
] as const;

export function FarmDetailTwin({
  farmId,
  t,
  onClose,
}: {
  farmId: number;
  t: Translate;
  onClose: () => void;
}) {
  const [twin, setTwin] = useState<FarmTwin | null>(null);
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("overview");

  useEffect(() => {
    api<FarmTwin>(`/farms/${farmId}/twin`)
      .then(setTwin)
      .catch(() => setTwin(null));
  }, [farmId]);

  if (!twin) return <section><p>{t("loading")}</p></section>;

  return (
    <section className="twin-detail-card">
      <div className="heading">
        <div>
          <small>{t("digitalTwin")} · #{twin.farm.id}</small>
          <h2>
            {twin.farm.name} · {twin.farm.district}
          </h2>
        </div>
        <button className="secondary" onClick={onClose}>
          {t("cancel")}
        </button>
      </div>

      <div className="twin-tab-strip" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? "active" : "secondary"}
            onClick={() => setActiveTab(tab)}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="gridform">
          <aside>
            <b>{t("plotProfile")}</b>
            <p>
              {twin.farm.area} acres · {twin.farm.soil} · {twin.farm.irrigation}
            </p>
            <small>
              {twin.farm.lat.toFixed(4)}, {twin.farm.lon.toFixed(4)}
            </small>
          </aside>
          <aside>
            <b>{t("growthStage")}</b>
            {twin.crop_stage ? (
              <p>
                {t(twin.crop_stage.crop)} ({twin.crop_stage.stage}) · Day{" "}
                {twin.crop_stage.days_after_sowing}/{twin.crop_stage.duration_days} · Kc{" "}
                {twin.crop_stage.kc}
              </p>
            ) : (
              <p>{t("noCycle")}</p>
            )}
          </aside>
        </div>
      )}

      {activeTab === "cropCycle" && (
        <article>
          <b>{twin.active_cycle ? `${t(twin.active_cycle.crop)} ${twin.active_cycle.variety}` : "—"}</b>
          <small>{t("sown")}: {twin.active_cycle?.sown || "—"}</small>
          {twin.crop_stage && <p>{t("progressLabel")} {twin.crop_stage.progress_pct}% · {twin.crop_stage.scientific}</p>}
        </article>
      )}

      {activeTab === "weather" && (
        <div>
          {twin.weather ? (
            <>
              <small>
                {twin.weather.note} · Fetched {new Date(twin.weather.fetched).toLocaleString()}
              </small>
              <div className="forecast">
                {twin.weather.days.map((d) => (
                  <div key={d.date}>
                    <small>{d.date.slice(5)}</small>
                    <strong>{d.temp}°</strong>
                    <small>{d.rain} mm</small>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p>{t("weatherError")}</p>
          )}
        </div>
      )}

      {activeTab === "soil" && (
        <div>
          <p>{t("soil")}: {twin.soil_profile.declared_type}</p>
          {twin.soil_profile.confirmed_report ? (
            <article>
              <b>
                {twin.soil_profile.confirmed_report.source} ·{" "}
                {twin.soil_profile.confirmed_report.measured}
              </b>
              <dl>
                {twin.soil_profile.confirmed_report.values.map((v) => (
                  <div key={v.parameter}>
                    <dt>{v.parameter}</dt>
                    <dd>
                      {v.value} {v.unit}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ) : (
            <p>{t("noRecords")}</p>
          )}
        </div>
      )}

      {activeTab === "irrigation" && (
        <div>
          <p>
            {t("estimatedDemand")}: {twin.water_budget.estimated_demand_litres.toLocaleString()} L ·
            {t("logged")}: {twin.water_budget.recorded_irrigation_litres.toLocaleString()} L
          </p>
          <small>{t("assumedEfficiency")}: {twin.water_budget.assumptions.efficiency}</small>
        </div>
      )}

      {(activeTab === "observations" || activeTab === "cases") && (
        <div>
          {!twin.observations.length && <p>{t("nocases")}</p>}
          {twin.observations.map((c) => (
            <article key={c.id}>
              <b>Case #{c.id} · {c.screening.status}</b>
              <p>{c.note}</p>
              {c.reply && <aside>{c.reviewer}: {c.reply}</aside>}
            </article>
          ))}
        </div>
      )}

      {activeTab === "advisories" && (
        <div>
          {!twin.alerts.length && <p>{t("noRecords")}</p>}
          {twin.alerts.map((al) => (
            <article key={al.id}>
              <b>{al.title}</b>
              <p>{al.message}</p>
            </article>
          ))}
        </div>
      )}

      {activeTab === "history" && (
        <div>
          {!twin.events.length && <p>{t("noRecords")}</p>}
          {twin.events.map((ev) => (
            <article key={ev.id}>
              <small>{new Date(ev.created * 1000).toLocaleString()}</small>
              <b>
                {t(ev.kind)} · #{ev.reference}
              </b>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
