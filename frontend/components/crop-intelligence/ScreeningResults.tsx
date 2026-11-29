"use client";
import { useState } from "react";
import { downloadReport } from "../../lib/screening-report";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  HelpCircle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { api, type Case } from "../../app/types";
import type { Submit, Translate } from "../../app/panels";
import { formatScreeningLabel } from "../../lib/crop-scanner";
import { SpeechPlaybackButton } from "../shared/VoiceRecorder";
import { PredictionChart } from "./PredictionChart";
import { StatusBadge } from "../ui/WorkspacePrimitives";

export function ScreeningResults({
  caseItem,
  imageSrc,
  farmName,
  cropName,
  locale,
  t,
  expert = false,
  browserOnly = false,
  update,
  onScanAgain,
  onJumpToHistory,
}: {
  caseItem: Pick<Case, "id" | "screening" | "created" | "reply" | "reviewer" | "read">;
  imageSrc: string;
  farmName: string;
  cropName?: string;
  locale: string;
  t: Translate;
  expert?: boolean;
  browserOnly?: boolean;
  update?: Submit;
  onScanAgain?: () => void;
  onJumpToHistory?: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const scr = caseItem.screening;
  const status = scr.status || "uncertain";
  const topPct = typeof scr.confidence === "number" ? Math.round(scr.confidence * 1000) / 10 : null;
  const condLabel = formatScreeningLabel(scr.label, t);
  const inconclusive = status === "uncertain" || status === "unsupported_crop" || status === "model_unavailable";
  const isHealthy = status === "preliminary" && String(scr.label || "").endsWith("healthy");

  const severityKey = isHealthy
    ? "healthyFlag"
    : status === "preliminary"
      ? "highAttention"
      : "flaggedFlag";
  const severityTone = isHealthy ? "healthy" : status === "preliminary" ? "urgent" : "warning";

  const advisoryKey =
    status === "preliminary"
      ? isHealthy
        ? "advisoryPreliminaryHealthy"
        : "advisoryPreliminaryIssue"
      : status === "unsupported_crop"
        ? "advisoryUnsupported"
        : status === "model_unavailable"
          ? "advisoryUnavailable"
          : "advisoryUncertain";

  return (
    <section className="km-screening-result" aria-live="polite">
      <div className="km-screening-header">
        <div>
          <div className="km-screening-badges">
            <span className={`km-status-badge status-${status}`}>
              {status === "preliminary" ? (
                <CheckCircle2 size={14} />
              ) : status === "model_unavailable" ? (
                <ShieldAlert size={14} />
              ) : inconclusive ? (
                <HelpCircle size={14} />
              ) : (
                <AlertTriangle size={14} />
              )}
              {t(status)}
            </span>
            <StatusBadge tone={severityTone} dot>
              {t(severityKey)}
            </StatusBadge>
          </div>
          <h3>
            {status === "preliminary" && condLabel
              ? condLabel
              : status === "unsupported_crop"
                ? `${cropName ? t(cropName) : ""} — ${t("unsupported_crop")}`
                : status === "model_unavailable"
                  ? t("model_unavailable")
                  : t("inconclusiveResult")}
          </h3>
          <small>
            {farmName} · #{caseItem.id} · {cropName ? t(cropName) : "—"} ·{" "}
            {new Date(caseItem.created * 1000).toLocaleString(locale)}
          </small>
        </div>
        {topPct !== null && scr.reason !== "crop_mismatch" && (
          <div className="km-score-callout">
            <small>{t("topSoftmaxScore")}</small>
            <strong>{topPct.toFixed(1)}%</strong>
          </div>
        )}
      </div>

      <div className="km-screening-grid">
        <div className="km-screening-thumb-wrap">
          <img src={imageSrc} alt={t("photo")} className="km-screening-thumb" />
          <div className="km-screening-meta">
            <small>
              <Clock size={12} /> {scr.version || "ConCaPlant-d76fe187"}
              {typeof scr.inference_ms === "number" ? ` · ${scr.inference_ms} ms` : ""}
            </small>
            <small>
              {caseItem.reply ? `${t("review")}: ${caseItem.reviewer || t("expert")}` : t("pending")}
            </small>
          </div>
        </div>

        <div className="km-screening-analytics">
          <aside className="km-advisory-box">
            <b>{t("advisorySummaryTitle")}</b>
            <p>{t(advisoryKey)}</p>
          </aside>

          {inconclusive && (
            <aside className="km-uncertainty-box">
              <p>
                {scr.reason === "image_quality"
                  ? t("qualityWarningExposure")
                  : scr.reason === "crop_mismatch" && scr.predicted_crop_hint
                    ? `${t("cropMismatchHint")}: ${t(scr.predicted_crop_hint)}. ${t("confirmCrop")}`
                    : scr.limitations || t("expertEscalationNotice")}
              </p>
            </aside>
          )}

          {scr.reason !== "crop_mismatch" && scr.quality_warnings && scr.quality_warnings.length > 0 && (
            <div className="km-warning-list">
              {scr.quality_warnings.map((w) => (
                <small key={w}>
                  <AlertTriangle size={12} /> {w}
                </small>
              ))}
            </div>
          )}

          {scr.top_candidates && scr.top_candidates.length > 0 && (
            <PredictionChart candidates={scr.top_candidates} t={t} />
          )}

          {scr.limitations && (
            <details>
              <summary>{t("modelDetails")}</summary>
              <p className="km-limitations-note">{scr.limitations}</p>
            </details>
          )}

          <div className="km-voice-row">
            <SpeechPlaybackButton
              browserOnly={browserOnly}
              text={[t(status), condLabel, t(advisoryKey)].filter(Boolean).join(". ")}
              locale={locale}
              t={t}
            />
          </div>

          {caseItem.reply && (
            <aside className="km-expert-reply-box">
              <b>
                <ShieldCheck size={15} /> {caseItem.reviewer || t("review")}
              </b>
              <p>{caseItem.reply}</p>
              <div className="buttons">
                <SpeechPlaybackButton browserOnly={browserOnly} text={caseItem.reply} locale={locale} t={t} />
                {!expert && !caseItem.read && update && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => update(() => api("/cases/" + caseItem.id + "/read", {}))}
                  >
                    {t("read")}
                  </button>
                )}
              </div>
            </aside>
          )}

          <div className="buttons km-result-actions">
            <button
              type="button"
              className="secondary"
              disabled={downloading}
              onClick={async () => {
                setDownloading(true);
                setDownloadError(false);
                try {
                  await downloadReport(caseItem, farmName, cropName || "", locale, imageSrc, t);
                } catch {
                  setDownloadError(true);
                } finally {
                  setDownloading(false);
                }
              }}
            >
              <Download size={16} />
              {t(downloading ? "loading" : "downloadReport")}
            </button>
            {onScanAgain && (
              <button type="button" onClick={onScanAgain}>
                <RotateCcw size={15} /> {t("scanAgain")}
              </button>
            )}
            {onJumpToHistory && (
              <button type="button" className="secondary" onClick={onJumpToHistory}>
                {t("cases")}
              </button>
            )}
          </div>
          {downloadError && <p role="alert">{t("reportFailed")}</p>}
        </div>
      </div>
    </section>
  );
}
