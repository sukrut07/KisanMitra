"use client";
import Link from "next/link";
import { formatAccountTag, workspaceUrl } from "../../app/types";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  CloudRain,
  Droplets,
  FlaskConical,
  LayoutGrid,
  Layers,
  LogOut,
  MapPin,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Settings,
  Sliders,
  Sprout,
  SunMoon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, State } from "../../app/types";
import { translator } from "../../app/strings";
import { Climate, Observations, Planner, Tasks, Traces } from "../../app/panels";
import { History, Network } from "../../app/network";
import { AuthShell } from "../shared/AuthShell";
import { LanguageOptions } from "../shared/LanguageOptions";
import { BrandMark } from "../BrandMark";
import { FarmDetailTwin } from "./FarmDetailTwin";
import { ConnectCamera } from "../mobile-connect/ConnectCamera";
import { CropHealthAnalytics } from "../crop-intelligence/CropHealthAnalytics";
import type { ClusterCircle } from "./LeafletMap";

const LeafletMap = dynamic(() => import("./LeafletMap"), { ssr: false });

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
    es.onerror = () => {};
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

  const navItems = [
    ["overview", LayoutGrid],
    ["network", Layers],
    ["climateIntel", CloudRain],
    ["cropHealth", Sprout],
    ["soilIntel", FlaskConical],
    ["irrigationIntel", Droplets],
    ["simulator", Sliders],
    ["surveillance", Radar],
    ["calendar", CalendarDays],
    ["cases", MessagesSquare],
    ["knowledgeLib", BookOpen],
    ["agentMonitor", Activity],
    ["impactAnalytics", BarChart3],
    ["history", Layers],
    ["preferences", Settings],
  ] as const;

  const cropCounts = (() => {
    if (!state) return [];
    const latest = new Map<number, string>();
    for (const c of state.cycles) if (!latest.has(c.farm_id)) latest.set(c.farm_id, c.crop);
    const counts = new Map<string, number>();
    for (const crop of latest.values()) counts.set(crop, (counts.get(crop) || 0) + 1);
    return Array.from(counts.entries()).map(([crop, count]) => ({ crop: t(crop), count }));
  })();

  return (
    <div className="km-dashboard-shell">
      <header>
        <div className="buttons">
          <button
            type="button"
            className="iconbtn km-sidebar-toggle"
            aria-label="Toggle sidebar"
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <Link
            className="logo"
            href={"/" + locale + "/dashboard"}
            aria-label={t("overview")}
            onClick={() => {
              open("overview");
              setTwinFarmId(null);
            }}
          >
            <BrandMark />
          </Link>
        </div>
        <div className="headtools">
          <Link className="textbtn" href={"/" + locale}>
            {t("home")}
          </Link>
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => location.assign("/" + e.target.value + "/dashboard")}
          >
            <LanguageOptions />
          </select>
          <button
            className="iconbtn"
            aria-label={t("theme")}
            onClick={() => {
              theme(!dark);
              localStorage.setItem("km-dark", String(!dark));
            }}
          >
            <SunMoon size={18} />
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}

      {state === undefined ? (
        <main>
          <p>{t("loading")}</p>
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
                    key={key}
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
              <button
                className="textbtn"
                onClick={() =>
                  update(async () => {
                    const isDemo = Boolean(document.documentElement.dataset.demoRole);
                    await api("/logout", {});
                    if (isDemo) {
                      localStorage.removeItem("km-environment");
                      location.reload();
                      return;
                    }
                    setState(null);
                  })
                }
              >
                <LogOut size={15} />
                {t("logout")}
              </button>
            </div>
          </aside>

          <main className="content">
            <div className="heading">
              <div>
                <small>
                  <MapPin size={14} />
                  {formatAccountTag(state.user.org, t("demoLabel"))}
                </small>
                <h1>{t(tab === "overview" ? "intel" : tab)}</h1>
                {state.user.role === "expert" && ["overview","cropHealth","cases"].includes(tab) && <ConnectCamera state={state} locale={locale} />}
              </div>
            </div>

            {state.user.role !== "expert" ? (
              <a href={"/" + locale + "/farmer"}>{t("wrong")} ↗</a>
            ) : (
              <>
                {twinFarmId !== null ? (
                  <FarmDetailTwin
                    farmId={twinFarmId}
                    t={t}
                    onClose={() => setTwinFarmId(null)}
                  />
                ) : (
                  <>
                    {tab === "overview" && (
                      <>
                        <div className="stats">
                          {Object.entries(state.stats).map(([k, v]) => (
                            <div key={k}>
                              <small>{t(k)}</small>
                              <strong>{v.toLocaleString(locale)}</strong>
                            </div>
                          ))}
                        </div>
                        <div className="columns">
                          <section>
                            <h2>{t("farmMap")}</h2>
                            {state.farms.length ? (
                              <LeafletMap
                                farms={state.farms}
                                onSelectFarm={(fid) => setTwinFarmId(fid)}
                              />
                            ) : (
                              <p>{t("empty")}</p>
                            )}
                          </section>
                          <section>
                            <h2>{t("cropDistribution")}</h2>
                            {cropCounts.length ? (
                              <div style={{ width: "100%", height: 260 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={cropCounts}>
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                                    <XAxis dataKey="crop" />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip />
                                    <Bar dataKey="count" fill="#285d11" radius={[6, 6, 0, 0]} />
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            ) : (
                              <p>{t("empty")}</p>
                            )}
                          </section>
                        </div>
                        {farm && <Climate key={farm.id} t={t} farm={farm} />}
                        <Traces t={t} />
                      </>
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
                        {farm ? <Climate key={farm.id} t={t} farm={farm} /> : <p>{t("empty")}</p>}
                      </>
                    )}

                    {(tab === "cropHealth" || tab === "cases") && (
                      <>
                        {tab === "cropHealth" && <CropHealthAnalytics state={state} t={t} />}
                        <Observations
                          t={t}
                          state={state}
                          expert={true}
                          update={update}
                          locale={locale}
                        />
                      </>
                    )}

                    {tab === "soilIntel" && (
                      <section>
                        <h2>{t("soilIntel")}</h2>
                        <small>
                          Verified measurements retain printed laboratory units. No unvalidated soil scores or fertilizer doses are synthesized.
                        </small>
                        {!state.soil_reports.length ? (
                          <p>{t("noRecords")}</p>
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
                      </section>
                    )}

                    {tab === "irrigationIntel" && (
                      <section>
                        <h2>{t("irrigationIntel")}</h2>
                        <Planner t={t} area={farm?.area || 1} update={update} />
                      </section>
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
                          <p>{t("empty")}</p>
                        )}
                      </>
                    )}

                    {tab === "knowledgeLib" && <KnowledgeLibraryPanel t={t} update={update} />}

                    {tab === "agentMonitor" && (
                      <>
                        <Traces t={t} />
                        <ModelRegistryPanel t={t} />
                      </>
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
                          <p>{t("empty")}</p>
                        )}
                      </>
                    )}

                    {tab === "preferences" && (
                      <section>
                        <h2>{t("preferences")}</h2>
                        <p>{t("organizationLabel")} {state.user.org}</p>
                        <p>{t("roleLabel")} {state.user.role}</p>
                      </section>
                    )}
                  </>
                )}
              </>
            )}
          </main>
        </div>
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

  if (!farmId) return <section><p>{t("empty")}</p></section>;

  return (
    <section>
      <h2>{t("simulator")}</h2>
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
            ET₀ (mm/day)
            <input name="et0" type="number" step="any" defaultValue={4.5} required />
          </label>
          <label>
            Kc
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
            {t("scenarioA")} {result.scenario_a.litres.toLocaleString()} L (₹{result.scenario_a.est_cost_inr}) ·
            {t("scenarioB")} {result.scenario_b.litres.toLocaleString()} L (₹{result.scenario_b.est_cost_inr})
          </p>
          <small>{result.assumptions}</small>
        </aside>
      )}
    </section>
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
    <section>
      <h2>{t("regionalDisease")}</h2>
      <label className="farmselect">
        {t("radius")}: {epsKm}
        <input
          type="range"
          min={5}
          max={100}
          value={epsKm}
          onChange={(e) => setEpsKm(Number(e.target.value))}
        />
      </label>
      <LeafletMap farms={farms} clusters={data?.clusters || []} />
      {data && (
        <>
          <small>{data.methodology} · Consented observations: {data.total_observations}</small>
          {!data.clusters.length && <p>{t("noClusters")}</p>}
          {data.clusters.map((cl) => (
            <article key={cl.cluster_id}>
              <b>
                Cluster #{cl.cluster_id} · {cl.status}
              </b>
              <small>
                {cl.observation_count} observations across {cl.farm_count} farms · Radius {cl.radius_km} km ·
                Crops: {cl.crops.join(", ")}
              </small>
              <p>{cl.notice}</p>
            </article>
          ))}
        </>
      )}
    </section>
  );
}

