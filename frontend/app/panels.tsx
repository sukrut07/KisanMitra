"use client";
import { workspaceUrl } from "./types";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ClipboardList,
  CloudRain,
  Droplets,
  FlaskConical,
  Sprout,
  UploadCloud,
} from "lucide-react";
import { api, Case, Farm, State, Weather } from "./types";
import { SpeechPlaybackButton, VoiceRecorder } from "../components/shared/VoiceRecorder";
import { CameraScanner } from "../components/crop-intelligence/CameraScanner";
import { ImageUpload } from "../components/crop-intelligence/ImageUpload";
import { DemoCropGallery } from "../components/crop-intelligence/DemoCropGallery";
import { ScreeningResults } from "../components/crop-intelligence/ScreeningResults";
import { ScanHistory } from "../components/crop-intelligence/ScanHistory";
import { normalizeCapturedImage, UnsupportedImageFormatError } from "../lib/image-processing";
import type { DemoCropSample } from "../lib/crop-scanner";

export type Translate = (key: string) => string;
export type Submit = (op: () => Promise<unknown>) => Promise<boolean>;

export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}

const ALL_CROPS = ["tomato", "potato", "pepper", "onion", "soybean", "wheat", "rice", "maize"];

export function FarmForm({
  t,
  update,
  close,
  farm,
}: {
  t: Translate;
  update: Submit;
  close: () => void;
  farm?: Farm;
}) {
  return (
    <section>
      <h2>
        <Sprout />
        {t(farm ? "cycle" : "add")}
      </h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (
            await update(() =>
              api(farm ? "/farms/" + farm.id + "/cycles" : "/farms", data),
            )
          )
            close();
        }}
      >
        <div className="gridform">
          {!farm && (
            <>
              <Field label={t("farm")} name="name" minLength={2} />
              <Field label={t("district")} name="district" minLength={2} />
              <Field
                label={t("area")}
                name="area"
                type="number"
                min=".0001"
                step="any"
              />
              <Field label={t("soil")} name="soil" />
              <Field label={t("irrigation")} name="irrigation" />
              <Field
                label={t("lat")}
                name="lat"
                type="number"
                step="any"
                min="-90"
                max="90"
              />
              <Field
                label={t("lon")}
                name="lon"
                type="number"
                step="any"
                min="-180"
                max="180"
              />
            </>
          )}
          <label>
            {t("crop")}
            <select name="crop">
              {ALL_CROPS.map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </select>
          </label>
          <Field label={t("variety")} name="variety" required={false} />
          <Field label={t("sown")} name="sown" type="date" />
        </div>
        <div className="buttons">
          <button>{t("save")}</button>
          <button type="button" className="secondary" onClick={close}>
            {t("cancel")}
          </button>
        </div>
      </form>
    </section>
  );
}

export function Climate({ t, farm }: { t: Translate; farm: Farm }) {
  const [data, set] = useState<Weather>(),
    [failed, error] = useState(false),
    [attempt, retry] = useState(0),
    [saved, save] = useState(false);

  useEffect(() => {
    let active = true;
    set(undefined);
    error(false);
    save(false);
    api<Weather>("/farms/" + farm.id + "/weather")
      .then((r) => active && set(r))
      .catch(() => active && error(true));
    return () => {
      active = false;
    };
  }, [farm.id, attempt]);

  return (
    <section>
      <h2>
        <CloudRain />
        {t("climate")}
      </h2>
      {!data ? (
        <p>
          {t(failed ? "weatherError" : "loading")}{" "}
          {failed && (
            <button className="textbtn" onClick={() => retry(attempt + 1)}>
              {t("retry")}
            </button>
          )}
        </p>
      ) : (
        <>
          <small>
            {t(data.status)} · {new Date(data.fetched).toLocaleString()}
          </small>
          <div className="forecast">
            {data.days.map((day) => (
              <div key={day.date}>
                <small>{day.date.slice(5)}</small>
                <strong>{day.temp}°</strong>
                <small>{day.rain} mm</small>
              </div>
            ))}
          </div>
          <p>
            {t("high")} · {t("rain")}
          </p>
          {data.advice && <aside>{t(data.advice)}</aside>}
          <footer>
            <a href={data.source} target="_blank" rel="noreferrer">
              Open-Meteo ↗
            </a>
            {data.advice && (
              <button
                className="textbtn"
                onClick={() => {
                  localStorage.setItem(
                    "km-advice",
                    JSON.stringify([
                      farm.name,
                      t(data.advice!),
                      data.fetched,
                      data.source,
                    ]),
                  );
                  save(true);
                }}
              >
                {t(saved ? "saved" : "offline")}
              </button>
            )}
          </footer>
        </>
      )}
    </section>
  );
}

