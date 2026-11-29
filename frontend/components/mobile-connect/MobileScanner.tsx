"use client";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CloudSun,
  Droplets,
  FlaskConical,
  Globe,
  ImagePlus,
  Leaf,
  Link2,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { loadDemoCrops, fetchDemoSampleFile } from "../../lib/crop-scanner";
import { useEffect, useRef, useState } from "react";
import { api } from "../../app/types";
import { translator } from "../../app/strings";
import { BrandMark } from "../BrandMark";
import { LanguageOptions } from "../shared/LanguageOptions";
import { CameraScanner } from "../crop-intelligence/CameraScanner";
import { ScreeningResults } from "../crop-intelligence/ScreeningResults";
import { VoiceRecorder } from "../shared/VoiceRecorder";
import { normalizeCapturedImage, UnsupportedImageFormatError } from "../../lib/image-processing";
import type { PairState } from "../../lib/scan-session";
import { ErrorBanner, StatusBadge } from "../ui/WorkspacePrimitives";

export function MobileScanner({ locale }: { locale: string }) {
  const t = translator(locale);
  const [demo, setDemo] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [joinAgain, setJoinAgain] = useState(false);
  const [pair, setPair] = useState<PairState | null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [camera, setCamera] = useState(false);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(true);
  const boot = useRef<Promise<PairState | null> | null>(null);
  const version = useRef(0);
  const mobile = "/scan-sessions/mobile";
  const claim = (credential: string) => api<PairState>("/scan-sessions/claim", { credential });

  useEffect(() => {
    document.documentElement.lang = locale;
    api<{ enabled: boolean }>("/demo/status")
      .then((r) => setDemo(r.enabled))
      .catch(() => {});
    let active = true;
    if (!boot.current) {
      const token = new URLSearchParams(location.hash.slice(1)).get("token");
      if (token) history.replaceState(history.state, "", location.pathname + location.search);
      boot.current = token ? claim(token) : api<PairState | null>(mobile);
    }
    boot.current
      .then((p) => {
        if (active) setPair(p);
      })
      .catch(() => {
        if (active) fail(t("pairUnavailable"));
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!pair?.id || pair.observation?.reply) return;
    let active = true;
    const timer = setInterval(
      () =>
        api<PairState | null>(mobile)
          .then((p) => {
            if (active) setPair(p);
          })
          .catch((e) => {
            if (active && (e.status === 410 || e.status === 401)) {
              setPair(null);
              setFile(undefined);
              fail(t("pairUnavailable"));
            }
          }),
      2500,
    );
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pair?.id, pair?.observation?.reply]);

  async function choose(input?: File) {
    if (!pair) return;
    const own = ++version.current;
    try {
      fail("");
      const image = input ? await normalizeCapturedImage(input) : undefined;
      if (own !== version.current) return;
      setFile(image);
      void api("/scan-sessions/" + pair.id + "/progress", {
        status: image ? "captured" : "connected",
      }).catch(() => {});
    } catch (err) {
      if (err instanceof UnsupportedImageFormatError) {
        fail(err.message.includes("HEIC") ? t("heicUnsupportedHint") : t("unsupportedImageHint"));
      } else {
        fail(t("photoError"));
      }
    }
  }

  async function analyze() {
    if (!file || !pair || busy) return;
    wait(true);
    fail("");
    try {
      const path = "/scan-sessions/" + pair.id;
      await api(path + "/progress", { status: "uploading" }).catch(() => {});
      const form = new FormData();
      form.set("photo", file);
      form.set("note", note);
      setPair(await api<PairState>(path + "/capture", form));
    } catch (err) {
      const msg = (err as Error)?.message;
      fail(msg && msg !== "Please check your entries." ? msg : t("scanRetry"));
    } finally {
      wait(false);
    }
  }

  const activeStep = pair?.observation ? 2 : pair ? 1 : 0;

  return (
    <main className="km-mobile-scanner">
      <header className="km-mobile-topbar">
        <Link href={`/${locale}`} className="logo km-scan-logo" aria-label={t("home")}>
          <BrandMark />
        </Link>
        <div className="km-mobile-topbar-actions">
          <Link href={`/${locale}`} className="km-scan-home-btn">
            <ArrowLeft size={15} />
            <span>{t("home")}</span>
          </Link>
          <label className="km-lang-pill km-scan-lang">
            <Globe size={14} aria-hidden="true" />
            <select
              aria-label={t("nativeLanguage")}
              value={locale}
              onChange={(e) => {
                const next = e.target.value;
                try {
                  localStorage.setItem("km-locale", next);
                } catch {
                  // Ignore storage restrictions.
                }
                location.assign("/" + next + "/scan");
              }}
            >
              <LanguageOptions />
            </select>
          </label>
        </div>
      </header>

      <div className="km-scan-intro">
        <span className="km-eyebrow">{t("fieldCompanion")}</span>
        <h1>{t("openScanner")}</h1>
        <p>{t("scanIntro")}</p>
      </div>

      <ol className="km-scan-steps" aria-label={t("scanSteps")}>
        {["connectStep", "photoStep", "resultStep"].map((key, i) => (
          <li key={key} className={i === activeStep ? "active" : i < activeStep ? "done" : ""}>
            <span>{i < activeStep ? <Check size={13} /> : i + 1}</span>
            {t(key)}
          </li>
        ))}
      </ol>

      {error && <ErrorBanner message={error} />}

      {pair ? (
        <>
          <div className="km-scan-farm-card">
            <div className="km-scan-farm">
              <span className="km-list-icon">
                <Leaf size={20} />
              </span>
              <div>
                <b>{pair.farm_name}</b>
                <small>
                  {pair.district ? `${pair.district} · ` : ""}
                  {t(pair.crop)}
                </small>
              </div>
              <StatusBadge tone="connected" dot>
                {t("pair_connected")}
              </StatusBadge>
            </div>
            {pair.weather_summary && typeof pair.weather_summary.temp === "number" && (
              <div className="km-scan-weather-chip">
                <span>
                  <CloudSun size={15} /> {t("localWeather")}: <b>{pair.weather_summary.temp}°C</b>
                </span>
                {typeof pair.weather_summary.rain === "number" && (
                  <span>
                    <Droplets size={14} /> {pair.weather_summary.rain} mm
                  </span>
                )}
              </div>
            )}
          </div>

          {pair.observation ? (
            <>
              <ScreeningResults
                browserOnly
                t={t}
                locale={locale}
                caseItem={pair.observation}
                imageSrc="/api/v1/scan-sessions/mobile/image"
                farmName={pair.farm_name}
                cropName={pair.crop}
                onScanAgain={() => {
                  setPair(null);
                  setFile(undefined);
                  setNote("");
                  setCode("");
                  setJoinAgain(true);
                }}
              />
              <div className="km-expert-note">
                <ShieldCheck size={22} />
                <div>
                  <b>{t(pair.observation.reply ? "expertVerifiedCount" : "sentForReview")}</b>
                  <p>{t("reviewHelp")}</p>
                </div>
              </div>
            </>
          ) : (
            <>
              <section className="km-scan-capture">
                <div className="km-card-heading">
                  <h2>{t("addCropPhoto")}</h2>
                  <StatusBadge tone="healthy">{t(pair.crop)}</StatusBadge>
                </div>

                {!camera && !file && (
                  <div className="km-scan-placeholder">
                    <div className="km-leaf-frame">
                      <Leaf size={44} strokeWidth={1.3} />
                    </div>
                    <b>{t("alignLeafHint")}</b>
                    <small>{t("cameraQualityTips")}</small>
                  </div>
                )}

                {(camera || file) && (
                  <CameraScanner
                    t={t}
                    selectedFile={file}
                    previewUrl={preview}
                    onCapture={choose}
                    onFallbackFile={choose}
                    onClear={() => void choose()}
                  />
                )}

                <div className="km-photo-actions">
                  <label className="km-gallery-upload">
                    <ImagePlus size={20} />
                    <span>{t("galleryUpload")}</span>
                    <input
                      aria-label={t("uploadImage")}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy || sampleLoading}
                      onChange={(e) => {
                        setCamera(false);
                        void choose(e.target.files?.[0]);
                      }}
                    />
                  </label>
                  {!camera && (
                    <button className="secondary" type="button" onClick={() => setCamera(true)}>
                      <Camera size={20} />
                      <span>{t("liveCamera")}</span>
                    </button>
                  )}
                </div>

                {demo && (
                  <button
                    type="button"
                    className="km-demo-scan-link"
                    disabled={busy || sampleLoading}
                    onClick={async () => {
                      setSampleLoading(true);
                      fail("");
                      try {
                        const samples = await loadDemoCrops();
                        const sample = samples.find((s) => s.crop === pair.crop) || samples[0];
                        if (!sample) throw new Error();
                        await choose(await fetchDemoSampleFile(sample));
                        setNote(t("demoSampleNote"));
                        setCamera(false);
                      } catch {
                        fail(t("demoGalleryLoadError"));
                      } finally {
                        setSampleLoading(false);
                      }
                    }}
                  >
                    <FlaskConical size={16} />
                    {t(sampleLoading ? "loading" : "useDemoCrop")}
                  </button>
                )}
              </section>

              <aside className="km-scan-tips-card">
                <b>
                  <Sparkles size={15} /> {t("captureTipsTitle")}
                </b>
                <ul>
                  <li>
                    <Sun size={14} /> {t("tipDaylight")}
                  </li>
                  <li>
                    <Leaf size={14} /> {t("tipLeafFocus")}
                  </li>
                  <li>
                    <Camera size={14} /> {t("tipAvoidBlur")}
                  </li>
                </ul>
              </aside>

              <p className="km-capture-help">{t("leafPhotoHelp")}</p>

              <details className="km-scan-notes" open={!!note}>
                <summary>{t("addScanNote")}</summary>
                <label>
                  {t("note")}
                  <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
                </label>
                <VoiceRecorder locale={locale} t={t} onTranscript={setNote} browserOnly />
              </details>

              <div className="km-scan-submit">
                <button
                  type="button"
                  disabled={!file || busy || sampleLoading || pair.status === "analyzing"}
                  onClick={analyze}
                >
                  <span>{t(busy ? "pair_analyzing" : "analyzeCrop")}</span>
                  <ArrowRight size={18} />
                </button>
                <small>{t("scanReviewHint")}</small>
              </div>
            </>
          )}
        </>
      ) : (
        <section className="km-scan-entry">
          <span className="km-entry-icon">
            <Link2 size={24} />
          </span>
          <h2>{t("joinPair")}</h2>
          <p>{t(joinAgain ? "newSessionHelp" : "scanEntryHelp")}</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              fail("");
              try {
                setPair(await claim(code));
                setJoinAgain(false);
              } catch {
                fail(t("pairUnavailable"));
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              {t("pairCode")}
              <input
                className="km-code-input"
                value={code}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="000000"
                required
                autoComplete="off"
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            <button disabled={busy}>
              <span>{t("joinPair")}</span>
              <ArrowRight size={18} />
            </button>
          </form>
          <div className="km-scan-entry-alt">
            <Link href={`/${locale}/farmer`}>
              {t("directFarmerScan")} ↗
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
