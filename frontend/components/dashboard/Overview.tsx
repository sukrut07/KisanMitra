"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowUpRight,
  Bell,
  CircleCheck,
  Clock3,
  CloudRain,
  CloudSun,
  Droplets,
  FileText,
  Layers,
  MapPin,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sprout,
  Thermometer,
  UserPlus,
  Wind,
} from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { api, type Farm, type FarmPerson, type State, type Weather } from "../../app/types";
import type { Translate } from "../../app/panels";
import { FarmPeopleStrip, PersonRoleIcon, personRoleLabel } from "../shared/PeopleIcons";
import { downloadNativeFarmDocument } from "../../lib/native-report";
import { EmptyState, SectionCard, StatCard, StatusBadge } from "../ui/WorkspacePrimitives";

const Map = dynamic(() => import("./LeafletMap"), { ssr: false });
const COLORS = ["#285d11", "#5a7f42", "#8ba870", "#947d51", "#467d76", "#a3a898", "#678b32", "#c1ab7b"];

export const DashboardCard = SectionCard;

export function Overview({
  state,
  t,
  locale,
  onFarm,
  onNavigate,
  onRefresh,
}: {
  state: State;
  t: Translate;
  locale: string;
  onFarm: (id: number) => void;
  onNavigate: (tab: string) => void;
  onRefresh?: () => Promise<void>;
}) {
  const [district, setDistrict] = useState("");
  const [crop, setCrop] = useState("");
  const [personFarmId, setPersonFarmId] = useState<number>(state.farms[0]?.id || 0);
  const [personName, setPersonName] = useState("");
  const [personRole, setPersonRole] = useState<FarmPerson["role"]>("farmer");
  const [personContact, setPersonContact] = useState("");
  const [addingPerson, setAddingPerson] = useState(false);

  const farms = useMemo(
    () =>
      state.farms.filter(
        (f) =>
          (!district || f.district === district) &&
          (!crop || state.cycles.find((c) => c.farm_id === f.id)?.crop === crop),
      ),
    [state.farms, state.cycles, district, crop],
  );

  const ids = useMemo(() => new Set(farms.map((f) => f.id)), [farms]);
  const cases = useMemo(() => state.cases.filter((c) => ids.has(c.farm_id)), [state.cases, ids]);
  const alerts = useMemo(() => (state.alerts || []).filter((a) => ids.has(a.farm_id) && !a.read), [state.alerts, ids]);
  const allActions = useMemo(() => state.actions.filter((a) => ids.has(a.farm_id)), [state.actions, ids]);
  const tasks = useMemo(
    () => allActions.filter((a) => !a.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4),
    [allActions],
  );
  const completedActions = allActions.filter((a) => a.done).length;
  const actionRatePct = allActions.length ? Math.round((completedActions / allActions.length) * 100) : 0;

  const reviewed = cases.filter((c) => Boolean(c.reply)).length;
  const healthyScans = cases.filter(
    (c) => c.screening.status === "preliminary" && String(c.screening.label || "").endsWith("healthy"),
  ).length;
  const flaggedScans = Math.max(0, cases.length - healthyScans);

  const groups = Array.from(new Set(state.cycles.map((c) => c.crop)));
  const distribution = groups
    .map((c) => ({
      crop: c,
      count: farms.filter((f) => state.cycles.find((cy) => cy.farm_id === f.id)?.crop === c).length,
    }))
    .filter((c) => c.count);

  const total = distribution.reduce((n, c) => n + c.count, 0);
  let offset = 0;
  const gradient = distribution
    .map((c, i) => {
      const from = offset;
      offset += (c.count / total) * 100;
      return `${COLORS[i % COLORS.length]} ${from}% ${offset}%`;
    })
    .join(",");

  const action = (tab: string, cardLabel: string) => (
    <button
      type="button"
      className="km-card-link"
      aria-label={`${t("viewAnalytics")} · ${cardLabel}`}
      onClick={() => onNavigate(tab)}
    >
      <ArrowUpRight size={17} />
    </button>
  );

  const recentEvents = state.events.filter((e) => ids.has(e.farm_id)).slice(0, 4);
  const totalArea = Number(farms.reduce((n, f) => n + f.area, 0).toFixed(1));

  const soilCoveredFarms = new Set((state.soil_reports || []).filter((r) => ids.has(r.farm_id)).map((r) => r.farm_id)).size;
  const soilCoveragePct = farms.length ? Math.round((soilCoveredFarms / farms.length) * 100) : 0;
  const healthyRatioPct = cases.length ? Math.round((healthyScans / cases.length) * 100) : 100;
  const expertReviewPct = cases.length ? Math.round((reviewed / cases.length) * 100) : 100;
  const peopleCoveredFarms = farms.filter((f) => (f.people || []).length > 0).length;
  const peopleCoveragePct = farms.length ? Math.round((peopleCoveredFarms / farms.length) * 100) : 0;
  const diaryCoveredFarms = new Set((state.diary || []).filter((d) => ids.has(d.farm_id)).map((d) => d.farm_id)).size;
  const diaryCoveragePct = farms.length ? Math.round((diaryCoveredFarms / farms.length) * 100) : 0;

  const spiderData = [
    { axis: t("soil"), score: soilCoveragePct },
    { axis: t("timelyActionRate"), score: actionRatePct },
    { axis: t("healthyFlag"), score: healthyRatioPct },
    { axis: t("expertVerifiedCount"), score: expertReviewPct },
    { axis: t("farmPeopleTitle"), score: peopleCoveragePct },
    { axis: t("diary"), score: diaryCoveragePct },
  ];

  return (
    <div className="km-overview">
      <div className="km-filterbar">
        <span>
          <Sprout size={17} />
          {t("fieldOverview")}
        </span>
        <div>
          <select aria-label={t("districtFilter")} value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">{t("allDistricts")}</option>
            {Array.from(new Set(state.farms.map((f) => f.district))).map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select aria-label={t("cropFilter")} value={crop} onChange={(e) => setCrop(e.target.value)}>
            <option value="">{t("allCrops")}</option>
            {groups.map((c) => (
              <option value={c} key={c}>
                {t(c)}
              </option>
            ))}
          </select>
          {(crop || district) && (
            <button
              type="button"
              className="secondary km-reset-btn"
              onClick={() => {
                setCrop("");
                setDistrict("");
              }}
            >
              <RotateCcw size={13} /> {t("clearFilters")}
            </button>
          )}
        </div>
      </div>

      <div className="km-kpi-grid stats">
        <StatCard
          label={t("farms")}
          value={farms.length.toLocaleString(locale)}
          sublabel={`${totalArea.toLocaleString(locale)} ${t("acresUnit")}`}
          icon={Layers}
          className="km-kpi-farms"
        />
        <StatCard
          label={t("area")}
          value={totalArea.toLocaleString(locale)}
          sublabel={t("region")}
          icon={MapPin}
          className="km-kpi-area"
        />
        <StatCard
          label={t("totalScans")}
          value={cases.length.toLocaleString(locale)}
          sublabel={`${healthyScans} ${t("healthyFlag")} · ${flaggedScans} ${t("flaggedFlag")}`}
          icon={ScanLine}
          className="km-kpi-totalScans"
        />
        <StatCard
          label={t("pending")}
          value={(cases.length - reviewed).toLocaleString(locale)}
          sublabel={`${reviewed} ${t("expertVerifiedCount")}`}
          icon={Clock3}
          tone={cases.length - reviewed > 0 ? "highlight" : "default"}
          className="km-kpi-pending"
        />
        <StatCard
          label={t("unreadAlerts")}
          value={alerts.length.toLocaleString(locale)}
          sublabel={alerts.length ? t("highAttention") : t("climateRiskNormal")}
          icon={Bell}
          tone={alerts.length > 0 ? "warn" : "default"}
          className="km-kpi-unreadAlerts"
        />
        <StatCard
          label={t("done")}
          value={completedActions.toLocaleString(locale)}
          sublabel={`${actionRatePct}% ${t("actionRate")}`}
          icon={CircleCheck}
          className="km-kpi-done"
        />
      </div>

      <div className="km-overview-main">
        <SectionCard title={t("farmMap")} eyebrow={t("yourNetwork")} className="km-map-card" action={action("network", t("farmMap"))}>
          {farms.length ? (
            <Map farms={farms} onSelectFarm={onFarm} />
          ) : (
            <EmptyState icon={MapPin} message={t("noMatchingFarms")} />
          )}
          <div className="km-map-caption">
            <span className="km-dot" />
            {t("mapHelp")}
          </div>
          <div className="km-farm-chips">
            {farms.slice(0, 6).map((f) => (
              <button type="button" className="secondary" onClick={() => onFarm(f.id)} key={f.id}>
                <MapPin size={13} />
                {f.name}
                <ArrowUpRight size={13} />
              </button>
            ))}
          </div>
        </SectionCard>

        <div className="km-overview-rail">
          <SectionCard title={t("cropDistribution")} eyebrow={t("topCategories")} action={action("cropHealth", t("cropDistribution"))}>
            {total ? (
              <div className="km-crop-mix">
                <div
                  className="km-donut"
                  role="img"
                  aria-label={distribution.map((c) => `${t(c.crop)}: ${c.count}`).join(", ")}
                  style={{ background: `conic-gradient(${gradient})` }}
                >
                  <div>
                    <strong>{total}</strong>
                    <small>{t("farms")}</small>
                  </div>
                </div>
                <ul>
                  {distribution.map((c, i) => (
                    <li key={c.crop}>
                      <span className="km-dot" style={{ background: COLORS[i % COLORS.length] }} />
                      <span>{t(c.crop)}</span>
                      <b>{c.count}</b>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyState icon={Sprout} message={t("noRecords")} />
            )}
          </SectionCard>

          <SectionCard
            title={t("reviewQueue")}
            eyebrow={t("cropHealth")}
            tone="forest"
            className="km-review-card"
            action={action("cases", t("reviewQueue"))}
          >
            <div className="km-review-count">
              <strong>{cases.length - reviewed}</strong>
              <span>{t("pending")}</span>
            </div>
            <p>{t("reviewHelp")}</p>
            <button type="button" onClick={() => onNavigate("cases")}>
              {t("openReviews")}
              <ArrowUpRight size={16} />
            </button>
          </SectionCard>
        </div>
      </div>

      <div className="km-overview-bottom">
        <SectionCard title={t("spiderChartTitle")} subtitle={t("spiderChartSub")} eyebrow={t("intel")}>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <RadarChart data={spiderData}>
                <PolarGrid stroke="#cfe0c6" />
                <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "#2e3a2e" }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Radar
                  name={t("intel")}
                  dataKey="score"
                  stroke="#285d11"
                  fill="#c6f2a2"
                  fillOpacity={0.62}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title={t("farmPeopleTitle")} eyebrow={t("yourNetwork")}>
          <div style={{ display: "grid", gap: "0.75rem" }}>
            {farms.slice(0, 4).map((f) => (
              <div
                key={f.id}
                style={{
                  padding: "0.65rem 0.75rem",
                  borderRadius: "10px",
                  border: "1px solid var(--border, #d8d5c7)",
                  display: "grid",
                  gap: "0.4rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                  <strong>{f.name} · {f.district}</strong>
                  <button
                    type="button"
                    className="secondary"
                    style={{ fontSize: "0.78rem", padding: "0.3rem 0.6rem" }}
                    onClick={() =>
                      downloadNativeFarmDocument({
                        locale,
                        t,
                        farm: f,
                        adviceText: `${f.name} (${f.district}) · ${f.soil} · ${f.irrigation}`,
                      })
                    }
                  >
                    <FileText size={13} /> {t("downloadNativeDoc")}
                  </button>
                </div>
                <FarmPeopleStrip people={f.people} t={t} />
              </div>
            ))}

            {farms.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetFarm = personFarmId || farms[0].id;
                  if (!personName.trim() || !targetFarm) return;
                  setAddingPerson(true);
                  try {
                    await api(`/farms/${targetFarm}/people`, {
                      name: personName.trim(),
                      role: personRole,
                      contact: personContact.trim(),
                    });
                    setPersonName("");
                    setPersonContact("");
                    if (onRefresh) await onRefresh();
                  } finally {
                    setAddingPerson(false);
                  }
                }}
                style={{ display: "grid", gap: "0.5rem", paddingTop: "0.35rem", borderTop: "1px dashed var(--border, #d8d5c7)" }}
              >
                <small style={{ fontWeight: 600 }}>{t("addRegisteredPerson")}</small>
                <div className="km-people-inputs">
                  <select
                    aria-label={t("farm")}
                    value={personFarmId || farms[0]?.id}
                    onChange={(e) => setPersonFarmId(Number(e.target.value))}
                  >
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("personRole")}
                    value={personRole}
                    onChange={(e) => setPersonRole(e.target.value as FarmPerson["role"])}
                  >
                    <option value="farmer">{personRoleLabel("farmer", t)}</option>
                    <option value="family">{personRoleLabel("family", t)}</option>
                    <option value="extension">{personRoleLabel("extension", t)}</option>
                  </select>
                  <input
                    type="text"
                    placeholder={t("personName")}
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    required
                    minLength={2}
                  />
                  <input
                    type="text"
                    placeholder={t("personContact")}
                    value={personContact}
                    onChange={(e) => setPersonContact(e.target.value)}
                  />
                  <button type="submit" disabled={addingPerson}>
                    <UserPlus size={14} /> {t("addPersonBtn")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </SectionCard>
      </div>

      <div className="km-overview-bottom">
        <WeatherSummary farms={farms} t={t} locale={locale} />

        <SectionCard title={t("healthyVsFlagged")} eyebrow={t("cropHealth")} action={action("cropHealth", t("healthyVsFlagged"))}>
          {cases.length ? (
            <div className="km-health-split">
              <div className="km-split-bar" aria-hidden="true">
                <span
                  className="km-split-healthy"
                  style={{ width: `${Math.round((healthyScans / cases.length) * 100)}%` }}
                />
                <span
                  className="km-split-flagged"
                  style={{ width: `${Math.round((flaggedScans / cases.length) * 100)}%` }}
                />
              </div>
              <div className="km-split-legend">
                <div>
                  <StatusBadge tone="healthy" dot>
                    {t("healthyFlag")}
                  </StatusBadge>
                  <strong>{healthyScans}</strong>
                </div>
                <div>
                  <StatusBadge tone="warning" dot>
                    {t("flaggedFlag")}
                  </StatusBadge>
                  <strong>{flaggedScans}</strong>
                </div>
                <div>
                  <StatusBadge tone="forest" dot>
                    {t("expertVerifiedCount")}
                  </StatusBadge>
                  <strong>{reviewed}</strong>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon={ShieldCheck} message={t("noScansYet")} />
          )}

          <div className="km-sub-divider" />
          <div className="km-card-subhead">
            <b>{t("recentScans")}</b>
            <button type="button" className="textbtn" onClick={() => onNavigate("cases")}>
              {t("openReviews")}
            </button>
          </div>
          {cases.length ? (
            <ul className="km-action-list">
              {[...cases]
                .sort((a, b) => b.created - a.created)
                .slice(0, 3)
                .map((c) => {
                  const isHealthy = String(c.screening.label || "").endsWith("healthy");
                  const tone = c.reply ? "forest" : isHealthy ? "healthy" : "warning";
                  return (
                    <li key={c.id}>
                      <span className="km-list-icon">
                        <ScanLine size={16} />
                      </span>
                      <div>
                        <b>{state.farms.find((f) => f.id === c.farm_id)?.name}</b>
                        <small>
                          {new Date(c.created * 1000).toLocaleDateString(locale)} · #{c.id}
                        </small>
                        <StatusBadge tone={tone}>
                          {t(c.reply ? "expertVerifiedCount" : c.screening.status)}
                        </StatusBadge>
                      </div>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="km-empty-state">{t("noScansYet")}</p>
          )}
        </SectionCard>

        <SectionCard title={t("nextActions")} eyebrow={t("fpoInsights")} action={action("calendar", t("nextActions"))}>
          {tasks.length ? (
            <ul className="km-action-list">
              {tasks.map((a) => (
                <li key={a.id}>
                  <span className="km-list-icon">
                    <Clock3 size={16} />
                  </span>
                  <div>
                    <b>{t(a.kind)}</b>
                    <small>
                      {state.farms.find((f) => f.id === a.farm_id)?.name} · {a.due}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="km-card-link"
                    aria-label={`${t("viewAnalytics")} · ${t(a.kind)}`}
                    onClick={() => onNavigate("calendar")}
                  >
                    <ArrowUpRight size={15} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CircleCheck} message={t("noPendingTasks")} />
          )}
          <button type="button" className="km-advisory-link" onClick={() => onNavigate("irrigationIntel")}>
            <span>
              <Droplets size={16} /> {t("planWater")}
            </span>
            <ArrowUpRight size={16} />
          </button>
        </SectionCard>
      </div>

      <div className="km-overview-insights">
        <SectionCard title={t("activityTrend")} eyebrow={t("history")} action={action("history", t("activityTrend"))}>
          {recentEvents.length ? (
            <ul className="km-action-list">
              {recentEvents.map((ev) => (
                <li key={ev.id}>
                  <span className="km-list-icon">
                    <Activity size={16} />
                  </span>
                  <div>
                    <b>
                      {t(ev.kind)} · #{ev.reference}
                    </b>
                    <small>
                      {state.farms.find((f) => f.id === ev.farm_id)?.name} ·{" "}
                      {new Date(ev.created * 1000).toLocaleString(locale)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Activity} message={t("noActivityYet")} />
          )}
        </SectionCard>

        <SectionCard title={t("fieldAlerts")} eyebrow={t("alerts")} action={action("climateIntel", t("fieldAlerts"))}>
          {alerts.length > 0 ? (
            <ul className="km-action-list">
              {alerts.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <span className="km-list-icon">
                    <Bell size={16} />
                  </span>
                  <div>
                    <b>{a.title}</b>
                    <p className="km-alert-msg">{a.message}</p>
                    <small>
                      {state.farms.find((f) => f.id === a.farm_id)?.name} · {t(a.severity)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Bell} message={t("noUnreadAlerts")} />
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function WeatherSummary({ farms, t, locale }: { farms: Farm[]; t: Translate; locale: string }) {
  const [selected, setSelected] = useState(0);
  const farm = farms.find((f) => f.id === selected) || farms[0];
  const [weather, setWeather] = useState<Weather | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);

  useEffect(() => {
    let active = true;
    setWeather(null);
    setFailed(false);
    if (farm) {
      api<Weather>(`/farms/${farm.id}/weather`)
        .then((w) => {
          if (active) setWeather(w);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    }
    return () => {
      active = false;
    };
  }, [farm?.id, attempt]);

  const stale =
    weather && (!Number.isFinite(Date.parse(weather.fetched)) || Date.now() - Date.parse(weather.fetched) > 86400000);
  const day = weather?.days?.[0];
  const hour = weather?.hours?.[0];
  const riskKey = !day
    ? "climateRiskNormal"
    : day.rain >= 10
      ? "climateRiskRain"
      : day.temp >= 38
        ? "climateRiskHeat"
        : "climateRiskNormal";
  const riskTone = riskKey === "climateRiskRain" ? "info" : riskKey === "climateRiskHeat" ? "warning" : "healthy";

  return (
    <SectionCard
      title={t("climateIntel")}
      eyebrow={farm?.district || t("localWeather")}
      action={day ? <StatusBadge tone={riskTone}>{t(riskKey)}</StatusBadge> : undefined}
      className="km-weather-card"
    >
      {farms.length > 0 && (
        <select aria-label={t("weatherFarm")} value={farm?.id} onChange={(e) => setSelected(+e.target.value)}>
          {farms.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      )}
      {!farm ? (
        <EmptyState icon={CloudSun} message={t("noMatchingFarms")} />
      ) : !weather ? (
        <p role="status" className="km-weather-status">
          {t(failed ? "weatherError" : "loading")}{" "}
          {failed && (
            <button type="button" className="textbtn" onClick={() => retry(attempt + 1)}>
              {t("retry")}
            </button>
          )}
        </p>
      ) : stale || !day ? (
        <p className="km-empty-state">{t("weatherError")}</p>
      ) : (
        <>
          <div className="km-weather-now">
            <span className="km-weather-hero-icon">
              {day.rain > 0 ? <CloudRain size={34} /> : <CloudSun size={34} />}
            </span>
            <strong>
              {day.temp}°<small>{t("forecastHigh")}</small>
            </strong>
            <div className="km-weather-metrics">
              <span>
                <Droplets size={14} /> <b>{day.rain}</b> <small>{t("rain")}</small>
              </span>
              {typeof hour?.humidity === "number" && (
                <span>
                  <Thermometer size={14} /> {Math.round(hour.humidity)}% <small>{t("humidity")}</small>
                </span>
              )}
              {typeof hour?.wind === "number" && (
                <span>
                  <Wind size={14} /> {Math.round(hour.wind)} km/h <small>{t("wind")}</small>
                </span>
              )}
            </div>
          </div>
          <div className="km-weather-days">
            {weather.days.slice(0, 4).map((d) => (
              <div key={d.date}>
                <small>{new Date(d.date + "T12:00:00").toLocaleDateString(locale, { weekday: "short" })}</small>
                <Thermometer size={14} />
                <b>{d.temp}°</b>
                <small>{d.rain} mm</small>
              </div>
            ))}
          </div>
          <small className="km-weather-source">
            <a href={weather.source} target="_blank" rel="noreferrer">
              Open-Meteo ↗
            </a>{" "}
            · {new Date(weather.fetched).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
          </small>
        </>
      )}
    </SectionCard>
  );
}
