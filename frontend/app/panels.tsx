"use client";
import { workspaceUrl } from "./types";
import { useEffect, useState } from "react";
import {
  Camera,
  ClipboardList,
  CloudRain,
  Droplets,
  Sprout,
} from "lucide-react";
import { api, Farm, State, Weather } from "./types";
import { SpeechPlaybackButton, VoiceRecorder } from "../components/shared/VoiceRecorder";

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
}: {
  t: Translate;
  state: State;
  id?: number;
  expert: boolean;
  update: Submit;
  locale: string;
}) {
  const rows = state.cases.filter((x) => !id || x.farm_id === id);
  const [note, setNote] = useState(""),
    [photo, setPhoto] = useState<File>(),
    [message, setMessage] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!photo) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  return (
    <>
      {!expert && id && (
        <section>
          <h2>
            <Camera />
            {t("observe")}
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!photo) return;
              const form = e.currentTarget;
              const data = new FormData();
              for (const [name, f] of new FormData(form))
                if (f instanceof File && f.size && name.endsWith("_photo"))
                  data.set(name, f);
              data.set("photo", photo);
              data.set("note", note);
              if (await update(() => api("/farms/" + id + "/observations", data))) {
                form.reset();
                setNote("");
                setPhoto(undefined);
              }
            }}
          >
            <label>
              {t("photo")}
              <input
                required={!photo}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setPhoto(e.target.files?.[0])}
              />
            </label>
            {preview && <img src={preview} width="128" alt={t("photo")} />}
            <label>
              {t("camera")}
              <input
                type="file"
                capture="environment"
                accept="image/*"
                onChange={(e) => setPhoto(e.target.files?.[0])}
              />
            </label>
            <details>
              <summary>{t("otherPhotos")}</summary>
              {["plant", "detail", "field"].map((v) => (
                <label key={v}>
                  {t(v + "Photo")}
                  <input
                    type="file"
                    name={v + "_photo"}
                    accept="image/png,image/jpeg,image/webp"
                  />
                </label>
              ))}
            </details>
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
              <button>{t("send")}</button>
            </div>
          </form>
        </section>
      )}
      <section>
        <h2>
          <ClipboardList />
          {t("cases")}
        </h2>
        {!rows.length && <p>{t("nocases")}</p>}
        {rows.map((c) => (
          <article key={c.id}>
            <div className="case">
              <a
                href={workspaceUrl("/cases/" + c.id + "/image")}
                target="_blank"
                rel="noreferrer"
              >
                <img
                  width="70"
                  height="70"
                  alt={t("photo")}
                  src={workspaceUrl("/cases/" + c.id + "/image")}
                />
              </a>
              <div>
                <b>
                  {state.farms.find((f) => f.id === c.farm_id)?.name} · #{c.id}
                  {c.priority && c.priority !== "normal" ? ` · ${c.priority.toUpperCase()}` : ""}
                </b>
                <small>
                  {t(c.screening.status)} {c.screening.label}
                  {c.screening.version ? ` (${c.screening.version})` : ""}
                </small>
                {c.screening.top_candidates && c.screening.top_candidates.length > 0 && (
                  <small>
                    Candidates:{" "}
                    {c.screening.top_candidates.map((cand) => cand.label).join(" · ")}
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
              </div>
            </div>
            {c.reply ? (
              <aside>
                <b>{c.reviewer}</b>
                <p>{c.reply}</p>
                <div className="buttons">
                  <SpeechPlaybackButton text={c.reply} locale={locale} t={t} />
                  {!expert && !c.read && (
                    <button
                      className="textbtn"
                      onClick={() => update(() => api("/cases/" + c.id + "/read", {}))}
                    >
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
                  void update(() => api("/cases/" + c.id + "/review", { reply }));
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
                    onClick={() =>
                      update(() =>
                        api("/cases/" + c.id + "/request-info", {
                          message: "Please capture a close-up of the affected stem or leaf underside.",
                        }),
                      )
                    }
                  >
                    Request follow-up
                  </button>
                </div>
              </form>
            ) : (
              <small>{t("pending")}</small>
            )}
          </article>
        ))}
      </section>
      {message && <p role="status">{message}</p>}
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
          {result.uncertainty && <small>Uncertainty: {result.uncertainty}</small>}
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
