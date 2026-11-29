"use client";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Locale } from "../../data/marketingContent";
import { Navigation } from "./Navigation";
import { Footer } from "./Footer";
import "../../app/marketing/editorial.css";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MARKETING_COPY } from "../../data/marketingContent";

export function MarketingSubpage({
  initialLocale,
  eyebrow,
  title,
  summary,
  cards,
}: {
  initialLocale: Locale;
  eyebrow: string;
  title: string;
  summary: string;
  cards: { heading: string; body: string; tag?: string }[];
}) {
  const locale = initialLocale;
  const router = useRouter();
  const pathname = usePathname();
  const nav = MARKETING_COPY[locale].nav;
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const setLocale = (next: Locale) => router.push(pathname.replace(/^\/[^/]+/, "/" + next) + location.search + location.hash, { scroll: false });
  const farmerHref = `/${locale}/farmer`;
  const dashboardHref = `/${locale}/dashboard`;

  return (
    <main className="field-site" lang={locale}>
      <Navigation
        locale={locale}
        onLocaleChange={setLocale}
        farmerHref={farmerHref}
        dashboardHref={dashboardHref}
      />

      <section className="km-subpage-hero">
        <span className="km-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p style={{ maxWidth: "62ch", color: "var(--sage)" }}>{summary}</p>
        <div className="km-hero-buttons" style={{ marginTop: "24px" }}>
          <Link className="km-pill km-pill-ivory" href={`/${locale}`}>
            <ArrowLeft size={15} /> {nav.home}
          </Link>
          <Link className="km-pill km-pill-lime" href={farmerHref}>
            {nav.openFarmer} <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>

      <section className="km-subpage-body">
        <div className="km-subpage-grid">
          {cards.map((card) => (
            <article key={card.heading} className="km-subpage-card">
              {card.tag && <span className="km-tag-pill">{card.tag}</span>}
              <h2 style={{ fontSize: "30px", margin: "10px 0" }}>{card.heading}</h2>
              <p style={{ margin: 0, color: "var(--earth)" }}>{card.body}</p>
            </article>
          ))}
        </div>
      </section>

      <Footer
        locale={locale}
        onLocaleChange={setLocale}
        farmerHref={farmerHref}
        dashboardHref={dashboardHref}
      />
    </main>
  );
}
