"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../app/types";
import { translator } from "../../app/strings";
import { LanguageOptions } from "../shared/LanguageOptions";
import { CameraScanner } from "../crop-intelligence/CameraScanner";
import { ScreeningResults } from "../crop-intelligence/ScreeningResults";
import { VoiceRecorder } from "../shared/VoiceRecorder";
import { normalizeCapturedImage } from "../../lib/image-processing";
import type { PairState } from "../../lib/scan-session";

export function MobileScanner({locale}:{locale:string}) {
  const t = translator(locale);
  const [pair, setPair] = useState<PairState|null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [camera, setCamera] = useState(false);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(true);
  const boot = useRef<Promise<PairState|null> | null>(null);
  const version = useRef(0);
  const mobile = "/scan-sessions/mobile";
  const claim = (credential:string) => api<PairState>("/scan-sessions/claim", {credential});
  useEffect(() => {
    document.documentElement.lang = locale;
    let active = true;
    if (!boot.current) {
      const token = new URLSearchParams(location.hash.slice(1)).get("token");
      if (token) history.replaceState(history.state, "", location.pathname + location.search);
      boot.current = token ? claim(token) : api<PairState|null>(mobile);
    }
    boot.current.then(p => { if (active) setPair(p); }).catch(() => {if(active) fail(t("pairUnavailable"));})
      .finally(() => {if(active) wait(false);});
    return () => { active = false; };
  }, [locale]);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    if (!pair?.id || pair.observation?.reply) return;
    let active = true;
    const timer = setInterval(() => api<PairState|null>(mobile).then(p => {
      if (active) setPair(p);
    }).catch(e => { if (active && (e.status === 410 || e.status === 401)) { setPair(null); setFile(undefined); fail(t("pairUnavailable")); } }), 2500);
    return () => { active = false; clearInterval(timer); };
  }, [pair?.id, pair?.observation?.reply]);
  async function choose(input?: File) {
    if (!pair) return;
    const own = ++version.current;
    try {
      fail("");
      const image = input && await normalizeCapturedImage(input);
      if (own !== version.current) return;
      setFile(image);
      await api("/scan-sessions/"+pair.id+"/progress",{status:image ? "captured" : "connected"});
    } catch { fail(t("photoError")); }
  }
  async function analyze() {
    if (!file || !pair || busy) return;
    wait(true); fail("");
    try {
      const path = "/scan-sessions/"+pair.id;
      await api(path+"/progress",{status:"uploading"});
      const form = new FormData(); form.set("photo", file); form.set("note",note);
      setPair(await api<PairState>(path+"/capture",form));
    } catch { fail(t("scanRetry")); } finally { wait(false); }
  }
  return <main className="km-mobile-scanner">
    <header><a href={`/${locale}`}><img src="/brand/logo.svg" width="140" alt="KisanMitra"/></a>
      <select aria-label={t("nativeLanguage")} value={locale} onChange={e => location.assign("/"+e.target.value+"/scan")}><LanguageOptions/></select></header>
    <h1>{t("openScanner")}</h1>
    {pair ? <>
      <p>{pair.farm_name} · {t(pair.crop)}</p>
      {pair.observation ? <ScreeningResults browserOnly t={t} locale={locale} caseItem={pair.observation}
        imageSrc="/api/v1/scan-sessions/mobile/image" farmName={pair.farm_name} cropName={pair.crop}/> : <>
        <div className="km-photo-actions">
          <label className="km-gallery-upload">{t("galleryUpload")}<input aria-label={t("uploadImage")} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { setCamera(false); void choose(e.target.files?.[0]); }}/></label>
          {!camera && <button className="secondary" type="button" onClick={() => setCamera(true)}>{t("liveCamera")}</button>}
        </div>
        <p className="km-capture-help">{t("leafPhotoHelp")}</p>
        {(camera || file) && <CameraScanner t={t} selectedFile={file} previewUrl={preview} onCapture={choose} onFallbackFile={choose} onClear={() => void choose()} />}

        <label>{t("note")}<textarea value={note} maxLength={2000} onChange={e=>setNote(e.target.value)}/></label>
        <VoiceRecorder locale={locale} t={t} onTranscript={setNote} browserOnly/>
        <button disabled={!file || busy || pair.status==="analyzing"} onClick={analyze}>{t(busy ? "pair_analyzing" : "analyzeCrop")}</button>
      </>}
    </> : <form onSubmit={async e => {
      e.preventDefault(); wait(true); fail("");
      try { setPair(await claim(code)); } catch { fail(t("pairUnavailable")); } finally { wait(false); }
    }}><label>{t("pairCode")}<input value={code} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="off" onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label>
    <button disabled={busy}>{t("joinPair")}</button></form>}
    {error && <p role="alert">{error}</p>}
  </main>;
}
