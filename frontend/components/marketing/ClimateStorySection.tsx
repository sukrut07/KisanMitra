"use client";
import { useState } from "react";
import { CalendarDays, CloudRain, Droplets, Sprout, Sun } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { useStoryState } from "../animation/ScrollProvider";

interface WeatherPreview {
  label: string;
  source: string;
  fetched: string;
  status: string;
  days: { date: string; temp: number; rain: number; et0: number }[];
}

export function ClimateStorySection({
  locale,
  rainMode,
  onToggleRain,
}: {
  locale: Locale;
  rainMode: boolean;
  onToggleRain: (rain: boolean) => void;
}) {
  const c = MARKETING_COPY[locale].climate;
  const story = useStoryState();
  const [liveData, setLiveData] = useState<WeatherPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function fetchLivePreview() {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/v1/public/weather-preview?lat=18.52&lon=73.86");
      if (!res.ok) throw new Error("unavailable");
      setLiveData(await res.json());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="climate" className="km-climate-section">
      <div className="km-climate-inner">
        <div className="km-climate-copy">
          <span className="km-eyebrow">
            <CloudRain size={15} /> {c.eyebrow}
          </span>
          <h2>{c.heading}</h2>
          <p>{c.lead}</p>

          <div className="km-climate-toggles">
            <button
              type="button"
              className={!rainMode ? "active" : ""}
              aria-pressed={!rainMode}
              onClick={() => onToggleRain(false)}
            >
              <Sun size={15} /> {c.dryLabel}
            </button>
            <button
              type="button"
              className={rainMode ? "active" : ""}
              aria-pressed={rainMode}
              onClick={() => onToggleRain(true)}
            >
              <CloudRain size={15} /> {c.rainLabel}
            </button>
          </div>
          <small className="km-disclaimer">{c.educationalNote}</small>

          <div className="km-live-preview-box">
            <button type="button" className="km-pill km-pill-ivory" onClick={fetchLivePreview} disabled={loading}>
              {loading ? c.liveLoading : c.liveBtn}
            </button>
            {failed && <p className="km-error-inline">{c.liveError}</p>}
            {liveData && (
              <div className="km-live-weather-result">
                <small>
                  {liveData.label} · {new Date(liveData.fetched).toLocaleString(locale)} ·{" "}
                  <a href={liveData.source} target="_blank" rel="noreferrer">
                    Open-Meteo ↗
                  </a>
                </small>
                <div className="km-live-days">
                  {liveData.days.map((d) => (
                    <div key={d.date}>
                      <small>{d.date}</small>
                      <strong>{d.temp}°C</strong>
                      <span>{d.rain} mm</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="km-climate-visual-col">
          <div
            className="km-climate-stage"
            data-scene-slot
            onPointerEnter={() => { story.current.slotHovered = true; }}
            onPointerLeave={() => { story.current.slotHovered = false; }}
          />
          <div className={`km-climate-regime-bar ${rainMode ? "is-rain" : ""}`}>
            {rainMode ? <CloudRain size={15} /> : <Sun size={15} />}
            <span>{rainMode ? c.rainLabel : c.dryLabel}</span>
          </div>
          <div className="km-climate-matrix">
            {c.cards.map((card, idx) => {
              const IconComp = [CloudRain, Sprout, CalendarDays, Droplets][idx % 4];
              return (
                <article key={card.label} className="km-data-cell">
                  <small><IconComp size={13} /> {card.label}</small>
                  <strong>{card.value}</strong>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
