"use client";
import { formatAccountTag, workspaceUrl } from "../../app/types";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  Camera,
  CloudRain,
  Download,
  Droplets,
  FlaskConical,
  History as HistoryIcon,
  LayoutGrid,
  Layers,
  LogOut,
  MapPin,
  MessagesSquare,
  Radar as RadarIcon,
  Settings,
  Sliders,
  Sprout,
  Users,
} from "lucide-react";
import { api, State } from "../../app/types";
import { translator } from "../../app/strings";
import { Climate, Observations, Planner, Tasks, Traces } from "../../app/panels";
import { History, Network } from "../../app/network";
import { AuthShell } from "../shared/AuthShell";
import { FarmChatbot } from "../shared/FarmChatbot";
import { Overview } from "./Overview";
import { FarmDetailTwin } from "./FarmDetailTwin";
import { ConnectCamera } from "../mobile-connect/ConnectCamera";
import { CropHealthAnalytics } from "../crop-intelligence/CropHealthAnalytics";
import { WorkspaceHeader } from "../ui/WorkspaceHeader";
import { EmptyState, ErrorBanner, SectionCard, StatCard, StatusBadge } from "../ui/WorkspacePrimitives";
import type { ClusterCircle } from "./LeafletMap";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Radar as RechartsRadar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Legend } from "recharts";

const LeafletMap = dynamic(() => import("./LeafletMap"), { ssr: false });

function greetingKey(): "greetingMorning" | "greetingAfternoon" | "greetingEvening" {
  const hr = new Date().getHours();
  if (hr < 12) return "greetingMorning";
  if (hr < 17) return "greetingAfternoon";
  return "greetingEvening";
}

