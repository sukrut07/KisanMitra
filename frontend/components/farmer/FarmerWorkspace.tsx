"use client";
import Link from "next/link";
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
  SunMoon,
  WifiOff,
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
import { LanguageOptions } from "../shared/LanguageOptions";
import { BrandMark } from "../BrandMark";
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
  const [isDemoMode, setIsDemoMode] = useState(false);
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
    setIsDemoMode(Boolean(document.documentElement.dataset.demoRole));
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

  return (
    <div className="km-farmer-shell">
      <header>
        <Link
          className="logo"
          href={isDemoMode ? "/" + locale + "/dashboard" : "/" + locale + "/farmer"}
          aria-label={isDemoMode ? t("dashboard") : t("farmer")}
        >
          <BrandMark />
        </Link>
        <div className="headtools">
          <Link className="textbtn" href={"/" + locale}>
            {t("home")}
          </Link>
          {!online && (
            <span className="offline-pill">
              <WifiOff size={14} /> {t("offlineMode")}
            </span>
          )}
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => {
              localStorage.setItem("km-locale", e.target.value);
              location.assign("/" + e.target.value + "/farmer");
            }}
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
                    key={k}
                    className={tab === k ? "active" : ""}
                    onClick={() => {
                      open(k);
                      edit("");
                    }}
                  >
                    <IconComp size={17} />
                    {t(k)}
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
              <button
                className="textbtn"
                onClick={() =>
                  update(async () => {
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
                  })
                }
              >
                <LogOut size={15} />
                {t("logout")}
              </button>
            </div>
          </aside>

          <main className="content km-farmer-content">
            <div className="heading">
              <div>
                <small>
                  <MapPin size={14} />
                  {t("region")}
                  {pendingQueueCount > 0 ? ` · ${pendingQueueCount} queued` : ""}
                </small>
                <h1>{t(tab === "overview" ? "field" : tab)}</h1>
              </div>
              {state.user.role === "farmer" && (
                <button onClick={() => edit("farm")}>＋ {t("add")}</button>
              )}
            </div>

            {state.user.role !== "farmer" ? (
              <a href={"/" + locale + "/dashboard"}>{t("wrong")} ↗</a>
            ) : (
              <>
                {form && (
                  <FarmForm
                    t={t}
                    update={update}
                    close={() => edit("")}
                    farm={form === "cycle" ? farm : undefined}
                  />
                )}

                {farm && (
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
                )}

                {!farm && (
                  <section>
                    <Sprout />
                    <p>{t("empty")}</p>
                  </section>
                )}

                {farm && tab === "overview" && (
                  <>
                    {unreadAlerts.length > 0 && (
                      <section className="alert-banner">
                        <h2>
                          <Bell size={18} /> {t("alerts")} ({unreadAlerts.length})
                        </h2>
                        {unreadAlerts.slice(0, 2).map((al) => (
                          <aside key={al.id}>
                            <strong>{al.title}</strong>
                            <p>{al.message}</p>
                            <button
                              type="button"
                              className="textbtn"
                              onClick={() => update(() => api(`/alerts/${al.id}/read`, {}))}
                            >
                              {t("read")}
                            </button>
                          </aside>
                        ))}
                      </section>
                    )}

                    <div className="columns">
                      <Climate key={farm.id} t={t} farm={farm} />
                      <section>
                        <h2>
                          <Sprout />
                          {t("crop")}
                        </h2>
                        {twin?.crop_stage && (
                          <aside>
                            <strong>
                              {t(twin.crop_stage.crop)} · {twin.crop_stage.stage}
                            </strong>
                            <small>
                              Day {twin.crop_stage.days_after_sowing} / {twin.crop_stage.duration_days} · Kc{" "}
                              {twin.crop_stage.kc}
                            </small>
                          </aside>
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
                        <button className="secondary" onClick={() => edit("cycle")}>
                          {t("cycle")}
                        </button>
                      </section>
                    </div>

                    <Ask key={farm.id} t={t} farm={farm} locale={locale} update={update} />

                    <Tasks t={t} state={state} id={farm.id} expert={false} update={update} limit={1} />
                  </>
                )}

                {farm && tab === "myFarm" && (
                  <section>
                    <h2>
                      <Sprout /> {farm.name}
                    </h2>
                    <div className="stats" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
                      <div>
                        <small>{t("area")}</small>
                        <strong>{farm.area}</strong>
                      </div>
                      <div>
                        <small>{t("soil")}</small>
                        <strong>{farm.soil}</strong>
                      </div>
                    </div>
                    {twin && (
                      <aside>
                        <b>{t("waterBudget")}</b>
                        <p>
                          {t("demand")}: {twin.water_budget.estimated_demand_litres.toLocaleString()} L · {t("logged")}:{" "}
                          {twin.water_budget.recorded_irrigation_litres.toLocaleString()} L
                        </p>
                      </aside>
                    )}
                    <div className="buttons">
                      <button className="secondary" onClick={() => open("diary")}>
                        <NotebookPen size={16} /> {t("diary")}
                      </button>
                      <button className="secondary" onClick={() => open("soilCard")}>
                        <FlaskConical size={16} /> {t("soilCard")}
                      </button>
                      <button className="secondary" onClick={() => open("water")}>
                        <Droplets size={16} /> {t("water")}
                      </button>
                    </div>
                  </section>
                )}

                {tab === "cases" && <ConnectCamera state={state} locale={locale} />}
                {tab === "cases" && (
                  <Observations
                    t={t}
                    state={state}
                    id={farm?.id}
                    expert={false}
                    update={update}
                    locale={locale}
                    onSelectFarm={(fid) => select(fid)}
                  />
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
                  <>
                    <Tasks t={t} state={state} id={farm.id} expert={false} update={update} limit={1} />
                    {(state.revisions || []).filter((r) => r.farm_id === farm.id).length > 0 && (
                      <section>
                        <h2>
                          <CalendarDays /> {t("reassess")}
                        </h2>
                        {(state.revisions || [])
                          .filter((r) => r.farm_id === farm.id)
                          .map((rev) => (
                            <article key={rev.id}>
                              <small>
                                {rev.original_due} → {rev.updated_due}
                              </small>
                              <p>{rev.reason}</p>
                              {!rev.confirmed && (
                                <button
                                  className="secondary"
                                  onClick={() => update(() => api(`/calendar/revisions/${rev.id}/confirm`, {}))}
                                >
                                  {t("confirm")}
                                </button>
                              )}
                            </article>
                          ))}
                      </section>
                    )}
                  </>
                )}

                {tab === "alerts" && (
                  <section>
                    <h2>
                      <Bell /> {t("alerts")}
                    </h2>
                    {!(state.alerts || []).length ? (
                      <p>{t("noRecords")}</p>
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
                              className="secondary"
                              onClick={() => update(() => api(`/alerts/${al.id}/read`, {}))}
                            >
                              {t("read")}
                            </button>
                          )}
                        </article>
                      ))
                    )}
                  </section>
                )}

                {farm && tab === "history" && <History state={state} t={t} id={farm.id} />}

                {tab === "preferences" && (
                  <FarmerPreferences t={t} locale={locale} update={update} />
                )}
              </>
            )}
          </main>

          <nav className="km-bottom-nav" aria-label="Mobile Primary Navigation">
            <button className={tab === "overview" ? "active" : ""} onClick={() => open("overview")}>
              <Home size={18} />
              <span>{t("home")}</span>
            </button>
            <button className={tab === "myFarm" ? "active" : ""} onClick={() => open("myFarm")}>
              <Sprout size={18} />
              <span>{t("myFarm")}</span>
            </button>
            <button className={tab === "cases" ? "active" : ""} onClick={() => open("cases")}>
              <Camera size={18} />
              <span>{t("scan")}</span>
            </button>
            <button className={tab === "calendar" ? "active" : ""} onClick={() => open("calendar")}>
              <CalendarDays size={18} />
              <span>{t("calendar")}</span>
            </button>
            <button className={tab === "diary" ? "active" : ""} onClick={() => open("diary")}>
              <MessagesSquare size={18} />
              <span>{t("diary")}</span>
            </button>
          </nav>
        </div>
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
    <section>
      <h2>
        <Settings /> {t("preferences")}
      </h2>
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
    </section>
  );
}
