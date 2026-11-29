"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Globe,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  SunMoon,
  UserRound,
  WifiOff,
} from "lucide-react";
import { BrandMark } from "../BrandMark";
import { LanguageOptions } from "../shared/LanguageOptions";
import { formatAccountTag, type AlertItem, type State } from "../../app/types";
import type { Translate } from "../../app/panels";

export function WorkspaceHeader({
  locale,
  routeSlug,
  t,
  dark,
  onToggleTheme,
  user,
  alerts,
  online = true,
  collapsed,
  onToggleCollapse,
  switchHref,
  switchLabel,
  onOpenSettings,
  onLogout,
  onLogoClick,
}: {
  locale: string;
  routeSlug: "dashboard" | "farmer";
  t: Translate;
  dark: boolean;
  onToggleTheme: () => void;
  user?: State["user"] | null;
  alerts?: AlertItem[];
  online?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  switchHref?: string;
  switchLabel?: string;
  onOpenSettings?: () => void;
  onLogout?: () => void;
  onLogoClick?: () => void;
}) {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const unreadAlerts = (alerts || []).filter((a) => !a.read);

  return (
    <header className="km-workspace-header">
      <div className="km-header-left">
        {onToggleCollapse && (
          <button
            type="button"
            className="iconbtn km-sidebar-toggle"
            aria-label={t("toggleSidebar")}
            aria-expanded={!collapsed}
            onClick={onToggleCollapse}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        )}
        <Link
          className="logo km-brand-home-link"
          href={`/${locale}`}
          aria-label={t("home")}
          onClick={onLogoClick}
        >
          <BrandMark light={dark} />
        </Link>
      </div>

      <div className="headtools km-header-right">
        {!online && (
          <span className="offline-pill">
            <WifiOff size={14} /> {t("offlineMode")}
          </span>
        )}

        <Link className="km-nav-home-pill" href={`/${locale}`}>
          <Home size={15} />
          <span>{t("home")}</span>
        </Link>

        {switchHref && switchLabel && (
          <Link className="km-nav-switch-pill" href={switchHref}>
            <span>{switchLabel} ↗</span>
          </Link>
        )}

        {user && alerts && (
          <details
            className="km-header-menu"
            open={alertsOpen}
            onToggle={(e) => setAlertsOpen(e.currentTarget.open)}
          >
            <summary aria-label={t("fieldAlerts")}>
              <Bell size={18} />
              {unreadAlerts.length > 0 && <span className="km-notification-dot" />}
            </summary>
            {alertsOpen && (
              <div>
                <b>
                  {t("fieldAlerts")} ({unreadAlerts.length})
                </b>
                {unreadAlerts.length > 0 ? (
                  unreadAlerts.slice(0, 4).map((a) => (
                    <p key={a.id}>
                      <b>{a.title}</b>
                      <small>{a.message}</small>
                    </p>
                  ))
                ) : (
                  <p>{t("noUnreadAlerts")}</p>
                )}
              </div>
            )}
          </details>
        )}

        {user && (
          <details
            className="km-header-menu"
            open={menuOpen}
            onToggle={(e) => setMenuOpen(e.currentTarget.open)}
          >
            <summary aria-label={t("workspaceMenu")}>
              <UserRound size={18} />
            </summary>
            {menuOpen && (
              <div>
                <b>{formatAccountTag(user.name, t("demoLabel"))}</b>
                <small>
                  {t(user.role === "expert" ? "dashboard" : "farmer")} · {formatAccountTag(user.org, t("demoLabel"))}
                </small>
                {switchHref && switchLabel && (
                  <Link href={switchHref}>{switchLabel} ↗</Link>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    className="textbtn km-menu-action"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenSettings();
                    }}
                  >
                    {t("preferences")}
                  </button>
                )}
                {onLogout && (
                  <button
                    type="button"
                    className="textbtn km-menu-action"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={14} /> {t("logout")}
                  </button>
                )}
              </div>
            )}
          </details>
        )}

        <label className="km-lang-pill">
          <Globe size={15} aria-hidden="true" />
          <select
            aria-label={t("nativeLanguage")}
            value={locale}
            onChange={(e) => {
              const next = e.target.value;
              try {
                localStorage.setItem("km-locale", next);
              } catch {
                // Ignore storage failures in restricted contexts.
              }
              location.assign(`/${next}/${routeSlug}`);
            }}
          >
            <LanguageOptions />
          </select>
        </label>

        <button
          type="button"
          className="iconbtn km-theme-btn"
          aria-label={t("theme")}
          onClick={onToggleTheme}
        >
          <SunMoon size={18} />
        </button>
      </div>
    </header>
  );
}
