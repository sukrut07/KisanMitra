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
import { api, Case, Farm, FarmPerson, State, Weather } from "./types";
import { VoiceRecorder } from "../components/shared/VoiceRecorder";
import { FarmChatbot } from "../components/shared/FarmChatbot";
import { PersonRoleIcon, personRoleLabel } from "../components/shared/PeopleIcons";
import { saveStructuredAdvisory } from "../components/shared/SavedAdvisoriesPanel";
import { downloadNativeFarmDocument } from "../lib/native-report";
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

const ALL_CROPS = [
  "tomato",
  "potato",
  "pepper",
  "onion",
  "brinjal",
  "cauliflower",
  "okra",
  "cabbage",
  "chilli",
  "spinach",
  "cucumber",
  "bitter_gourd",
  "bottle_gourd",
  "garlic",
  "carrot",
  "soybean",
  "wheat",
  "rice",
  "maize",
  "chickpea",
  "groundnut",
  "turmeric",
  "cotton",
  "sugarcane",
  "banana",
  "mango",
];

const FARM_NATURE_PRESETS: Record<
  string,
  { soil: string; irrigation: string; area: string; crop: string }
> = {
  natureVegetable: { soil: "Loam", irrigation: "Drip", area: "1.2", crop: "tomato" },
  naturePolyhouse: { soil: "Sandy Loam", irrigation: "Drip", area: "0.5", crop: "pepper" },
  natureIrrigated: { soil: "Clay Loam", irrigation: "Sprinkler", area: "2.5", crop: "onion" },
  natureRainfed: { soil: "Black", irrigation: "Rainfed", area: "3.0", crop: "soybean" },
  natureOrchard: { soil: "Alluvial", irrigation: "Drip", area: "2.0", crop: "banana" },
};

