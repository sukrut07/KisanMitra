"use client";
import { useEffect, useRef, useState } from "react";
import { Smartphone, X } from "lucide-react";
import { api, workspaceUrl, type State } from "../../app/types";
import { translator } from "../../app/strings";
import { mobileLink, type PairState } from "../../lib/scan-session";
import { ScreeningResults } from "../crop-intelligence/ScreeningResults";

type Invitation = { id:number; code:string; token:string; public_url:string; expires:number };

export function ConnectCamera({ state, locale }: {state:State; locale:string}) {
  const t = translator(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, show] = useState(false);
  const [farmId, select] = useState(state.farms[0]?.id || 0);
  const [invite, setInvite] = useState<Invitation | null>(null);
  const [info, setInfo] = useState<PairState | null>(null);
  const [id, setId] = useState(0);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [copied, copiedLink] = useState(false);
  const [qr, setQr] = useState("");
  const [now, tick] = useState(Date.now);
  const storage = "km-pair-" + state.user.id;
  const link = invite ? mobileLink(invite.public_url || location.origin, locale, invite.token) : "";

  useEffect(() => {
    if (!shown || !id) return;
    let active = true;
    const load = () => api<PairState>("/scan-sessions/" + id).then(current => {
      if (active) { setInfo(current); select(current.farm_id); }
    }).catch(() => { if (active) fail(t("pairUnavailable")); });
    load();
    const timer = setInterval(load, 3000);
    return () => { active = false; clearInterval(timer); };
  }, [shown, id, state.events[0]?.id]); // workspace SSE also refreshes the status
  useEffect(() => {
    if (!shown) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [shown]);
  useEffect(() => {
    let active = true;
    setQr("");
    if (link) import("qrcode").then(q => q.toDataURL(link, {width:216, margin:4, color:{dark:"#173f2c",light:"#ffffff"}}))
      .then(image => { if (active) setQr(image); }).catch(() => { if (active) fail(t("usePairCode")); });
    return () => { active = false; };
  }, [link]);
  async function generate(selected = farmId) {
    if (!selected) return;
    const previous = id;
    wait(true); setInvite(null); setInfo(null); setId(0); setQr(""); fail(""); copiedLink(false);
    try {
      if (previous) await api("/scan-sessions/" + previous + "/cancel", {});
      const next = await api<Invitation>("/scan-sessions", {farm_id:selected});
      sessionStorage.setItem(storage, String(next.id));
      setInfo(null); setInvite(next); setId(next.id); tick(Date.now());
    } catch { fail(t("pairUnavailable")); }
    finally { wait(false); }
  }
  useEffect(() => {
    const saved = Number(sessionStorage.getItem(storage));
    if (saved && sessionStorage.getItem(storage + "-open")) {
      setId(saved);
      show(true);
      if (!dialog.current?.open) dialog.current?.showModal();
    }
  }, [storage]);
  function open() {
    sessionStorage.setItem(storage + "-open", "1");
    show(true); dialog.current?.showModal();
    const saved = Number(sessionStorage.getItem(storage));
    if (!farmId && state.farms.length) select(state.farms[0].id);
    if (saved) setId(saved); else void generate(farmId || state.farms[0]?.id);
  }
  const status = info?.status || "waiting";
  const seconds = Math.max(0, Math.ceil((info?.expires || invite?.expires || 0) - now / 1000));
  return <>
    <button disabled={!state.farms.length} onClick={open}><Smartphone size={17}/>{t("connectCamera")}</button>
    <dialog aria-label={t("connectCamera")} className="km-pair-dialog" ref={dialog} onClose={() => { show(false); sessionStorage.removeItem(storage + "-open"); }}>
      <div className="heading km-pair-heading"><h2>{t("connectCamera")}</h2><button aria-label={t("closePair")} className="iconbtn" onClick={() => dialog.current?.close()}><X/></button></div>
      <label>{t("myFarm")}<select value={farmId} disabled={busy} onChange={event => {
        const next = +event.target.value; select(next); void generate(next);
      }}>{state.farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <p className="km-pair-crop">{t("crop")} · <b>{t(state.cycles.find(c => c.farm_id === farmId)?.crop || "")}</b></p>
      {info?.observation ? <ScreeningResults t={t} locale={locale} caseItem={info.observation}
        farmName={info.farm_name} cropName={info.crop} imageSrc={workspaceUrl("/cases/"+info.observation.id+"/image")} expert={state.user.role === "expert"}/> :
        <div className="km-invitation">
          {status === "waiting" && invite && seconds > 0 && <>
            {qr && <img src={qr} width="216" height="216" alt={t("scanQr")}/>}
            <p>{link ? t("scanQr") : t("lanHint")}</p>
            <small>{t("pairCode")}</small><strong className="km-pair-code">{invite.code.slice(0,3)} {invite.code.slice(3)}</strong>
            {link && <><a href={link} target="_blank" rel="noreferrer">{t("openScanner")} ↗</a>
              <button className="secondary" onClick={async () => {try {await navigator.clipboard.writeText(link); copiedLink(true);} catch {fail(t("usePairCode"));}}}>{t(copied ? "copiedLink" : "copyMobile")}</button></>}
          </>}
          <p role="status">{t("pair_"+(seconds === 0 && info ? "expired" : status))} {seconds > 0 && <time>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</time>}</p>
        </div>}
      {error && <p role="alert">{error}</p>}
      <div className="buttons km-pair-footer"><button className="secondary" disabled={busy || !farmId} onClick={() => void generate()}>{t("newPair")}</button>
        {id > 0 && <button className="textbtn" disabled={busy} onClick={async () => {
          try { await api("/scan-sessions/"+id+"/cancel",{}); sessionStorage.removeItem(storage); setId(0); setInfo(null); setInvite(null); dialog.current?.close(); }
          catch {fail(t("pairUnavailable"));}
        }}>{t("cancelPair")}</button>}</div>
    </dialog>
  </>;
}
