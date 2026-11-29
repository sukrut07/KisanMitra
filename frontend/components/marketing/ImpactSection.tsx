"use client";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { translator } from "../../app/strings";

export function ImpactSection({ locale }: { locale: Locale }) {
  const imp = MARKETING_COPY[locale].impact;
  const t = translator(locale);

  return (
    <section className="km-impact-section">
      <div className="km-impact-inner">
        <div className="km-impact-head">
          <span className="km-eyebrow">{imp.eyebrow}</span>
          <h2>{imp.heading}</h2>
          <p className="km-disclaimer">{imp.disclaimer}</p>
        </div>

        <div className="km-impact-grid">
          {imp.metrics.map((m, idx) => (
            <article key={m.name} className="km-impact-card">
              <small>{t("metricLabel")} 0{idx + 1}</small>
              <h3>{m.name}</h3>
              <p>{m.basis}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
