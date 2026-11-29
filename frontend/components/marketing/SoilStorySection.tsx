"use client";
import { useState } from "react";
import { translator } from "../../app/strings";
import { useStoryState } from "../animation/ScrollProvider";
import { ChevronRight } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { SceneFallback } from "../three/SceneFallback";

export function SoilStorySection({
  locale,
  activeLayer,
  onSelectLayer,
  showStaticVisual,
}: {
  locale: Locale;
  activeLayer: number;
  onSelectLayer: (index: number) => void;
  showStaticVisual: boolean;
}) {
  const story = useStoryState();
  const t = translator(locale);
  const [, redraw] = useState(0);
  const adjust = (fn: () => void) => { fn(); redraw(v => v + 1); };
  const s = MARKETING_COPY[locale].soil;
  const active = s.layers[activeLayer] || s.layers[0];

  return (
    <section id="technology" className="km-soil-story">
      <div className="km-soil-pin">
        <span className="km-eyebrow">{s.eyebrow}</span>
        <h2>{s.heading}</h2>

        <div className="km-soil-grid">
          <div className="km-layer-list" role="group" aria-label={s.eyebrow}>
            {s.layers.map((layer, idx) => (
              <button
                type="button"
                key={layer.code}
                aria-pressed={activeLayer === idx}
                onClick={() => onSelectLayer(idx)}
              >
                <small>0{idx + 1}</small>
                <span>{layer.title}</span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>

          <div className="km-soil-figure">
            <div
              className="km-soil-stage-slot"
              data-scene-slot
              onPointerEnter={() => { story.current.slotHovered = true; }}
              onPointerDown={(e) => {
                if (showStaticVisual || e.button !== 0) return;
                e.currentTarget.dataset.dragX = String(e.clientX);
                e.currentTarget.dataset.startAngle = String(story.current.angle);
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const startX = Number(e.currentTarget.dataset.dragX);
                if (!Number.isFinite(startX) || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const base = Number(e.currentTarget.dataset.startAngle) || 0;
                const next = Math.max(-180, Math.min(180, Math.round(base + (e.clientX - startX) * 0.6)));
                adjust(() => { story.current.angle = next; });
              }}
              onPointerUp={(e) => {
                delete e.currentTarget.dataset.dragX;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
              }}
              onPointerLeave={() => {
                story.current.slotHovered = false;
              }}
              onPointerCancel={(e) => {
                delete e.currentTarget.dataset.dragX;
                story.current.slotHovered = false;
              }}
            >
              <SceneFallback alt={active.title} />
            </div>
            {!showStaticVisual && <div className="km-atlas-tools" aria-label={s.heading}>
              <label>{t("rotate")}<input aria-label={t("rotate")} type="range" min="-180" max="180" value={story.current.angle} onChange={e => adjust(() => { story.current.angle = Number(e.target.value); })} /></label>
              <label>{t("zoom")}<input aria-label={t("zoom")} type="range" min="0.75" max="1.4" step=".05" value={story.current.zoom} onChange={e => adjust(() => { story.current.zoom = Number(e.target.value); })} /></label>
              {(["explode", "roots", "moisture"] as const).map(key => <button key={key} aria-pressed={!!story.current[key]} onClick={() => adjust(() => { story.current[key] = !story.current[key]; })}>{t(key === "moisture" ? "infiltrate" : key)}</button>)}
              <button aria-pressed={!!story.current.manualRain} onClick={() => adjust(() => { story.current.manualRain = !story.current.manualRain; })}>{t("rainToggle")}</button>
              <button onClick={() => adjust(() => { onSelectLayer(0); Object.assign(story.current, { angle: 0, zoom: 1, roots: true, moisture: false, explode: false, manualRain: false }); })}>{t("reset")}</button>
            </div>}
          </div>

          <div className="km-layer-detail">
            <span className="km-eyebrow">
              {t("figureLabel")} 02 / {active.code}
            </span>
            <div className="km-strata-depth-bar" aria-hidden="true">
              {(["0–15 cm · O/A", "15–45 cm · Roots", "45–85 cm · B-Loam", "85+ cm · Subsoil"] as const).map((band, bIdx) => (
                <span key={band} className={bIdx === Math.min(3, Math.floor(activeLayer / 1.5)) ? "is-active" : ""}>
                  {band}
                </span>
              ))}
            </div>
            <h3>{active.title}</h3>
            <p>{active.desc}</p>
            <small className="km-disclaimer">{s.disclaimer}</small>
          </div>
        </div>
      </div>
    </section>
  );
}
