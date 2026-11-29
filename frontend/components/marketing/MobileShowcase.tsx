"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Smartphone } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";

import { SpeechPlaybackButton } from "../shared/VoiceRecorder";
import { translator } from "../../app/strings";

const previewLanguages: Locale[] = ["mr", "hi", "en"];

export function MobileShowcase({
  locale,
  farmerHref,
}: {
  locale: Locale;
  farmerHref: string;
}) {
  const m = MARKETING_COPY[locale].mobile;
  const [activeScreen, setActiveScreen] = useState(Math.max(0, previewLanguages.indexOf(locale)));
  const current = m.screens[activeScreen] || m.screens[0];

  return (
    <section id="farmers" className="km-mobile-section">
      <div className="km-mobile-grid">
        <div className="km-mobile-copy">
          <span className="km-eyebrow">
            <Smartphone size={14} /> {m.eyebrow}
          </span>
          <h2>{m.heading}</h2>
          <p>{m.lead}</p>

          <div className="km-screen-tabs" role="tablist" aria-label={m.eyebrow}>
            {m.screens.map((scr, idx) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeScreen === idx}
                key={scr.lang}
                className={activeScreen === idx ? "is-active" : ""}
                onClick={() => setActiveScreen(idx)}
              >
                {scr.lang}
              </button>
            ))}
          </div>

          <Link className="km-pill km-pill-lime" href={farmerHref}>
            <span>{m.cta}</span>
            <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="km-phone-stage">
          <div className="km-phone-frame">
            <div className="km-phone-notch" aria-hidden="true" />
            <div className="km-phone-header">
              <img src="/brand/logo.svg" alt="KisanMitra" width="110" />
              <small>{current.lang}</small>
            </div>
            <div className="km-phone-card" lang={previewLanguages[activeScreen]}>
              <strong>{current.title}</strong>
              <p>{current.body}</p>
              <div className="km-phone-action">
                <SpeechPlaybackButton text={current.body} locale={previewLanguages[activeScreen]} t={translator(previewLanguages[activeScreen])} browserOnly />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
