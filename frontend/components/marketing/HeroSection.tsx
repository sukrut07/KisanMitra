"use client";
import { useRef } from "react";
import { useSceneVisibility } from "../../hooks/useSceneVisibility";
import { brands } from "../../lib/locales";
import Link from "next/link";
import { ArrowDown, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { SceneFallback } from "../three/SceneFallback";
import { useStoryState } from "../animation/ScrollProvider";

export function HeroSection({
  locale,
  farmerHref,
  dashboardHref,
  renderFallbackInside,
}: {
  locale: Locale;
  farmerHref: string;
  dashboardHref: string;
  renderFallbackInside: boolean;
}) {
  const h = MARKETING_COPY[locale].hero;

  const hero = useRef<HTMLElement>(null);
  const visible = useSceneVisibility(hero);
  const story = useStoryState();
  return (
    <section ref={hero} data-motion={visible && !renderFallbackInside ? "on" : "off"} className="km-hero" id="home">
      <div className="km-hero-bg" aria-hidden="true" />
      <div className="km-hero-grain" aria-hidden="true" />

      <div className="km-hero-top">
        <div className="km-meta-row">
          <span>
            <i className="km-dot" aria-hidden="true" />
            {h.location}
          </span>
          <span>{h.coords}</span>
        </div>
      </div>

      <div className="km-hero-stage-stack">
        <h1 className="km-display-wordmark km-hero-bg-wordmark">{brands[locale]}</h1>
        <div
          className="km-hero-fallback-stage"
          data-scene-slot
          onPointerEnter={() => { story.current.slotHovered = true; }}
          onPointerLeave={() => { story.current.slotHovered = false; }}
        >
          <SceneFallback alt={h.specimenSub} />
        </div>
      </div>


      <div className="km-specimen-tag" aria-hidden="true">
        <span>{h.specimenFig}</span>
        <strong>{h.specimenTitle}</strong>
        <small>{h.specimenSub}</small>
      </div>

      <div className="km-hero-bottom">
        <div className="km-hero-headline">
          <h2>
            {h.headlinePrefix}
            <em>{h.headlineEm}</em>
          </h2>
        </div>
        <div className="km-hero-cta-block">
          <p>{h.subcopy}</p>
          <div className="km-hero-buttons">
            <a className="km-pill km-pill-lime" href="#technology">
              <span>{h.exploreCta}</span>
              <ArrowDownRight size={15} />
            </a>
            <Link className="km-pill km-pill-ivory" href={farmerHref}>
              <span>{h.farmerCta}</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>
          <Link className="km-secondary-link" href={dashboardHref}>
            {h.dashboardLink} ↗
          </Link>
        </div>
      </div>

      <div className="km-hero-foot">
        <span>
          <i className="km-dot" aria-hidden="true" /> KISANMITRA &nbsp;/&nbsp; FIELD ATLAS
        </span>
        <a href="#technology">
          {h.scrollLabel} <ArrowDown size={13} />
        </a>
      </div>
    </section>
  );
}