export function DashboardWorkspace({ locale }: { locale: string }) {
  const t = translator(locale);
  const [state, setState] = useState<State | null | undefined>(undefined);
  const [error, err] = useState("");
  const [busy, wait] = useState(false);
  const [tab, open] = useState("overview");
  const [selected, select] = useState(0);
  const [twinFarmId, setTwinFarmId] = useState<number | null>(null);
  const [dark, theme] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await api<State>("/workspace");
      setState(r);
      err("");
    } catch (e) {
      if ((e as { status: number }).status === 401) setState(null);
      else throw e;
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    theme(localStorage.getItem("km-dark") === "true");
    const load = () => refresh().catch((e) => err(e.message));
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [refresh, locale]);

  useEffect(() => {
    const uid = state?.user?.id;
    if (!uid || typeof EventSource === "undefined") return;
    const es = new EventSource(workspaceUrl("/events/stream"));
    const onEvt = () => refresh().catch((e) => err(e.message));
    es.addEventListener("farm_event", onEvt);
    es.onerror = () => { };
    return () => es.close();
  }, [state?.user?.id, refresh]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  async function update(op: () => Promise<unknown>) {
    wait(true);
    err("");
    try {
      await op();
      await refresh();
      return true;
    } catch (e) {
      err((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }

  const farm = state?.farms.find((x) => x.id === selected) || state?.farms[0];
  const unreadCount = (state?.alerts || []).filter((a) => !a.read).length;

  const navItems = [
    ["overview", LayoutGrid],
    ["network", Layers],
    ["cropScanner", Camera],
    ["climateIntel", CloudRain],
    ["cropHealth", Sprout],
    ["soilIntel", FlaskConical],
    ["irrigationIntel", Droplets],
    ["simulator", Sliders],
    ["surveillance", RadarIcon],
    ["calendar", CalendarDays],
    ["cases", MessagesSquare],
    ["knowledgeLib", BookOpen],
    ["agentMonitor", Activity],
    ["impactAnalytics", BarChart3],
    ["farmerDirectory", Users],
    ["history", HistoryIcon],
    ["preferences", Settings],
  ] as const;

  const handleLogout = () =>
    void update(async () => {
      const isDemo = Boolean(document.documentElement.dataset.demoRole);
      await api("/logout", {});
      if (isDemo) {
        localStorage.removeItem("km-environment");
        location.reload();
        return;
      }
      setState(null);
    });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    e.currentTarget.style.setProperty("--dash-x", `${(nx * 24).toFixed(1)}px`);
    e.currentTarget.style.setProperty("--dash-y", `${(ny * 24).toFixed(1)}px`);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--dash-x", "0px");
    e.currentTarget.style.setProperty("--dash-y", "0px");
  };

  return (
    <div
      className="km-dashboard-shell"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <WorkspaceHeader
        locale={locale}
        routeSlug="dashboard"
        t={t}
        dark={dark}
        onToggleTheme={() => {
          theme(!dark);
          localStorage.setItem("km-dark", String(!dark));
        }}
        user={state?.user}
        alerts={state?.alerts}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        switchHref={`/${locale}/farmer`}
        switchLabel={t("farmerWorkspace")}
        onOpenSettings={() => {
          open("preferences");
          setTwinFarmId(null);
        }}
        onLogout={handleLogout}
        onLogoClick={() => {
          open("overview");
          setTwinFarmId(null);
        }}
      />

      {error && <ErrorBanner message={error} />}

      {state === undefined ? (
        <main className="km-loading-shell">
          <p role="status">{t("loading")}</p>
        </main>
      ) : !state ? (
        <AuthShell
          locale={locale}
          surface="dashboard"
          expert={true}
          t={t}
          busy={busy}
          update={update}
        />
      ) : (
        <div className="shell">
          <aside className={`side ${collapsed ? "is-collapsed" : ""}`}>
            <small>{t("dashboard")}</small>
            <nav aria-label="Dashboard Navigation">
              {navItems.map(([key, Icon]) => {
                const IconComp = Icon;
                return (
                  <button
                    type="button"
                    key={key}
                    aria-label={t(key)}
                    title={t(key)}
                    aria-current={tab === key ? "page" : undefined}
                    className={tab === key ? "active" : ""}
                    onClick={() => {
                      open(key);
                      setTwinFarmId(null);
                    }}
                  >
                    <IconComp size={17} />
                    {!collapsed && <span>{t(key)}</span>}
                  </button>
                );
              })}
            </nav>
            <div className="account">
              <b>{formatAccountTag(state.user.name, t("demoLabel"))}</b>
              <small>{formatAccountTag(state.user.org, t("demoLabel"))}</small>
              <button type="button" className="textbtn" onClick={handleLogout}>
                <LogOut size={15} />
                {t("logout")}
              </button>
            </div>
          </aside>

          <main className="content">
            <div className="heading km-workspace-heading">
              <div>
                <div className="km-heading-meta">
                  <small>
                    <MapPin size={14} />
                    {formatAccountTag(state.user.org, t("demoLabel"))} · {t("region")}
                  </small>
                  {tab === "overview" && (
                    <div className="km-heading-badges">
                      <StatusBadge tone="neutral">{state.farms.length} {t("farms")}</StatusBadge>
                      <StatusBadge tone={state.stats.pending > 0 ? "warning" : "healthy"}>
                        {state.stats.pending} {t("pending")}
                      </StatusBadge>
                      {unreadCount > 0 && (
                        <StatusBadge tone="info">{unreadCount} {t("unreadAlerts")}</StatusBadge>
                      )}
                    </div>
                  )}
                </div>
                {tab === "overview" && (
                  <p className="km-editorial-greeting">{t(greetingKey())}</p>
                )}
                <h1>{t(tab === "overview" ? "intel" : tab)}</h1>
                {state.user.role === "expert" && tab === "overview" && (
                  <ConnectCamera state={state} locale={locale} />
                )}
              </div>
            </div>

            {state.user.role !== "expert" ? (
              <SectionCard>
                <a href={`/${locale}/farmer`}>{t("wrong")} ↗</a>
              </SectionCard>
            ) : (
              <>
                {twinFarmId !== null ? (
                  <FarmDetailTwin
                    farmId={twinFarmId}
                    t={t}
                    locale={locale}
                    onClose={() => setTwinFarmId(null)}
                  />
                ) : (
                  <>
                    {tab === "overview" && (
                      <Overview
                        state={state}
                        t={t}
                        locale={locale}
                        onFarm={setTwinFarmId}
                        onNavigate={open}
                        onRefresh={refresh}
                      />
                    )}

                    {tab === "network" && (
                      <Network
                        state={state}
                        t={t}
                        choose={(id) => {
                          select(id);
                          setTwinFarmId(id);
                        }}
                      />
                    )}

                    {tab === "climateIntel" && (
                      <>
                        {farm ? (
                          <Climate key={farm.id} t={t} farm={farm} />
                        ) : (
                          <SectionCard>
                            <EmptyState message={t("empty")} />
                          </SectionCard>
                        )}
                      </>
                    )}

                    {(tab === "cropScanner" || tab === "cropHealth" || tab === "cases") && (
                      <div className="km-stack">
                        {tab === "cropHealth" && <CropHealthAnalytics state={state} t={t} />}
                        {state.farms.length > 0 && (
                          <SectionCard
                            title={t("cropScanner")}
                            eyebrow={t("connectCamera")}
                            tone="tint"
                          >
                            <div className="km-dashboard-scanner-head">
                              <p className="km-card-subtitle">{t("mobileConnectDesc")}</p>
                              <div className="km-dashboard-scanner-controls">
                                {state.farms.length > 1 && (
                                  <select
                                    aria-label={t("myFarm")}
                                    value={farm?.id || ""}
                                    onChange={(e) => select(Number(e.target.value))}
                                  >
                                    {state.farms.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.name} · {f.district}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <ConnectCamera state={state} locale={locale} />
                              </div>
                            </div>
                          </SectionCard>
                        )}
                        <Observations
                          t={t}
                          state={state}
                          id={tab === "cropScanner" ? farm?.id : undefined}
                          scannerFarmId={farm?.id}
                          expert={true}
                          showScanner={true}
                          update={update}
                          locale={locale}
                          onSelectFarm={select}
                        />
                      </div>
                    )}

                    {tab === "soilIntel" && (
                      <SectionCard title={t("soilIntel")} subtitle={t("soilDisclaimer")}>
                        {!state.soil_reports.length ? (
                          <EmptyState icon={FlaskConical} message={t("noRecords")} />
                        ) : (
                          state.soil_reports.map((rep) => (
                            <article key={rep.id}>
                              <b>
                                {state.farms.find((f) => f.id === rep.farm_id)?.name} · {rep.source} ({rep.measured})
                              </b>
                              <dl>
                                {rep.values.map((v) => (
                                  <div key={v.parameter}>
                                    <dt>{v.parameter}</dt>
                                    <dd>
                                      {v.value} {v.unit}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                              {rep.mime && (
                                <a href={workspaceUrl(`/farms/${rep.farm_id}/soil/${rep.id}/document`)}>
                                  {t("original")} ↗
                                </a>
                              )}
                            </article>
                          ))
                        )}
                      </SectionCard>
                    )}

                    {tab === "irrigationIntel" && (
                      <Planner t={t} area={farm?.area || 1} update={update} />
                    )}

                    {tab === "simulator" && (
                      <ScenarioSimulatorPanel farmId={farm?.id} area={farm?.area || 1} t={t} />
                    )}

                    {tab === "surveillance" && <SurveillancePanel t={t} farms={state.farms} />}

                    {tab === "calendar" && (
                      <>
                        {farm ? (
                          <Tasks t={t} state={state} id={farm.id} expert={true} update={update} />
                        ) : (
                          <SectionCard>
                            <EmptyState message={t("empty")} />
                          </SectionCard>
                        )}
                      </>
                    )}

                    {tab === "knowledgeLib" && <KnowledgeLibraryPanel t={t} update={update} />}

                    {tab === "agentMonitor" && (
                      <div className="km-stack">
                        <Traces t={t} />
                        <ModelRegistryPanel t={t} />
                      </div>
                    )}

                    {tab === "impactAnalytics" && <ImpactPanel t={t} />}

                    {tab === "history" && (
                      <>
                        {farm ? (
                          <>
                            <label className="farmselect">
                              {t("my")}
                              <select value={farm.id} onChange={(e) => select(+e.target.value)}>
                                {state.farms.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name} · {f.district}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <History state={state} t={t} id={farm.id} />
                          </>
                        ) : (
                          <SectionCard>
                            <EmptyState message={t("empty")} />
                          </SectionCard>
                        )}
                      </>
                    )}

                    {tab === "preferences" && (
                      <SectionCard title={t("preferences")}>
                        <div className="km-pref-meta">
                          <div>
                            <small>{t("organizationLabel")}</small>
                            <strong>{formatAccountTag(state.user.org, t("demoLabel"))}</strong>
                          </div>
                          <div>
                            <small>{t("roleLabel")}</small>
                            <strong>{t(state.user.role === "expert" ? "dashboard" : "farmer")}</strong>
                          </div>
                        </div>
                      </SectionCard>
                    )}
                  </>
                )}
              </>
            )}
          </main>
        </div>
      )}
      {state && state.farms.length > 0 && (
        <FarmChatbot
          farms={state.farms}
          selectedFarmId={twinFarmId || farm?.id}
          onSelectFarm={select}
          locale={locale}
          t={t}
          mode="drawer"
        />
      )}
    </div>
  );
}

function ScenarioSimulatorPanel({
  farmId,
  area,
  t,
}: {
  farmId?: number;
  area: number;
  t: (k: string) => string;
}) {
  const [result, setResult] = useState<{
    scenario_a: { litres: number; est_cost_inr: number };
    scenario_b: { litres: number; est_cost_inr: number };
    difference_litres: number;
    assumptions: string;
    source: string;
  } | null>(null);

  if (!farmId) {
    return (
      <SectionCard title={t("simulator")}>
        <EmptyState message={t("empty")} />
      </SectionCard>
    );
  }

  return (
    <SectionCard title={t("simulator")}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const res = await api<NonNullable<typeof result>>(`/farms/${farmId}/scenarios/compare`, {
            area: Number(f.get("area")),
            et0: Number(f.get("et0")),
            kc: Number(f.get("kc")),
            rain_a: Number(f.get("rainA")),
            rain_b: Number(f.get("rainB")),
            efficiency_a: Number(f.get("effA")),
            efficiency_b: Number(f.get("effB")),
            cost_per_1000l_inr: Number(f.get("cost")),
          });
          setResult(res);
        }}
      >
        <div className="gridform">
          <label>
            {t("area")}
            <input name="area" type="number" step="any" defaultValue={area} required />
          </label>
          <label>
            {t("et0")}
            <input name="et0" type="number" step="any" defaultValue={4.5} required />
          </label>
          <label>
            {t("kc")}
            <input name="kc" type="number" step="any" defaultValue={1.05} required />
          </label>
          <label>
            {t("rainA")}
            <input name="rainA" type="number" step="any" defaultValue={2} required />
          </label>
          <label>
            {t("rainB")}
            <input name="rainB" type="number" step="any" defaultValue={0} required />
          </label>
          <label>
            {t("effA")}
            <input name="effA" type="number" step="any" defaultValue={0.85} required />
          </label>
          <label>
            {t("effB")}
            <input name="effB" type="number" step="any" defaultValue={0.65} required />
          </label>
          <label>
            {t("waterCost")}
            <input name="cost" type="number" step="any" defaultValue={12} required />
          </label>
        </div>
        <button>{t("compare")}</button>
      </form>
      {result && (
        <aside>
          <p>
            {t("scenarioA")} {result.scenario_a.litres.toLocaleString()} L (₹{result.scenario_a.est_cost_inr}) ·{" "}
            {t("scenarioB")} {result.scenario_b.litres.toLocaleString()} L (₹{result.scenario_b.est_cost_inr})
          </p>
          <small>{result.assumptions}</small>
        </aside>
      )}
    </SectionCard>
  );
}

function SurveillancePanel({ farms, t }: { t: (key: string) => string; farms: State["farms"] }) {
  const [epsKm, setEpsKm] = useState(25);
  const [data, setData] = useState<{
    total_observations: number;
    clusters: (ClusterCircle & {
      farm_count: number;
      districts: string[];
      preliminary_screening_count: number;
      expert_confirmed_count: number;
      notice: string;
    })[];
    methodology: string;
  } | null>(null);

  useEffect(() => {
    api<NonNullable<typeof data>>(`/surveillance?eps_km=${epsKm}&min_samples=2`)
      .then(setData)
      .catch(() => setData(null));
  }, [epsKm]);

  return (
    <SectionCard title={t("regionalDisease")}>
      <label className="farmselect">
        {t("radius")}: {epsKm} km
        <input
          type="range"
          min={5}
          max={100}
          value={epsKm}
          onChange={(e) => setEpsKm(Number(e.target.value))}
        />
      </label>
      <div className="km-map-card">
        <LeafletMap farms={farms} clusters={data?.clusters || []} />
      </div>
      {data && (
        <>
          <small className="km-surveillance-meta">
            {data.methodology} · {t("consentedObs")}: {data.total_observations}
          </small>
          {!data.clusters.length && <EmptyState icon={RadarIcon} message={t("noClusters")} />}
          {data.clusters.map((cl) => (
            <article key={cl.cluster_id}>
              <b>
                {t("clusterLabel")} #{cl.cluster_id} · {cl.status}
              </b>
              <small>
                {cl.observation_count} {t("observations")} · {cl.farm_count} {t("acrossFarms")} · {t("radiusKm")}{" "}
                {cl.radius_km} km · {t("cropsLabel")}: {cl.crops.map((c) => t(c)).join(", ")}
              </small>
              <p>{cl.notice}</p>
            </article>
          ))}
        </>
      )}
    </SectionCard>
  );
}

function KnowledgeLibraryPanel({
  update,
  t,
}: {
  t: (key: string) => string;
  update: (op: () => Promise<unknown>) => Promise<boolean>;
}) {
  const [items, setItems] = useState<
    { title: string; source: string; crop: string; locale: string; text: string }[]
  >([]);
  const [crops, setCrops] = useState<
    {
      crop: string;
      scientific: string;
      category?: string;
      duration_days: number;
      ph_range?: number[];
      water_requirement_mm?: number;
      fertilizer_npk?: string;
      common_diseases?: string[];
      approach?: string;
      irrigation_method?: string;
      pest_management?: string;
      nutrient_plan?: string;
    }[]
  >([]);

  const load = () =>
    api<{ items: typeof items }>("/knowledge")
      .then((r) => setItems(r.items))
      .catch(() => { });

  useEffect(() => {
    void load();
    api<{ crops: typeof crops }>("/public/capabilities")
      .then((r) => setCrops(r.crops || []))
      .catch(() => {});
  }, []);

  return (
    <SectionCard title={t("knowledgeLib")}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          await update(async () => {
            await api("/knowledge", {
              title: fd.get("title"),
              source_name: fd.get("source_name"),
              source_url: fd.get("source_url"),
              crop: fd.get("crop"),
              locale: fd.get("locale"),
              reviewed: "2026-01-01",
              expires: "2030-12-31",
              content: fd.get("content"),
              keywords: String(fd.get("keywords"))
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
            });
            await load();
            form.reset();
          });
        }}
      >
        <div className="gridform">
          <label>
            {t("titleLabel")} <input name="title" required minLength={3} />
          </label>
          <label>
            {t("sourceName")} <input name="source_name" required minLength={2} />
          </label>
          <label>
            {t("sourceUrl")} <input name="source_url" type="url" required defaultValue="https://icar.org.in/" />
          </label>
          <label>
            {t("crop")} <input name="crop" defaultValue="tomato" required />
          </label>
          <label>
            {t("languageLabel")}{" "}
            <select name="locale">
              <option value="en">en</option>
              <option value="mr">mr</option>
              <option value="hi">hi</option>
            </select>
          </label>
          <label>
            {t("keywordsLabel")} <input name="keywords" defaultValue="irrigation,tomato" required />
          </label>
        </div>
        <label>
          {t("excerpt")} <textarea name="content" required minLength={10} />
        </label>
        <button>{t("publish")}</button>
      </form>
      {items.map((it, i) => (
        <article key={i}>
          <b>
            {it.title} ({it.locale} · {t(it.crop)})
          </b>
          <p>{it.text}</p>
          <a href={it.source} target="_blank" rel="noreferrer">
            {it.source} ↗
          </a>
        </article>
      ))}

      {crops.length > 0 && (
        <div style={{ marginTop: "1.25rem", paddingTop: "1rem", borderTop: "1px solid var(--border, #d8d5c7)" }}>
          <h3 style={{ marginBottom: "0.75rem" }}>{t("vegetableIntelligence")}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "0.75rem" }}>
            {crops.map((c) => (
              <div
                key={c.crop}
                style={{
                  padding: "0.75rem",
                  borderRadius: "10px",
                  border: "1px solid var(--border, #d8d5c7)",
                  background: "var(--surface, #fff)",
                  display: "grid",
                  gap: "0.3rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{t(c.crop)}</strong>
                  <small style={{ opacity: 0.7 }}>{c.duration_days}d · pH {c.ph_range?.join("–") || "6–7"}</small>
                </div>
                <small style={{ fontStyle: "italic", opacity: 0.75 }}>{c.scientific}</small>
                {c.approach && <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem" }}>{c.approach}</p>}
                {c.irrigation_method && (
                  <small><strong>{t("irrigation")}:</strong> {c.irrigation_method}</small>
                )}
                {c.pest_management && (
                  <small><strong>IPM:</strong> {c.pest_management}</small>
                )}
                {c.fertilizer_npk && (
                  <small><strong>NPK:</strong> {c.fertilizer_npk} · {c.water_requirement_mm ?? "—"} mm</small>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

function ModelRegistryPanel({ t }: { t: (key: string) => string }) {
  const [models, setModels] = useState<
    {
      name: string;
      version: string;
      architecture: string;
      status: string;
      supported_crops: string[];
      known_limitations: string;
    }[]
  >([]);

  useEffect(() => {
    api<{ models: typeof models }>("/models")
      .then((r) => setModels(r.models))
      .catch(() => { });
  }, []);

  return (
    <SectionCard title={t("modelRegistry")}>
      {models.map((m) => (
        <article key={m.name}>
          <b>
            {m.name} ({m.version}) · {m.status}
          </b>
          <small>
            {m.architecture} · {t("cropsLabel")}: {m.supported_crops.map((c) => t(c)).join(", ")}
          </small>
          <p>{m.known_limitations}</p>
        </article>
      ))}
    </SectionCard>
  );
}

function ImpactPanel({ t }: { t: (key: string) => string }) {
  const [impact, setImpact] = useState<{
    demo_scope?: boolean;
    measured_counts: Record<string, number>;
    ps03_metrics?: {
      advisory_reach: {
        unique_farmers_reached: number;
        total_eligible_farmers: number;
        reach_pct: number;
        audio_played: number;
      };
      comprehension: {
        response_count: number;
        understood_count: number;
        comprehension_rate_pct: number;
        bias_notice: string;
      };
      timely_actions: {
        eligible_due_count: number;
        on_time_completed: number;
        timely_action_rate_pct: number;
      };
      input_savings: {
        sample_count: number;
        input_savings_pct: number;
        water_savings_pct: number;
      };
      avoided_losses: {
        report_count: number;
        mean_observed_damage_pct: number;
        total_self_reported_avoided_loss_inr: number;
      };
      expert_validation: {
        total_completed_reviews: number;
        accepted_count: number;
        corrected_count: number;
        rejected_count: number;
        acceptance_rate_pct: number;
        avg_review_time_hours: number;
      };
    };
    methodology_notice: string;
  } | null>(null);

  useEffect(() => {
    api<NonNullable<typeof impact>>("/impact")
      .then(setImpact)
      .catch(() => { });
  }, []);

  if (!impact) {
    return (
      <SectionCard title={t("impactLedger")}>
        <p>{t("loading")}</p>
      </SectionCard>
    );
  }

  const m = impact.ps03_metrics;
  const chartData = m
    ? [
      { metric: t("advisoryReach"), value: m.advisory_reach.reach_pct },
      { metric: t("comprehensionRate"), value: m.comprehension.comprehension_rate_pct },
      { metric: t("timelyActionRate"), value: m.timely_actions.timely_action_rate_pct },
      { metric: t("inputSavingsPct"), value: Math.max(0, m.input_savings.input_savings_pct) },
      { metric: t("waterSavingsPct"), value: Math.max(0, m.input_savings.water_savings_pct) },
      { metric: t("expertAcceptanceRate"), value: m.expert_validation.acceptance_rate_pct },
    ]
    : [];

  return (
    <div className="km-stack">
      <SectionCard
        title={t("impactLedger")}
        subtitle={impact.methodology_notice}
        action={
          impact.demo_scope ? <StatusBadge tone="warning">{t("demoLabel")}</StatusBadge> : undefined
        }
      >
        {m && (
          <>
            <div className="stats km-impact-grid">
              <StatCard
                label={t("advisoryReach")}
                value={`${m.advisory_reach.reach_pct}%`}
                sublabel={`${m.advisory_reach.unique_farmers_reached} / ${m.advisory_reach.total_eligible_farmers} · audio ${m.advisory_reach.audio_played}`}
                icon={BarChart3}
              />
              <StatCard
                label={t("comprehensionRate")}
                value={`${m.comprehension.comprehension_rate_pct}%`}
                sublabel={`n=${m.comprehension.response_count}`}
                icon={BarChart3}
              />
              <StatCard
                label={t("timelyActionRate")}
                value={`${m.timely_actions.timely_action_rate_pct}%`}
                sublabel={`${m.timely_actions.on_time_completed} / ${m.timely_actions.eligible_due_count}`}
                icon={BarChart3}
              />
              <StatCard
                label={t("inputSavingsPct")}
                value={`${m.input_savings.input_savings_pct}%`}
                sublabel={`n=${m.input_savings.sample_count} (self-reported)`}
                icon={BarChart3}
              />
              <StatCard
                label={t("waterSavingsPct")}
                value={`${m.input_savings.water_savings_pct}%`}
                sublabel={`n=${m.input_savings.sample_count} (self-reported)`}
                icon={BarChart3}
              />
              <StatCard
                label={t("avoidedLossesInr")}
                value={`₹${m.avoided_losses.total_self_reported_avoided_loss_inr.toLocaleString()}`}
                sublabel={`n=${m.avoided_losses.report_count} · dmg ${m.avoided_losses.mean_observed_damage_pct}%`}
                icon={BarChart3}
              />
              <StatCard
                label={t("expertAcceptanceRate")}
                value={`${m.expert_validation.acceptance_rate_pct}%`}
                sublabel={`${m.expert_validation.accepted_count}/${m.expert_validation.total_completed_reviews} · ${m.expert_validation.avg_review_time_hours}h avg`}
                icon={BarChart3}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginTop: 14 }}>
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData}>
                    <XAxis dataKey="metric" fontSize={11} />
                    <YAxis domain={[0, 100]} unit="%" fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#285d11" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <RadarChart data={chartData}>
                    <PolarGrid stroke="#cfe0c6" />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: "#2e3a2e" }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend />
                    <RechartsRadar name={t("impactLedger")} dataKey="value" stroke="#285d11" fill="#c6f2a2" fillOpacity={0.6} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <small>{m.comprehension.bias_notice}</small>
          </>
        )}
        <div className="stats km-impact-grid" style={{ marginTop: 14 }}>
          {Object.entries(impact.measured_counts).map(([k, v]) => (
            <StatCard key={k} label={k.replaceAll("_", " ")} value={v.toLocaleString()} icon={BarChart3} />
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
