"use client";
import { formatAccountTag, workspaceUrl } from "../../app/types";
import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  Camera,
  Droplets,
  FlaskConical,
  Home,
  Layers,
  LogOut,
  MapPin,
  MessagesSquare,
  NotebookPen,
  Settings,
  Sprout,
} from "lucide-react";
import { api, FarmTwin, State } from "../../app/types";
import { translator } from "../../app/strings";
import {
  Ask,
  Climate,
  FarmForm,
  Observations,
  Planner,
  Tasks,
} from "../../app/panels";
import { Diary, flushDiary, Soil } from "../../app/records";
import { History } from "../../app/network";
import { AuthShell } from "../shared/AuthShell";
import { ConnectCamera } from "../mobile-connect/ConnectCamera";
import { FarmChatbot } from "../shared/FarmChatbot";
import { FarmPeopleStrip } from "../shared/PeopleIcons";
import { SavedAdvisoriesPanel } from "../shared/SavedAdvisoriesPanel";
import { FeedbackImpactPanel } from "./FeedbackImpactPanel";
import { WorkspaceHeader } from "../ui/WorkspaceHeader";
import { EmptyState, ErrorBanner, SectionCard, StatCard, StatusBadge } from "../ui/WorkspacePrimitives";
import {
  clearOfflineDataOnLogout,
  offlineDb,
  readCachedSnapshot,
  saveCachedSnapshot,
} from "../../lib/offline-db";

