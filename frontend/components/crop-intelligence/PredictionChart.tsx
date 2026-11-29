"use client";
import type { ScreeningCandidate } from "../../app/types";
import type { Translate } from "../../app/panels";
import { formatScreeningLabel } from "../../lib/crop-scanner";

export function PredictionChart({
  candidates,
  t,
}: {
  candidates: ScreeningCandidate[];
  t: Translate;
}) {
  if (!candidates.length) return null;

  return (
    <div className="km-pred-chart" aria-label={t("softmaxChartTitle")}>
      <div className="km-pred-chart-head">
        <small>{t("softmaxChartTitle")}</small>
        <small>{t("softmaxDisclaimer")}</small>
      </div>
      <div className="km-pred-bars">
        {candidates.map((cand, idx) => {
          const pct = Math.max(0, Math.min(100, Math.round(cand.score * 1000) / 10));
          return (
            <div key={cand.label} className="km-pred-row">
              <div className="km-pred-row-top">
                <span>{formatScreeningLabel(cand.label, t)}</span>
                <strong>{pct.toFixed(1)}%</strong>
              </div>
              <div className="km-pred-track" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                <div className={`km-pred-fill ${idx === 0 ? "is-top" : ""}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
