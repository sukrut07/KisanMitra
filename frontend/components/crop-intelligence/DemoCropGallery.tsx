"use client";
import { useEffect, useState } from "react";
import { FlaskConical, Play } from "lucide-react";
import { type DemoCropSample, fetchDemoSampleFile, loadDemoCrops } from "../../lib/crop-scanner";
import type { Translate } from "../../app/panels";

export function DemoCropGallery({
  t,
  busy,
  activeCrop,
  onRunDemoScan,
}: {
  t: Translate;
  busy: boolean;
  activeCrop?: string;
  onRunDemoScan: (file: File, sample: DemoCropSample) => Promise<void>;
}) {
  const [samples, setSamples] = useState<DemoCropSample[]>([]);
  const [loadingSample, setLoadingSample] = useState<string>("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    loadDemoCrops()
      .then(setSamples)
      .catch(() => setLoadError(t("demoGalleryLoadError")));
  }, [t]);

  return (
    <div className="km-demo-gallery">
      <div className="km-demo-gallery-head">
        <small>
          <FlaskConical size={13} /> {t("demoCropNotice")}
        </small>
      </div>
      {loadError && <p role="alert">{loadError}</p>}
      <div className="km-demo-crop-grid">
        {samples.map((sample) => {
          const isMatch = activeCrop === sample.crop;
          return (
            <article key={sample.sample_id} className="km-demo-crop-card">
              <img src={sample.asset_path} alt={sample.expected_dataset_label} loading="lazy" />
              <div className="km-demo-crop-body">
                <div className="km-demo-crop-tags">
                  <span>{t(sample.crop)}</span>
                  {isMatch && <small>{t("activePlotMatch")}</small>}
                </div>
                <b>{sample.expected_dataset_label.replace(/___/g, " — ").replace(/_/g, " ")}</b>
                <small>{sample.attribution}</small>
                <button
                  type="button"
                  disabled={busy || loadingSample === sample.sample_id}
                  onClick={async () => {
                    setLoadingSample(sample.sample_id);
                    try {
                      const file = await fetchDemoSampleFile(sample);
                      await onRunDemoScan(file, sample);
                    } finally {
                      setLoadingSample("");
                    }
                  }}
                >
                  <Play size={14} /> {loadingSample === sample.sample_id ? t("loading") : t("tryScan")}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