export function FarmerWorkspace({ locale }: { locale: string }) {
  const t = translator(locale);
  const [state, setState] = useState<State | null | undefined>(undefined);
  const [twin, setTwin] = useState<FarmTwin | null>(null);
  const [error, err] = useState("");
  const [busy, wait] = useState(false);
  const [tab, open] = useState("overview");
  const [selected, select] = useState(0);
  const [form, edit] = useState("");
  const [dark, theme] = useState(false);
  const [lastSynced, setLastSynced] = useState<string>("");
  const [online, setOnline] = useState(true);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [twinRev, setTwinRev] = useState(0);

  const flushAllOffline = useCallback(async (userId: number) => {
    await flushDiary(userId);
    if (!offlineDb) return;
    const rows = await offlineDb.pendingDiary.where("ownerId").equals(userId).toArray();
    for (const row of rows) {
      await api("/farms/" + row.farmId + "/diary", {
        request_id: row.request_id,
        kind: row.kind,
        note: row.note,
        occurred: row.occurred,
      });
      if (row.id !== undefined) await offlineDb.pendingDiary.delete(row.id);
    }
    const left = await offlineDb.pendingDiary.where("ownerId").equals(userId).count();
    setPendingQueueCount(left);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await api<State>("/workspace");
      setState(r);
      err("");
      setLastSynced(new Date().toLocaleTimeString(locale));
      await saveCachedSnapshot("workspace", r.user.id, r).catch(() => {});
      if (r.user.role === "farmer" && navigator.onLine) {
        await flushAllOffline(r.user.id).catch(() => {});
      }
    } catch (e) {
      if ((e as { status: number }).status === 401) setState(null);
      else throw e;
    }
  }, [flushAllOffline, locale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    theme(localStorage.getItem("km-dark") === "true");
    setOnline(navigator.onLine);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const load = () => refresh().catch((e) => err(e.message));
    load();
    const timer = setInterval(load, 5000);
    const onOnline = () => {
      setOnline(true);
      load();
    };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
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

  const farm = state?.farms.find((x) => x.id === selected) || state?.farms[0];
  const farmId = farm?.id;
  const userId = state?.user?.id;

  useEffect(() => {
    if (!farmId || !userId) {
      setTwin(null);
      return;
    }
    let active = true;
    api<FarmTwin>(`/farms/${farmId}/twin`)
      .then((res) => {
        if (!active) return;
        setTwin(res);
        saveCachedSnapshot(`twin-${farmId}`, userId, res).catch(() => {});
      })
      .catch(async () => {
        const cached = await readCachedSnapshot<FarmTwin>(`twin-${farmId}`, userId);
        if (active && cached) setTwin(cached);
      });
    return () => {
      active = false;
    };
  }, [farmId, userId, twinRev]);

  async function update(op: () => Promise<unknown>) {
    wait(true);
    err("");
    try {
      await op();
      await refresh();
      setTwinRev((r) => r + 1);
      return true;
    } catch (e) {
      err((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }

  const unreadAlerts = (state?.alerts || []).filter((a) => !a.read);
  const farmCases = farm ? state?.cases.filter((c) => c.farm_id === farm.id) || [] : [];
  const pendingFarmCases = farmCases.filter((c) => !c.reply).length;

  const handleLogout = () =>
    void update(async () => {
      const isDemo = Boolean(document.documentElement.dataset.demoRole);
      await api("/logout", {});
      localStorage.removeItem("km-advice");
      await clearOfflineDataOnLogout();
      if (isDemo) {
        localStorage.removeItem("km-environment");
        location.reload();
        return;
      }
      setState(null);
    });

  return (
    <div className="km-farmer-shell">
      <WorkspaceHeader
        locale={locale}
        routeSlug="farmer"
        t={t}
        dark={dark}
        onToggleTheme={() => {
          theme(!dark);
          localStorage.setItem("km-dark", String(!dark));
        }}
        user={state?.user}
        alerts={state?.alerts}
        online={online}
        switchHref={`/${locale}/dashboard`}
        switchLabel={t("dashboard")}
        onOpenSettings={() => open("preferences")}
        onLogout={handleLogout}
      />

      {error && <ErrorBanner message={error} />}

      {state === undefined ? (
        <main className="km-loading-shell">
          <p role="status">{t("loading")}</p>
        </main>
      ) : !state ? (
        <AuthShell
          locale={locale}
          surface="farmer"
          expert={false}
          t={t}
          busy={busy}
          update={update}
        />
      ) : (
        <div className="shell">
          <aside className="side">
            <small>{t("farmer")}</small>
            <nav aria-label="Farmer navigation">
              {[
                ["overview", Home],
                ["myFarm", Sprout],
                ["cases", Camera],
                ["water", Droplets],
                ["diary", NotebookPen],
                ["soilCard", FlaskConical],
                ["calendar", CalendarDays],
                ["alerts", Bell],
                ["history", Layers],
                ["preferences", Settings],
              ].map(([key, Icon]) => {
                const k = key as string;
                const IconComp = Icon as typeof Home;
                return (
                  <button
                    type="button"
                    key={k}
                    className={tab === k ? "active" : ""}
                    onClick={() => {
                      open(k);
                      edit("");
                    }}
                  >
                    <IconComp size={17} />
                    <span>{t(k)}</span>
                  </button>
                );
              })}
            </nav>
            <div className="account">
              <b>{formatAccountTag(state.user.name, t("demoLabel"))}</b>
              <small>{formatAccountTag(state.user.org, t("demoLabel"))}</small>
              {lastSynced && (
                <small>
                  {t("lastSync")}: {lastSynced}
                </small>
              )}
              <button type="button" className="textbtn" onClick={handleLogout}>
                <LogOut size={15} />
                {t("logout")}
              </button>
            </div>
          </aside>

          <main className="content km-farmer-content">
            <div className="heading km-workspace-heading">
              <div>
                <small>
                  <MapPin size={14} />
                  {farm ? `${farm.district} · ${t("region")}` : t("region")}
                  {pendingQueueCount > 0 ? ` · ${pendingQueueCount} ${t("queuedLabel")}` : ""}
                </small>
                <h1>{t(tab === "overview" ? "field" : tab)}</h1>
              </div>
              {state.user.role === "farmer" && (
                <button type="button" onClick={() => edit("farm")}>
                  ＋ {t("add")}
                </button>
              )}
            </div>

            {state.user.role !== "farmer" ? (
              <SectionCard>
                <a href={`/${locale}/dashboard`}>{t("wrong")} ↗</a>
              </SectionCard>
            ) : (
              <>
                {form && (
                  <FarmForm
                    t={t}
                    update={update}
                    close={() => edit("")}
                    farm={form === "cycle" ? farm : undefined}
                    locale={locale}
                  />
                )}

                {farm && (
                  <div className="km-farmer-plotbar">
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
                  </div>
                )}

                {!farm && (
                  <SectionCard>
                    <EmptyState icon={Sprout} message={t("empty")} />
                  </SectionCard>
                )}

                {farm && tab === "overview" && (
                  <div className="km-farmer-overview">
                    <div className="km-farmer-stats-strip">
                      <StatCard
                        label={t("crop")}
                        value={twin?.crop_stage ? t(twin.crop_stage.crop) : "—"}
                        sublabel={
                          twin?.crop_stage
                            ? `${t("day")} ${twin.crop_stage.days_after_sowing} ${t("ofLabel")} ${twin.crop_stage.duration_days}`
                            : t("noCycle")
                        }
                        icon={Sprout}
                        tone="highlight"
                      />
                      <StatCard
                        label={t("waterBudget")}
                        value={
                          twin
                            ? `${Math.round(twin.water_budget.estimated_demand_litres).toLocaleString(locale)} L`
                            : "—"
                        }
                        sublabel={
                          twin
                            ? `${t("logged")}: ${twin.water_budget.recorded_irrigation_litres.toLocaleString(locale)} L`
                            : undefined
                        }
                        icon={Droplets}
                      />
                      <StatCard
                        label={t("alerts")}
                        value={unreadAlerts.length}
                        sublabel={unreadAlerts.length ? t("highAttention") : t("noUnreadAlerts")}
                        icon={Bell}
                        tone={unreadAlerts.length > 0 ? "warn" : "default"}
                      />
                      <StatCard
                        label={t("cases")}
                        value={farmCases.length}
                        sublabel={`${pendingFarmCases} ${t("pending")}`}
                        icon={Camera}
                      />
                    </div>

                    {unreadAlerts.length > 0 && (
                      <SectionCard
                        title={`${t("alerts")} (${unreadAlerts.length})`}
                        tone="tint"
                        className="alert-banner"
                        action={
                          <StatusBadge tone="warning" dot>
                            {t("highAttention")}
                          </StatusBadge>
                        }
                      >
                        <div className="km-alert-grid">
                          {unreadAlerts.slice(0, 2).map((al) => (
                            <aside key={al.id} className="km-alert-card">
                              <div>
                                <strong>{al.title}</strong>
                                <p>{al.message}</p>
                              </div>
                              <button
                                type="button"
                                className="secondary"
                                onClick={() => update(() => api(`/alerts/${al.id}/read`, {}))}
                              >
                                {t("read")}
                              </button>
                            </aside>
                          ))}
                        </div>
                      </SectionCard>
                    )}

                    <div className="columns">
                      <Climate key={farm.id} t={t} farm={farm} />
                      <SectionCard
                        title={t("crop")}
                        eyebrow={farm.name}
                        action={
                          <button type="button" className="secondary" onClick={() => edit("cycle")}>
                            {t("cycle")}
                          </button>
                        }
                      >
                        {twin?.crop_stage && (
                          <div className="km-stage-card">
                            <div className="km-stage-head">
                              <strong>
                                {t(twin.crop_stage.crop)} · {twin.crop_stage.stage}
                              </strong>
                              <StatusBadge tone="healthy">Kc {twin.crop_stage.kc}</StatusBadge>
                            </div>
                            <small>
                              {t("day")} {twin.crop_stage.days_after_sowing} {t("ofLabel")}{" "}
                              {twin.crop_stage.duration_days}
                            </small>
                            <div className="km-stage-progress" aria-hidden="true">
                              <div style={{ width: `${Math.min(100, Math.max(4, twin.crop_stage.progress_pct))}%` }} />
                            </div>
                          </div>
                        )}
                        {state.cycles
                          .filter((c) => c.farm_id === farm.id)
                          .map((c) => (
                            <article key={c.id}>
                              <b>
                                {t(c.crop)} {c.variety}
                              </b>
                              <small>
                                {t("sown")} · {c.sown}
                              </small>
                            </article>
                          ))}
                      </SectionCard>
                    </div>

                    <Ask key={farm.id} t={t} farm={farm} locale={locale} update={update} />

                    <SavedAdvisoriesPanel farm={farm} twin={twin} t={t} locale={locale} />

                    <FeedbackImpactPanel farm={farm} locale={locale} t={t} update={update} />

                    <Tasks t={t} state={state} id={farm.id} expert={false} update={update} limit={1} />
                  </div>
                )}

                {farm && tab === "myFarm" && (
                  <SectionCard title={farm.name} eyebrow={farm.district}>
                    <FarmPeopleStrip people={farm.people} t={t} />
                    <div className="stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
                      <StatCard label={t("area")} value={`${farm.area} ${t("acresUnit")}`} icon={Layers} />
                      <StatCard label={t("soil")} value={farm.soil} icon={FlaskConical} />
                      <StatCard label={t("irrigation")} value={farm.irrigation} icon={Droplets} />
                    </div>
                    {twin && (
                      <aside>
                        <b>{t("waterBudget")}</b>
                        <p>
                          {t("demand")}: {twin.water_budget.estimated_demand_litres.toLocaleString(locale)} L ·{" "}
                          {t("logged")}: {twin.water_budget.recorded_irrigation_litres.toLocaleString(locale)} L
                        </p>
                      </aside>
                    )}
                    <div className="buttons">
                      <button type="button" className="secondary" onClick={() => open("diary")}>
                        <NotebookPen size={16} /> {t("diary")}
                      </button>
                      <button type="button" className="secondary" onClick={() => open("soilCard")}>
                        <FlaskConical size={16} /> {t("soilCard")}
                      </button>
                      <button type="button" className="secondary" onClick={() => open("water")}>
                        <Droplets size={16} /> {t("water")}
                      </button>
                    </div>
                  </SectionCard>
                )}

                {tab === "cases" && (
                  <div className="km-stack">
                    <Observations
                      t={t}
                      state={state}
                      id={farm?.id}
                      expert={false}
                      update={update}
                      locale={locale}
                      onSelectFarm={(fid) => select(fid)}
                    />
                    <SectionCard
                      title={t("connectCamera")}
                      eyebrow={t("fieldCompanion")}
                      tone="tint"
                    >
                      <p className="km-card-subtitle">{t("scanEntryHelp")}</p>
                      <ConnectCamera state={state} locale={locale} />
                    </SectionCard>
                  </div>
                )}

                {farm && tab === "water" && (
                  <Planner key={farm.id} t={t} area={farm.area || 1} update={update} />
                )}

                {farm && tab === "diary" && (
                  <Diary key={farm.id} state={state} id={farm.id} t={t} locale={locale} update={update} />
                )}

                {farm && tab === "soilCard" && (
                  <Soil key={farm.id} state={state} id={farm.id} t={t} locale={locale} update={update} />
                )}

                {farm && tab === "calendar" && (
                  <div className="km-stack">
                    <Tasks t={t} state={state} id={farm.id} expert={false} update={update} />
                    {(state.revisions || []).filter((r) => r.farm_id === farm.id).length > 0 && (
                      <SectionCard title={t("reassess")}>
                        {(state.revisions || [])
                          .filter((r) => r.farm_id === farm.id)
                          .map((rev) => (
                            <article key={rev.id}>
                              <small>
                                {rev.original_due} → {rev.updated_due}
                              </small>
                              <p>{rev.reason}</p>
                              {!rev.confirmed && (
                                <div className="buttons">
                                  <button
                                    type="button"
                                    className="secondary"
                                    onClick={() => update(() => api(`/calendar/revisions/${rev.id}/confirm`, {}))}
                                  >
                                    {t("confirm")}
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary"
                                    onClick={() => update(() => api(`/calendar/revisions/${rev.id}/reject`, {}))}
                                  >
                                    {t("rejectRevision")}
                                  </button>
                                </div>
                              )}
                            </article>
                          ))}
                      </SectionCard>
                    )}
                  </div>
                )}

                {tab === "alerts" && (
                  <SectionCard title={t("alerts")}>
                    {!(state.alerts || []).length ? (
                      <EmptyState icon={Bell} message={t("noRecords")} />
                    ) : (
                      (state.alerts || []).map((al) => (
                        <article key={al.id}>
                          <b>{al.title}</b>
                          <small>
                            {al.severity} · {new Date(al.created * 1000).toLocaleString(locale)}
                          </small>
                          <p>{al.message}</p>
                          {!al.read && (
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => update(() => api(`/alerts/${al.id}/read`, {}))}
                            >
                              {t("read")}
                            </button>
                          )}
                        </article>
                      ))
                    )}
                  </SectionCard>
                )}

                {farm && tab === "history" && <History state={state} t={t} id={farm.id} />}

                {tab === "preferences" && (
                  <FarmerPreferences t={t} locale={locale} update={update} />
                )}
              </>
            )}
          </main>

          <nav className="km-bottom-nav" aria-label="Mobile Primary Navigation">
            <button type="button" className={tab === "overview" ? "active" : ""} onClick={() => open("overview")}>
              <Home size={18} />
              <span>{t("home")}</span>
            </button>
            <button type="button" className={tab === "myFarm" ? "active" : ""} onClick={() => open("myFarm")}>
              <Sprout size={18} />
              <span>{t("myFarm")}</span>
            </button>
            <button type="button" className={tab === "cases" ? "active" : ""} onClick={() => open("cases")}>
              <Camera size={18} />
              <span>{t("scan")}</span>
            </button>
            <button type="button" className={tab === "calendar" ? "active" : ""} onClick={() => open("calendar")}>
              <CalendarDays size={18} />
              <span>{t("calendar")}</span>
            </button>
            <button type="button" className={tab === "diary" ? "active" : ""} onClick={() => open("diary")}>
              <MessagesSquare size={18} />
              <span>{t("diary")}</span>
            </button>
          </nav>
        </div>
      )}
      {state && state.farms.length > 0 && (
        <FarmChatbot
          farms={state.farms}
          selectedFarmId={farm?.id}
          onSelectFarm={select}
          locale={locale}
          t={t}
          mode="drawer"
        />
      )}
    </div>
  );
}

function FarmerPreferences({
  t,
  locale,
  update,
}: {
  t: (k: string) => string;
  locale: string;
  update: (op: () => Promise<unknown>) => Promise<boolean>;
}) {
  const [prefs, setPrefs] = useState({
    weather_alerts: true,
    expert_alerts: true,
    activity_reminders: true,
    surveillance_alerts: true,
    surveillance_consent: true,
    preferred_locale: locale,
  });

  useEffect(() => {
    api<typeof prefs>("/preferences").then(setPrefs).catch(() => {});
  }, []);

  return (
    <SectionCard title={t("preferences")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void update(() => api("/preferences", prefs, "PUT"));
        }}
      >
        {(
          [
            "weather_alerts",
            "expert_alerts",
            "activity_reminders",
            "surveillance_consent",
          ] as const
        ).map((key) => (
          <label key={key} className="pref-check">
            <input
              type="checkbox"
              checked={Boolean(prefs[key])}
              onChange={(e) => setPrefs((old) => ({ ...old, [key]: e.target.checked }))}
            />
            <span>{t(key)}</span>
          </label>
        ))}
        <button>{t("save")}</button>
      </form>
    </SectionCard>
  );
}
