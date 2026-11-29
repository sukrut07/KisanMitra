"use client";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export function SectionCard({
  title,
  eyebrow,
  subtitle,
  action,
  tone = "default",
  className = "",
  children,
}: {
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  action?: ReactNode;
  tone?: "default" | "tint" | "forest";
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`km-dash-card km-card-tone-${tone} ${className}`.trim()}>
      {(title || eyebrow || action) && (
        <div className="km-card-heading">
          <div className="km-card-heading-copy">
            {eyebrow && <small className="km-eyebrow">{eyebrow}</small>}
            {title && <h2>{title}</h2>}
            {subtitle && <p className="km-card-subtitle">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "default",
  className = "",
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: "default" | "highlight" | "forest" | "warn";
  className?: string;
}) {
  return (
    <div className={`km-kpi km-kpi-tone-${tone} ${className}`.trim()}>
      <div className="km-kpi-top">
        <small>{label}</small>
        <span className="km-kpi-icon" aria-hidden="true">
          <Icon size={17} />
        </span>
      </div>
      <strong>{value}</strong>
      {sublabel && <span className="km-kpi-sub">{sublabel}</span>}
    </div>
  );
}

export function StatusBadge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "healthy" | "warning" | "urgent" | "forest" | "info" | "connected";
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={`km-status-pill km-pill-tone-${tone} ${className}`.trim()}>
      {dot && <span className="km-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  message,
  action,
}: {
  icon?: LucideIcon;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="km-empty-block">
      <span className="km-empty-icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <p className="km-empty-state">{message}</p>
      {action}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  retryLabel,
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert" className="error km-error-banner">
      <AlertCircle size={17} aria-hidden="true" />
      <span>{message}</span>
      {onRetry && retryLabel && (
        <button type="button" className="secondary km-retry-btn" onClick={onRetry}>
          <RefreshCw size={14} /> {retryLabel}
        </button>
      )}
    </div>
  );
}