function KnowledgeLibraryPanel({
  update, t,
}: {
  t: (key: string) => string;
  update: (op: () => Promise<unknown>) => Promise<boolean>;
}) {
  const [items, setItems] = useState<
    { title: string; source: string; crop: string; locale: string; text: string }[]
  >([]);

  const load = () =>
    api<{ items: typeof items }>("/knowledge")
      .then((r) => setItems(r.items))
      .catch(() => {});

  useEffect(() => {
    void load();
  }, []);

  return (
    <section>
      <h2>{t("knowledgeLib")}</h2>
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
            {t("languageLabel")} <select name="locale">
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
            {it.title} ({it.locale} · {it.crop})
          </b>
          <p>{it.text}</p>
          <a href={it.source} target="_blank" rel="noreferrer">
            {it.source} ↗
          </a>
        </article>
      ))}
    </section>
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
      .catch(() => {});
  }, []);

  return (
    <section>
      <h2>{t("modelRegistry")}</h2>
      {models.map((m) => (
        <article key={m.name}>
          <b>
            {m.name} ({m.version}) · {m.status}
          </b>
          <small>
            {m.architecture} · Crops: {m.supported_crops.join(", ")}
          </small>
          <p>{m.known_limitations}</p>
        </article>
      ))}
    </section>
  );
}

function ImpactPanel({ t }: { t: (key: string) => string }) {
  const [impact, setImpact] = useState<{
    measured_counts: Record<string, number>;
    methodology_notice: string;
  } | null>(null);

  useEffect(() => {
    api<NonNullable<typeof impact>>("/impact")
      .then(setImpact)
      .catch(() => {});
  }, []);

  if (!impact) return <section><p>{t("loading")}</p></section>;

  return (
    <section>
      <h2>{t("impactLedger")}</h2>
      <small>{impact.methodology_notice}</small>
      <div className="stats">
        {Object.entries(impact.measured_counts).map(([k, v]) => (
          <div key={k}>
            <small>{k.replaceAll("_", " ")}</small>
            <strong>{v.toLocaleString()}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
