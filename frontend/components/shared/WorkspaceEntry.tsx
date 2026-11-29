"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../app/types";
import { translator } from "../../app/strings";
import { clearOfflineDataOnLogout } from "../../lib/offline-db";

export function WorkspaceEntry({ locale, role, children }: { locale:string; role:"farmer"|"expert"; children:ReactNode }) {
  const [mode, setMode] = useState<"loading"|"demo"|"account"|"failed">("loading");
  const t = translator(locale);
  useEffect(() => {
    let active = true;
    const start = async () => {
      const { enabled } = await api<{enabled:boolean}>("/demo/status");
      if (!active) return;
      if (enabled) {
        const enter = () => api<{created:boolean}>("/demo/session?workspace=" + role, {});
        const session = navigator.locks ? await navigator.locks.request("km-demo-session", enter) : await enter();
        if (!active) return;
        if (session.created || localStorage.getItem("km-environment") !== "demo") {
          localStorage.removeItem("km-advice");
          await clearOfflineDataOnLogout();
        }
        if (!active) return;
        document.documentElement.dataset.demoRole = role;
      } else if (localStorage.getItem("km-environment") === "demo") {
        localStorage.removeItem("km-advice");
        await clearOfflineDataOnLogout();
      }
      if (!active) return;
      localStorage.setItem("km-environment", enabled ? "demo" : "account");
      setMode(enabled ? "demo" : "account");
    };
    start().catch(() => { if (active) setMode("failed"); });
    return () => { active = false; delete document.documentElement.dataset.demoRole; };
  }, [role]);
  if (mode === "loading") return <main role="status">{t("loading")}</main>;
  if (mode === "failed") return <main><button onClick={() => location.reload()}>{t("retry")}</button></main>;
  return <>{mode === "demo" && <aside className="km-demo-bar"><b>{t("demoLabel")}</b><a href={`/${locale}/${role === "expert" ? "farmer" : "dashboard"}`}>{t(role === "expert" ? "farmer" : "dashboard")} ↗</a></aside>}{children}</>;
}
