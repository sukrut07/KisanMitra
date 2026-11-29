"use client";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { Reveal } from "../animation/Reveal";

export function FarmStateSection({
  locale,
  reducedMotion,
}: {
  locale: Locale;
  reducedMotion: boolean;
}) {
  const f = MARKETING_COPY[locale].twin;

  return (
    <section className="km-twin-section">
      <Reveal reduced={reducedMotion} className="km-twin-inner">
        <div className="km-twin-header">
          <span className="km-eyebrow">{f.eyebrow}</span>
          <h2>{f.heading}</h2>
          <span className="km-tag-pill">{f.badge}</span>
        </div>

        <div className="km-twin-grid">
          {f.items.map((item, idx) => (
            <article key={item.label} className="km-twin-card">
              <div className="km-twin-card-top">
                <span>0{idx + 1}</span>
                <small>{item.source}</small>
              </div>
              <h3>{item.label}</h3>
              <p>{item.value}</p>
            </article>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