export function Planner({
  t,
  area,
  update,
}: {
  t: Translate;
  area: number;
  update: Submit;
}) {
  const [vol, set] = useState<number[]>();
  return (
    <section>
      <h2>
        <Droplets />
        {t("water")}
      </h2>
      <p>ETc = ET₀ × Kc</p>
      <form
        onChange={() => set(undefined)}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void update(async () => {
            const results = await Promise.all(
              ["rainA", "rainB"].map((r) =>
                api<{ litres: number }>("/scenarios", {
                  area: +String(f.get("area")),
                  kc: +String(f.get("kc")),
                  et0: +String(f.get("et0")),
                  efficiency: +String(f.get("eff")),
                  rain: +String(f.get(r)),
                }),
              ),
            );
            set(results.map((x) => x.litres));
          });
        }}
      >
        <div className="gridform">
          {Object.entries({
            area,
            et0: 4,
            kc: 1,
            eff: 0.8,
            rainA: 2,
            rainB: 0,
          }).map(([k, v]) => (
            <Field
              key={k}
              label={t(k)}
              type="number"
              name={k}
              defaultValue={v}
              step="any"
              min={["eff", "area"].includes(k) ? 0.00001 : 0}
              max={k === "eff" ? 1 : undefined}
            />
          ))}
        </div>
        <button>{t("compare")}</button>
      </form>
      {vol && (
        <aside>
          <b>{t("estimated")}</b>
          <p>
            A · {vol[0].toLocaleString()} L &nbsp; / &nbsp; B ·{" "}
            {vol[1].toLocaleString()} L
          </p>
        </aside>
      )}
      <footer>
        <a href="https://www.fao.org/4/X0490E/x0490e00.htm" target="_blank" rel="noreferrer">
          FAO-56 ↗
        </a>
      </footer>
    </section>
  );
}

export function Tasks({
  t,
  state,
  id,
  expert,
  update,
  limit,
}: {
  t: Translate;
  state: State;
  id: number;
  expert: boolean;
  update: Submit;
  limit?: number;
}) {
  const rows = state.actions.filter((a) => a.farm_id === id);
  const visible = limit ? rows.slice(0, limit) : rows;
  return (
    <section>
      <h2>
        <ClipboardList />
        {t("tasks")}
      </h2>
      {visible.map((a) => (
          <article key={a.id}>
            <b>{t(a.kind)}</b>
            <small>
              {a.due}
              {a.stage ? ` · ${a.stage}` : ""}
            </small>
            {a.details && <p>{a.details}</p>}
            {a.done
              ? t("done")
              : !expert && (
                  <button
                    className="secondary"
                    onClick={() =>
                      update(() => api("/actions/" + a.id + "/complete", {}))
                    }
                  >
                    {t("complete")}
                  </button>
                )}
          </article>
        ))}
    </section>
  );
}

