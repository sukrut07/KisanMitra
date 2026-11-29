"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LanguageOptions } from "../shared/LanguageOptions";
import { BrandMark } from "../BrandMark";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";

export function Footer({
  locale,
  onLocaleChange,
  farmerHref,
  dashboardHref,
}: {
  locale: Locale;
  onLocaleChange?: (next: Locale) => void;
  farmerHref: string;
  dashboardHref: string;
}) {
  const f = MARKETING_COPY[locale].footer;

  return (
    <footer className="km-footer">
      <div className="km-footer-cta">
        <div className="km-footer-cta-copy">
          <div className="km-footer-brand-row">
            <BrandMark light />
          </div>
          <h2>{f.heading}</h2>
          <p>{f.note}</p>
        </div>
        <div className="km-footer-actions">
          <Link className="km-pill km-pill-lime" href={farmerHref}>
            <span>{f.openFarmer}</span>
            <ArrowUpRight size={15} />
          </Link>
          <Link className="km-pill km-pill-ivory" href={dashboardHref}>
            <span>{f.openDashboard}</span>
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>

      <div className="km-footer-links-row">
        <nav aria-label="Footer">
          {f.links.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        {onLocaleChange && (
          <select
            aria-label="Locale selector"
            value={locale}
            onChange={(e) => onLocaleChange(e.target.value as Locale)}
          >
            <LanguageOptions />
          </select>
        )}
      </div>

      <div className="km-footer-wordmark" aria-hidden="true">
        KISANMITRA
      </div>
    </footer>
  );
}
