"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { LanguageOptions } from "../shared/LanguageOptions";
import { BrandMark } from "../BrandMark";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";

export function Navigation({
  locale,
  onLocaleChange,
  farmerHref,
  dashboardHref,
}: {
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
  farmerHref: string;
  dashboardHref: string;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const copy = MARKETING_COPY[locale].nav;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const path = usePathname();
  const home = path === "/" || path === `/${locale}` ? "" : `/${locale}`;
  const links = [
    { label: copy.home, href: `/${locale}` },
    { label: copy.technology, href: `${home}#technology` },
    { label: copy.crops, href: `${home}#crops` },
    { label: copy.forFarmers, href: `${home}#farmers` },
    { label: copy.forOrgs, href: `${home}#organizations` },
    { label: copy.about, href: `/${locale}/about` },
  ];

  return (
    <>
      <header className={`km-nav ${scrolled ? "is-solid" : ""}`}>
        <Link className="km-brand" href={dashboardHref} aria-label={copy.dashboard}>
          <BrandMark light />
        </Link>
        <nav aria-label="Main" className="km-nav-links">
          {links.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="km-nav-actions">
          <select
            aria-label="Language"
            value={locale}
            onChange={(e) => onLocaleChange(e.target.value as Locale)}
          >
            <LanguageOptions />
          </select>
          <Link className="km-dash-link" href={dashboardHref}>
            {copy.dashboard}
          </Link>
          <Link className="km-pill km-pill-lime km-nav-cta" href={farmerHref}>
            <span>{copy.openFarmer}</span>
            <ArrowUpRight size={15} />
          </Link>
          <button
            type="button"
            className="km-hamburger"
            aria-label={copy.menu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>
      {menuOpen && (
        <nav className="mobile-menu km-mobile-menu" aria-label="Mobile Navigation">
          {links.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
              {item.label}
            </a>
          ))}
          <Link href={farmerHref} onClick={() => setMenuOpen(false)}>
            {copy.openFarmer} ↗
          </Link>
          <Link href={dashboardHref} onClick={() => setMenuOpen(false)}>
            {copy.dashboard} ↗
          </Link>
        </nav>
      )}
    </>
  );
}