export function Observations({
  t,
  state,
  id,
  expert,
  update,
  locale,
  onSelectFarm,
}: {
  t: Translate;
  state: State;
  id?: number;
  expert: boolean;
  update: Submit;
  locale: string;
  onSelectFarm?: (farmId: number) => void;
}) {
  const rows = state.cases.filter((x) => !id || x.farm_id === id);
  const [scanMode, setScanMode] = useState<"upload" | "camera" | "demo">("upload");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File>();
  const [formatError, setFormatError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(null);
  const [optimisticCase, setOptimisticCase] = useState<Case | null>(null);
  const [preview, setPreview] = useState("");
  const resultWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeCaseId) {
      resultWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeCaseId]);

  useEffect(() => {
    if (!photo) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function handleFileSelection(raw?: File) {
    setFormatError("");
    if (!raw) {
      setPhoto(undefined);
      return;
    }
    try {
      const normalized = await normalizeCapturedImage(raw);
      setPhoto(normalized);
    } catch (err) {
      setPhoto(undefined);
      if (err instanceof UnsupportedImageFormatError) {
        setFormatError(
          err.message.includes("HEIC") ? t("heicUnsupportedHint") : t("unsupportedImageHint"),
        );
      } else {
        setFormatError(t("photoError"));
      }
    }
  }

  async function submitObservation(
    targetFarmId: number,
    file: File,
    customNote: string,
    extraForm?: FormData,
  ) {
    if (submitting) return false;
    setSubmitting(true);
    try {
      const data = new FormData();
      if (extraForm) {
        for (const [name, f] of extraForm) {
          if (f instanceof File && f.size && name.endsWith("_photo")) data.set(name, f);
        }
      }
      data.set("photo", file);
      data.set("note", customNote);
      let created: { id: number; screening: Case["screening"] } | null = null;
      const ok = await update(async () => {
        created = await api<{ id: number; screening: Case["screening"] }>(
          "/farms/" + targetFarmId + "/observations",
          data,
        );
      });
      if (ok && created) {
        const res = created as { id: number; screening: Case["screening"] };
        const cycle = state.cycles.find((c) => c.farm_id === targetFarmId);
        setActiveCaseId(res.id);
        setOptimisticCase({
          id: res.id,
          farm_id: targetFarmId,
          cycle_id: cycle?.id || 0,
          note: customNote,
          created: Math.floor(Date.now() / 1000),
          reply: null,
          reviewer: null,
          read: false,
          screening: res.screening,
        });
        return true;
      }
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function runDemoCropScan(file: File, sample: DemoCropSample) {
    if (!id) return;
    const matchingCycle = state.cycles.find((c) => c.crop === sample.crop);
    const targetFarmId = matchingCycle ? matchingCycle.farm_id : id;
    if (matchingCycle && matchingCycle.farm_id !== id && onSelectFarm) {
      onSelectFarm(matchingCycle.farm_id);
    }
    const demoNote = `[Demo Sample: ${sample.expected_dataset_label}]`;
    await submitObservation(targetFarmId, file, demoNote);
  }

  const inspectedCase =
    rows.find((c) => c.id === activeCaseId) ||
    (optimisticCase && optimisticCase.id === activeCaseId ? optimisticCase : null);
  const historyRows = inspectedCase ? rows.filter((c) => c.id !== inspectedCase.id) : rows;
  const activeFarm = state.farms.find((f) => f.id === id);
  const activeCycle = state.cycles.find((c) => c.farm_id === id);

  return (
    <>
      {!expert && id && (
        <section className="km-scanner-panel">
          <div className="km-scanner-head">
            <h2>
              <Camera />
              {t("observe")}
            </h2>
            {activeFarm && activeCycle && (
              <small>
                {activeFarm.name} · {t(activeCycle.crop)}
              </small>
            )}
          </div>

          <div className="km-scanner-tabs" role="tablist" aria-label={t("observe")}>
            <button
              type="button"
              role="tab"
              aria-selected={scanMode === "upload"}
              className={scanMode === "upload" ? "" : "secondary"}
              onClick={() => setScanMode("upload")}
            >
              <UploadCloud size={15} /> {t("uploadMode")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scanMode === "camera"}
              className={scanMode === "camera" ? "" : "secondary"}
              onClick={() => setScanMode("camera")}
            >
              <Camera size={15} /> {t("liveCameraMode")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scanMode === "demo"}
              className={scanMode === "demo" ? "" : "secondary"}
              onClick={() => setScanMode("demo")}
            >
              <FlaskConical size={15} /> {t("demoCropMode")}
            </button>
          </div>

          {scanMode === "demo" ? (
            <DemoCropGallery
              t={t}
              busy={submitting}
              activeCrop={activeCycle?.crop}
              onRunDemoScan={runDemoCropScan}
            />
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!photo || submitting) return;
                const form = e.currentTarget;
                const ok = await submitObservation(id, photo, note, new FormData(form));
                if (ok) {
                  form.reset();
                  setNote("");
                  setPhoto(undefined);
                }
              }}
            >
              {scanMode === "camera" ? (
                <CameraScanner
                  t={t}
                  selectedFile={photo}
                  previewUrl={preview}
                  onCapture={(file) => void handleFileSelection(file)}
                  onFallbackFile={(file) => void handleFileSelection(file)}
                  onClear={() => setPhoto(undefined)}
                />
              ) : (
                <ImageUpload
                  t={t}
                  selectedFile={photo}
                  previewUrl={preview}
                  formatError={formatError}
                  onSelectFile={(file) => void handleFileSelection(file)}
                  onClear={() => {
                    setPhoto(undefined);
                    setFormatError("");
                  }}
                />
              )}
              <label>
                {t("note")}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
              <VoiceRecorder
                locale={locale}
                t={t}
                onTranscript={(text) => setNote((n) => (n ? n + " " + text : text))}
              />
              <div className="buttons">
                <button disabled={!photo || submitting}>
                  {submitting ? t("loading") : t("send")}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {inspectedCase && (
        <div ref={resultWrapRef}>
          <ScreeningResults
            caseItem={inspectedCase}
            imageSrc={workspaceUrl("/cases/" + inspectedCase.id + "/image")}
            farmName={state.farms.find((f) => f.id === inspectedCase.farm_id)?.name || activeFarm?.name || ""}
            cropName={state.cycles.find((c) => c.id === inspectedCase.cycle_id)?.crop || activeCycle?.crop}
            locale={locale}
            t={t}
            expert={expert}
            update={update}
            onScanAgain={() => setActiveCaseId(null)}
          />
        </div>
      )}

      {(historyRows.length > 0 || !inspectedCase) && (
        <ScanHistory
          t={t}
          state={state}
          rows={historyRows}
          expert={expert}
          locale={locale}
          update={update}
          onInspect={(c) => setActiveCaseId(c.id)}
        />
      )}
    </>
  );
}

export function Ask({
  t,
  farm,
  locale,
  update,
}: {
  t: Translate;
  farm: Farm;
  locale: string;
  update: Submit;
}) {
  const [q, set] = useState(""),
    [result, answer] = useState<{
      answer: string;
      source: string;
      uncertainty?: string;
      evidence?: { kind: string; detail: string; url?: string }[];
    }>();

  return (
    <section>
      <h2>{t("ask")}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void update(async () => {
            answer(
              await api("/farms/" + farm.id + "/ask", { question: q, locale }),
            );
          });
        }}
      >
        <Field
          label={t("question")}
          value={q}
          minLength={2}
          maxLength={500}
          onChange={(e) => set(e.target.value)}
        />
        <VoiceRecorder locale={locale} t={t} onTranscript={set} />
        <div className="buttons">
          <button>{t("askGo")}</button>
        </div>
      </form>
      {result && (
        <aside>
          <b>{farm.name}</b>
          <p>{result.answer || t("refer")}</p>
          {result.source.startsWith("https://") ? (
            <a href={result.source} target="_blank" rel="noreferrer">
              {new URL(result.source).hostname} ↗
            </a>
          ) : (
            <small>{result.source === "farm" ? t("profile") : result.source}</small>
          )}
          {result.uncertainty && <small>{t("uncertaintyLabel")}: {result.uncertainty}</small>}
          <SpeechPlaybackButton text={result.answer || t("refer")} locale={locale} t={t} />
        </aside>
      )}
    </section>
  );
}

export function Traces({ t }: { t: Translate }) {
  const [rows, set] =
      useState<{ id: number; intent: string; trace: string[]; created: number }[]>(),
    [error, err] = useState("");
  useEffect(() => {
    let active = true;
    const load = () =>
      api<NonNullable<typeof rows>>("/agent-runs")
        .then((r) => {
          if (active) {
            set(r);
            err("");
          }
        })
        .catch((e) => active && err(e.message));
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <section>
      <h2>{t("traces")}</h2>
      {error ||
        (!rows
          ? t("loading")
          : !rows.length
            ? t("noRuns")
            : rows.map((r) => (
                <article key={r.id}>
                  <b>{r.intent}</b>
                  <small>
                    {new Date(r.created * 1000).toLocaleString()} ·{" "}
                    {r.trace.join(" → ")}
                  </small>
                </article>
              )))}
    </section>
  );
}
