"use client";
import { ClipboardList } from "lucide-react";
import { type Case, type State, workspaceUrl } from "../../app/types";
import { type Submit, type Translate } from "../../app/panels";
import { formatScreeningLabel } from "../../lib/crop-scanner";
import { SpeechPlaybackButton } from "../shared/VoiceRecorder";

export function ScanHistory({
  t,
  state,
  rows,
  expert,
  locale,
  update,
  onInspect,
}: {
  t: Translate;
  state: State;
  rows: Case[];
  expert: boolean;
  locale: string;
  update: Submit;
  onInspect?: (c: Case) => void;
}) {
  return (
    <section>
      <h2>
        <ClipboardList />
        {t("cases")}
      </h2>
      {!rows.length && <p>{t("nocases")}</p>}
      {rows.map((c) => {
        const cond = formatScreeningLabel(c.screening.label, t);
        const topPct =
          typeof c.screening.confidence === "number" ? `${(c.screening.confidence * 100).toFixed(1)}%` : null;
        return (
          <article key={c.id}>
            <div className="case">
              <a href={workspaceUrl("/cases/" + c.id + "/image")} target="_blank" rel="noreferrer">
                <img width="70" height="70" alt={t("photo")} src={workspaceUrl("/cases/" + c.id + "/image")} />
              </a>
              <div>
                <b>
                  {state.farms.find((f) => f.id === c.farm_id)?.name} · #{c.id}
                  {c.priority && c.priority !== "normal" ? ` · ${c.priority.toUpperCase()}` : ""}
                </b>
                <small>
                  {t(c.screening.status)} {cond || c.screening.label || ""}
                  {topPct ? ` · ${topPct}` : ""}
                  {c.screening.version ? ` (${c.screening.version})` : ""}
                </small>
                {c.screening.top_candidates && c.screening.top_candidates.length > 0 && (
                  <small>
                    {t("candidatesLabel")}:{" "}
                    {c.screening.top_candidates
                      .map((cand) => `${formatScreeningLabel(cand.label, t)} (${Math.round(cand.score * 100)}%)`)
                      .join(" · ")}
                  </small>
                )}
                {c.screening.limitations && <small>{c.screening.limitations}</small>}
                <p>{c.note}</p>
                {state.photos
                  .filter((p) => p.case_id === c.id)
                  .map((p) => (
                    <a
                      key={p.id}
                      target="_blank"
                      rel="noreferrer"
                      href={workspaceUrl("/cases/" + c.id + "/photos/" + p.id)}
                    >
                      {t(p.view + "Photo")} ↗{" "}
                    </a>
                  ))}
                {onInspect && (
                  <div className="buttons">
                    <button type="button" className="secondary" onClick={() => onInspect(c)}>
                      {t("viewAnalytics")}
                    </button>
                  </div>
                )}
              </div>
            </div>
            {c.reply ? (
              <aside>
                <b>{c.reviewer}</b>
                <p>{c.reply}</p>
                <div className="buttons">
                  <SpeechPlaybackButton text={c.reply} locale={locale} t={t} />
                  {!expert && !c.read && (
                    <button className="textbtn" onClick={() => update(() => apiMarkRead(c.id))}>
                      {t("read")}
                    </button>
                  )}
                </div>
              </aside>
            ) : expert ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const reply = new FormData(e.currentTarget).get("reply");
                  void update(() => apiReviewCase(c.id, String(reply)));
                }}
              >
                <label>
                  {t("review")}
                  <textarea name="reply" required minLength={2} />
                </label>
                <div className="buttons">
                  <button>{t("submit")}</button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => update(() => apiFollowUpCase(c.id, t("followUpPrompt")))}
                  >
                    {t("requestFollowUp")}
                  </button>
                </div>
              </form>
            ) : (
              <small>{t("pending")}</small>
            )}
          </article>
        );
      })}
    </section>
  );
}

import { api } from "../../app/types";

function apiMarkRead(id: number) {
  return api("/cases/" + id + "/read", {});
}

function apiReviewCase(id: number, reply: string) {
  return api("/cases/" + id + "/review", { reply });
}

function apiFollowUpCase(id: number) {
  return api("/cases/" + id + "/request-info", {
    message: "Please capture a close-up of the affected stem or leaf underside.",
  });
}