export function FarmForm({
  t,
  update,
  close,
  farm,
  locale = "en",
}: {
  t: Translate;
  update: Submit;
  close: () => void;
  farm?: Farm;
  locale?: string;
}) {
  const [people, setPeople] = useState<FarmPerson[]>([]);
  const [personName, setPersonName] = useState("");
  const [personRole, setPersonRole] = useState<FarmPerson["role"]>("farmer");
  const [personContact, setPersonContact] = useState("");
  const [farmNature, setFarmNature] = useState<string>("natureVegetable");
  const [soilVal, setSoilVal] = useState(FARM_NATURE_PRESETS.natureVegetable.soil);
  const [irrigationVal, setIrrigationVal] = useState(FARM_NATURE_PRESETS.natureVegetable.irrigation);
  const [areaVal, setAreaVal] = useState(FARM_NATURE_PRESETS.natureVegetable.area);
  const [cropVal, setCropVal] = useState(FARM_NATURE_PRESETS.natureVegetable.crop);
  const [farmNameVal, setFarmNameVal] = useState("");
  const [districtVal, setDistrictVal] = useState("");

  function applyNature(natureKey: string) {
    setFarmNature(natureKey);
    const preset = FARM_NATURE_PRESETS[natureKey];
    if (preset) {
      setSoilVal(preset.soil);
      setIrrigationVal(preset.irrigation);
      setAreaVal(preset.area);
      setCropVal(preset.crop);
    }
  }

  function addPerson() {
    const clean = personName.trim();
    if (clean.length < 2) return;
    setPeople((old) => [
      ...old,
      { name: clean, role: personRole, contact: personContact.trim() },
    ]);
    setPersonName("");
    setPersonContact("");
  }

  return (
    <section>
      <h2>
        <Sprout />
        {t(farm ? "cycle" : "add")}
      </h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data: Record<string, unknown> = Object.fromEntries(
            new FormData(e.currentTarget),
          );
          if (!farm && people.length) {
            data.people = people;
          }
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
              <label>
                {t("farmNatureLabel")}
                <select
                  value={farmNature}
                  onChange={(e) => applyNature(e.target.value)}
                >
                  {Object.keys(FARM_NATURE_PRESETS).map((key) => (
                    <option key={key} value={key}>
                      {t(key)}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label={t("farm")}
                name="name"
                minLength={2}
                value={farmNameVal}
                onChange={(e) => setFarmNameVal(e.target.value)}
              />
              <Field
                label={t("district")}
                name="district"
                minLength={2}
                value={districtVal}
                onChange={(e) => setDistrictVal(e.target.value)}
              />
              <Field
                label={t("area")}
                name="area"
                type="number"
                min=".0001"
                step="any"
                value={areaVal}
                onChange={(e) => setAreaVal(e.target.value)}
              />
              <Field
                label={t("soil")}
                name="soil"
                value={soilVal}
                onChange={(e) => setSoilVal(e.target.value)}
              />
              <Field
                label={t("irrigation")}
                name="irrigation"
                value={irrigationVal}
                onChange={(e) => setIrrigationVal(e.target.value)}
              />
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
            <select name="crop" value={cropVal} onChange={(e) => setCropVal(e.target.value)}>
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
        {!farm && (
          <div className="km-people-builder">
            <strong>{t("farmPeopleTitle")}</strong>
            <div className="km-people-role-tabs" role="group" aria-label={t("personRole")}>
              {(["farmer", "family", "extension"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`km-role-pick is-${r} ${personRole === r ? "is-selected" : ""}`}
                  onClick={() => setPersonRole(r)}
                >
                  <PersonRoleIcon role={r} size={14} />
                  <span>{personRoleLabel(r, t)}</span>
                </button>
              ))}
            </div>
            <div className="km-people-inputs">
              <input
                type="text"
                aria-label={t("personName")}
                placeholder={t("personName")}
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
              />
              <input
                type="text"
                aria-label={t("personContact")}
                placeholder={t("personContact")}
                value={personContact}
                onChange={(e) => setPersonContact(e.target.value)}
              />
              <button type="button" className="secondary" onClick={addPerson}>
                {t("addPersonBtn")}
              </button>
            </div>
            {people.length > 0 && (
              <div className="km-people-strip">
                {people.map((p, idx) => (
                  <span key={`${p.name}-${idx}`} className={`km-person-pill is-${p.role}`}>
                    <PersonRoleIcon role={p.role} size={13} />
                    <b>{p.name}</b>
                    <small>{personRoleLabel(p.role, t)}</small>
                    <button
                      type="button"
                      className="textbtn"
                      aria-label={`Remove ${p.name}`}
                      onClick={() => setPeople((old) => old.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="buttons">
          <button>{t("save")}</button>
          {!farm && (
            <button
              type="button"
              className="secondary"
              onClick={() =>
                downloadNativeFarmDocument({
                  locale,
                  t,
                  farm: {
                    id: 0,
                    name: farmNameVal || t("farm"),
                    district: districtVal || t("region"),
                    area: Number(areaVal) || 1,
                    soil: soilVal,
                    irrigation: irrigationVal,
                    lat: 18.52,
                    lon: 73.86,
                    people,
                  },
                  farmNature: t(farmNature),
                  adviceText: `${t("crop")}: ${t(cropVal)} · ${t("soil")}: ${soilVal} · ${t("irrigation")}: ${irrigationVal}`,
                })
              }
            >
              {t("downloadNativeDoc")}
            </button>
          )}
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
            {data.hours?.[0] && (
              <>
                {" "}
                · {t("rainChance")}: {data.hours[0].rain_probability ?? "—"}% · {t("humidity")}: {data.hours[0].humidity}% · {t("wind")}: {data.hours[0].wind} km/h
              </>
            )}
            {typeof data.days?.[0]?.et0 === "number" ? ` · ET₀ ${data.days[0].et0} mm` : ""}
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
                  saveStructuredAdvisory({
                    farmId: farm.id,
                    farmName: farm.name,
                    district: farm.district,
                    adviceText: t(data.advice!),
                    fetched: data.fetched,
                    source: data.source,
                    savedAt: new Date().toISOString(),
                  });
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
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newDue, setNewDue] = useState("");
  const [reason, setReason] = useState("");

  return (
    <section>
      <div className="km-inline-chat-head">
        <h2>
          <ClipboardList />
          {t("tasks")}
        </h2>
        {!limit && (
          <button type="button" className="secondary" onClick={() => setAdding((v) => !v)}>
            + {t("addActivity")}
          </button>
        )}
      </div>

      {!limit && adding && (
        <form
          className="km-people-builder"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const ok = await update(() =>
              api(`/farms/${id}/actions`, {
                kind: String(fd.get("kind") || "field_task"),
                due: String(fd.get("due")),
                stage: "custom",
                details: String(fd.get("details") || ""),
              }),
            );
            if (ok) {
              setAdding(false);
            }
          }}
        >
          <div className="gridform">
            <label>
              {t("activityKind")} <input name="kind" required minLength={2} defaultValue="irrigation_check" />
            </label>
            <label>
              Due <input name="due" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
            </label>
          </div>
          <label>
            {t("reasonLabel")} <input name="details" maxLength={400} />
          </label>
          <div className="buttons">
            <button>{t("save")}</button>
            <button type="button" className="secondary" onClick={() => setAdding(false)}>
              {t("cancel")}
            </button>
          </div>
        </form>
      )}

      {visible.map((a) => (
        <article key={a.id}>
          <b>{t(a.kind)}</b>
          <small>
            {a.due}
            {a.stage ? ` · ${a.stage}` : ""}
            {a.status && a.status !== "pending" ? ` · ${a.status}` : ""}
          </small>
          {a.details && <p>{a.details}</p>}
          {a.status_reason && <small>{a.status_reason}</small>}
          {a.done || a.status === "skipped" || a.status === "cancelled" ? (
            <span>{a.done ? t("done") : a.status}</span>
          ) : (
            !expert && (
              <div className="buttons">
                <button
                  className="secondary"
                  onClick={() => update(() => api("/actions/" + a.id + "/complete", {}))}
                >
                  {t("complete")}
                </button>
                {!limit && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setEditingId((prev) => (prev === a.id ? null : a.id));
                      setNewDue(a.due);
                      setReason(a.status_reason || "");
                    }}
                  >
                    {t("reschedule")}
                  </button>
                )}
              </div>
            )
          )}
          {!limit && editingId === a.id && (
            <div className="km-people-builder">
              <div className="gridform">
                <label>
                  {t("reschedule")}
                  <input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
                </label>
                <label>
                  {t("reasonLabel")}
                  <input value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
              </div>
              <div className="buttons">
                <button
                  type="button"
                  onClick={() =>
                    void update(async () => {
                      await api(`/actions/${a.id}`, { due: newDue, status_reason: reason }, "PATCH");
                      setEditingId(null);
                    })
                  }
                >
                  {t("save")}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    void update(async () => {
                      await api(`/actions/${a.id}`, { status: "skipped", status_reason: reason || "Skipped by farmer" }, "PATCH");
                      setEditingId(null);
                    })
                  }
                >
                  {t("skipTask")}
                </button>
              </div>
            </div>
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
  scannerFarmId,
  expert,
  showScanner,
  update,
  locale,
  onSelectFarm,
}: {
  t: Translate;
  state: State;
  id?: number;
  scannerFarmId?: number;
  expert: boolean;
  showScanner?: boolean;
  update: Submit;
  locale: string;
  onSelectFarm?: (farmId: number) => void;
}) {
  const scannerEnabled = showScanner ?? !expert;
  const activeScannerFarmId = scannerFarmId ?? id;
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
    if (!activeScannerFarmId) return;
    const matchingCycle = state.cycles.find((c) => c.crop === sample.crop);
    const targetFarmId = matchingCycle ? matchingCycle.farm_id : activeScannerFarmId;
    if (matchingCycle && matchingCycle.farm_id !== activeScannerFarmId && onSelectFarm) {
      onSelectFarm(matchingCycle.farm_id);
    }
    const demoNote = `[Demo Sample: ${sample.expected_dataset_label}]`;
    await submitObservation(targetFarmId, file, demoNote);
  }

  const inspectedCase =
    rows.find((c) => c.id === activeCaseId) ||
    (optimisticCase && optimisticCase.id === activeCaseId ? optimisticCase : null);
  const historyRows = inspectedCase ? rows.filter((c) => c.id !== inspectedCase.id) : rows;
  const activeFarm = state.farms.find((f) => f.id === activeScannerFarmId);
  const activeCycle = state.cycles.find((c) => c.farm_id === activeScannerFarmId);

  return (
    <>
      {scannerEnabled && activeScannerFarmId && (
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
                const ok = await submitObservation(activeScannerFarmId, photo, note, new FormData(form));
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
  update?: Submit;
}) {
  void update;
  return <FarmChatbot farms={[farm]} selectedFarmId={farm.id} locale={locale} t={t} mode="inline" />;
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
