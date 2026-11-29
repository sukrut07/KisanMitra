"use client";
import { useState } from "react";
import { Eye, MessageSquareText } from "lucide-react";
import { cropCalendarLabels, CROP_EXPLORER_ITEMS, Locale, MARKETING_COPY } from "../../data/marketingContent";
import { translator } from "../../app/strings";

export function CropExplorer({ locale }: { locale: Locale }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const copy = MARKETING_COPY[locale].explorer;
  const t = translator(locale);
  const active = CROP_EXPLORER_ITEMS[selectedIndex];
  const calendar = cropCalendarLabels(active, locale);
  const total = CROP_EXPLORER_ITEMS.length;

  return (
    <section id="crops" className="km-crop-explorer">
      <div className="km-crop-layout">
        <div className="km-crop-controls">
          <span className="km-eyebrow">{copy.eyebrow}</span>
          <h2>{copy.heading}</h2>

          <div className="km-crop-selector-list" role="group" aria-label={copy.heading}>
            {CROP_EXPLORER_ITEMS.map((item, idx) => {
              const selected = idx === selectedIndex;
              return (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={selected}
                  className={selected ? "is-selected" : ""}
                  onClick={() => setSelectedIndex(idx)}
                >
                  <span>{selected ? "⟶ " : ""}{item.names[locale]}</span>
                  <small className={item.visionSupported ? "badge-vision" : "badge-advisory"}>
                    {item.visionSupported ? copy.visionTag : copy.advisoryTag}
                  </small>
                </button>
              );
            })}
          </div>
        </div>

        <div className="km-radial-stage">
          <div className="km-radial-orbit" aria-hidden="true">
            {CROP_EXPLORER_ITEMS.map((item, idx) => {
              const angle = ((idx - selectedIndex) / total) * Math.PI * 2 - Math.PI / 2;
              const radius = 175;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  className={`km-orbit-node ${isSelected ? "is-active" : ""}`}
                  style={{ transform: `translate(${x}px, ${y}px)` }}
                >
                  <img src={item.image} alt="" loading="lazy" />
                </div>
              );
            })}
          </div>

          <figure className="km-crop-specimen-card">
            <img src={active.image} alt={active.names[locale]} />
            <figcaption>
              {t("figureLabel")} 03 — <em>{active.scientific}</em> · {active.family}
            </figcaption>
            <div className="km-crop-detail-body">
              <div className="km-crop-title-row">
                <h3>{active.names[locale]}</h3>
                <span className={active.visionSupported ? "badge-vision" : "badge-advisory"}>
                  {active.visionSupported ? <Eye size={13} /> : <MessageSquareText size={13} />}
                  {active.visionSupported ? copy.visionTag : copy.advisoryTag}
                </span>
              </div>
              <p>{active.summary[locale]}</p>
              <dl className="km-crop-meta-grid">
                <div>
                  <dt>{copy.seasonsLabel}</dt>
                  <dd>{calendar.seasons}</dd>
                </div>
                <div>
                  <dt>{copy.durationLabel}</dt>
                  <dd>{calendar.duration}</dd>
                </div>
                <div>
                  <dt>{copy.stagesLabel}</dt>
                  <dd>{active.stages[locale]}</dd>
                </div>
              </dl>
              <div className="km-module-tags">
                {active.modules[locale].map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </div>
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
