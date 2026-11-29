"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ScanLine } from "lucide-react";
import { Locale, MARKETING_COPY } from "../../data/marketingContent";
import { translator } from "../../app/strings";

interface ModelSummary {
  vision_model: {
    version: string;
    configured: boolean;
    supported_crops: string[];
    class_count: number;
  };
}

export function CropIntelligenceSection({
  locale,
  farmerHref,
}: {
  locale: Locale;
  farmerHref: string;
}) {
  const v = MARKETING_COPY[locale].vision;
  const t = translator(locale);
  const [summary, setSummary] = useState<ModelSummary | null>(null);

  useEffect(() => {
    fetch("/api/v1/public/models-summary")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setSummary(data))
      .catch(() => {});
  }, []);

  return (
    <section className="km-vision-section">
      <div className="km-vision-grid">
        <div className="km-vision-visual">
          <div className="km-scan-frame">
            <img src="/tomato.jpg" alt={v.heading} loading="lazy" />
            <div className="km-scan-beam" aria-hidden="true" />
            <div className="km-scan-hud">
              <span>
                <ScanLine size={14} /> {summary?.vision_model?.version || "ConCaPlant ONNX"}
              </span>
              <small>
                {summary?.vision_model?.configured
                  ? `${summary.vision_model.class_count} ${t("classesLabel")} · ${summary.vision_model.supported_crops.map((c) => t(c)).join(", ")}`
                  : v.previewBadge}
              </small>
            </div>
          </div>
        </div>

        <div className="km-vision-copy">
          <span className="km-eyebrow">{v.eyebrow}</span>
          <h2>{v.heading}</h2>
          <p>{v.lead}</p>
          <span className="km-tag-pill">{v.previewBadge}</span>

          <div className="km-step-list">
            {v.steps.map((step) => (
              <article key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </article>
            ))}
          </div>

          <Link className="km-pill km-pill-forest" href={farmerHref}>
            <span>{v.cta}</span>
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
