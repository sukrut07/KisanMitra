"use client";
import { workspaceUrl } from "./types";
import { useState } from "react";
import { api, Reading, State } from "./types";
import { Field, Submit, Translate } from "./panels";
import { VoiceRecorder } from "../components/shared/VoiceRecorder";
import { offlineDb } from "../lib/offline-db";

const parameters = ["pH", "EC", "OC", "N", "P", "K", "Zn", "Fe", "B", "Mn", "Cu", "S"];
const kinds = ["general", "irrigation", "inspection", "planting", "harvest"];

function intent(text: string) {
  const rules = [
    /irrigat|पाणी|पानी|सिंचा/i,
    /inspect|spot|डाग|धब्ब|निरीक्षण/i,
    /plant|sow|पेरणी|बुवाई/i,
    /harvest|कापणी|कटाई/i,
  ];
  const i = rules.findIndex((regex) => regex.test(text));
  return kinds[i + 1];
}

type Props = { state: State; id: number; t: Translate; locale: string; update: Submit };
type Draft = { draft_id: number; source: string; values: Reading[]; status: string };

export function Soil({ state, id, t, locale, update }: Props) {
  const [draft, setDraft] = useState<Draft>(),
    [values, setValues] = useState<Reading[]>([{ parameter: "pH", value: "", unit: "" }]),
    [source, setSource] = useState(""),
    [file, setFile] = useState<File>(),
    [busy, wait] = useState(false);

  const records = state.soil_reports.filter((r) => r.farm_id === id);

  function change(i: number, key: keyof Reading, value: string) {
    setValues((old) => old.map((r, j) => (i === j ? { ...r, [key]: value } : r)));
  }

  return (
    <section>
      <h2>{t("soilCard")}</h2>
      {state.user.role === "farmer" && (
        <>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!file) return;
              wait(true);
              await update(async () => {
                const f = new FormData();
                f.set("file", file);
                f.set("locale", locale);
                const res = await api<Draft>("/farms/" + id + "/soil/extract", f);
                setDraft(res);
                setSource(res.source);
                setValues(
                  res.values.length ? res.values : [{ parameter: "pH", value: "", unit: "" }],
                );
              });
              wait(false);
            }}
          >
            <label>
              {t("original")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                required
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
            <button disabled={busy}>{t("extract")}</button>
          </form>

          <form
            className="verify-soil"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const measured = new FormData(form).get("measured");
              wait(true);
              if (
                await update(() =>
                  api("/farms/" + id + "/soil/confirm", {
                    draft_id: draft?.draft_id,
                    measured,
                    source,
                    values,
                  }),
                )
              ) {
                setDraft(undefined);
                setSource("");
                setValues([{ parameter: "pH", unit: "", value: "" }]);
                form.reset();
              }
              wait(false);
            }}
          >
            <h3>{t("verify")}</h3>
            {draft && (
              <aside>{t(draft.status === "review" ? "checkValues" : "manualOCR")}</aside>
            )}
            <div className="gridform">
              <Field
                label={t("reportSource")}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
              <Field label={t("testDate")} type="date" name="measured" />
            </div>
            {values.map((r, i) => (
              <div className="soil-row" key={i}>
                <label>
                  {t("parameter")}
                  <select
                    value={r.parameter}
                    onChange={(e) => change(i, "parameter", e.target.value)}
                  >
                    {parameters.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <Field
                  label={t("value")}
                  type="number"
                  step="any"
                  min={0}
                  max={r.parameter === "pH" ? 14 : undefined}
                  value={r.value}
                  onChange={(e) => change(i, "value", e.target.value)}
                />
                <Field
                  label={t("unit")}
                  required={r.parameter !== "pH"}
                  value={r.unit}
                  onChange={(e) => change(i, "unit", e.target.value)}
                />
                {values.length > 1 && (
                  <button
                    type="button"
                    className="secondary"
                    aria-label={t("remove")}
                    onClick={() => setValues(values.filter((_, j) => j !== i))}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            <div className="buttons">
              <button disabled={busy}>{t("confirm")}</button>
              <button
                type="button"
                disabled={values.length >= parameters.length}
                className="secondary"
                onClick={() =>
                  setValues([
                    ...values,
                    {
                      parameter:
                        parameters.find((x) => !values.some((v) => v.parameter === x)) || "N",
                      unit: "",
                      value: "",
                    },
                  ])
                }
              >
                {t("moreValue")}
              </button>
            </div>
          </form>
        </>
      )}

      <h3>{t("verified")}</h3>
      {records.length === 0 && <p>{t("noRecords")}</p>}
      {records.map((r) => (
        <article key={r.id}>
          <b>
            {r.source} · {r.measured}
          </b>
          <dl>
            {r.values.map((v) => (
              <div key={v.parameter}>
                <dt>{v.parameter}</dt>
                <dd>
                  {v.value} {v.unit}
                </dd>
              </div>
            ))}
          </dl>
          {r.mime && (
            <a href={workspaceUrl("/farms/" + id + "/soil/" + r.id + "/document")}>
              {t("original")} ↗
            </a>
          )}
        </article>
      ))}
    </section>
  );
}

export type Pending = {
  owner: number;
  id: number;
  data: { request_id: string; kind: string; note: string; occurred: string };
};

const key = (p: Pending) => "km-note-" + p.owner + "-" + p.data.request_id;

export async function flushDiary(owner: number) {
  for (const k of Object.keys(localStorage).filter((k) => k.startsWith("km-note-" + owner + "-"))) {
    const p: Pending = JSON.parse(localStorage.getItem(k)!);
    await api("/farms/" + p.id + "/diary", p.data);
    localStorage.removeItem(k);
  }
}

export function Diary({ state, id, t, locale, update }: Props) {
  const [note, setNote] = useState(""),
    [kind, setKind] = useState("general"),
    [msg, message] = useState("");

  function setText(s: string) {
    setNote(s);
    setKind(intent(s));
  }

  return (
    <section>
      <h2>{t("diary")}</h2>
      {state.user.role === "farmer" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const occurred = String(new FormData(e.currentTarget).get("occurred"));
            const request_id =
              globalThis.crypto?.randomUUID?.() ||
              "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) =>
                (c === "x" ? (Math.random() * 16) | 0 : ((Math.random() * 4) | 8)).toString(16),
              );
            const p: Pending = {
              owner: state.user.id,
              id,
              data: { request_id, kind, note, occurred },
            };
            localStorage.setItem(key(p), JSON.stringify(p));
            if (offlineDb) {
              await offlineDb.pendingDiary
                .add({
                  ownerId: state.user.id,
                  farmId: id,
                  request_id,
                  kind,
                  note,
                  occurred,
                  createdAt: Date.now(),
                })
                .catch(() => {});
            }
            setNote("");
            setKind("general");
            message(t("queued"));
            if (navigator.onLine && (await update(() => flushDiary(state.user.id)))) {
              if (offlineDb) {
                await offlineDb.pendingDiary.where("request_id").equals(request_id).delete().catch(() => {});
              }
              message(t("savedNote"));
            }
          }}
        >
          <label>
            {t("note")}
            <textarea
              required
              maxLength={2000}
              value={note}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <VoiceRecorder
            locale={locale}
            t={t}
            onTranscript={(spoken) => setText(note ? note + " " + spoken : spoken)}
          />
          <div className="gridform">
            <Field
              label={t("date")}
              name="occurred"
              type="date"
              defaultValue={new Date().toLocaleDateString("en-CA")}
            />
            <label>
              {t("activityKind")}
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {t(k === "irrigation" ? "irrigation_act" : k)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="buttons">
            <button>{t("confirm")}</button>
          </div>
        </form>
      )}
      <p role="status">{msg}</p>
      {state.diary
        .filter((d) => d.farm_id === id)
        .map((d) => (
          <article key={d.id}>
            <small>
              {d.occurred} · {t(d.kind === "irrigation" ? "irrigation_act" : d.kind)}
            </small>
            <p>{d.note}</p>
          </article>
        ))}
    </section>
  );
}
