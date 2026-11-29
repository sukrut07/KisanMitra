"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, QrCode, Smartphone, X } from "lucide-react";
import { api, workspaceUrl, type State } from "../../app/types";
import { translator } from "../../app/strings";
import { mobileLink, type PairState } from "../../lib/scan-session";
import { ScreeningResults } from "../crop-intelligence/ScreeningResults";
import { StatusBadge } from "../ui/WorkspacePrimitives";

type Invitation = {
  id: number;
  code: string;
  token: string;
  public_url: string;
  lan_ips?: string[];
  expires: number;
};

export function ConnectCamera({ state, locale }: { state: State; locale: string }) {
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
  const [copiedCode, setCopiedCode] = useState(false);
  const [customOrigin, setCustomOrigin] = useState("");
  const [qr, setQr] = useState("");
  const [now, tick] = useState(Date.now);
  const storage = "km-pair-" + state.user.id;

  const baseOrigin =
    customOrigin.trim() ||
    invite?.public_url ||
    (typeof location !== "undefined" ? location.origin : "");
  const link = invite ? mobileLink(baseOrigin, locale, invite.token) : "";

  useEffect(() => {
    try {
      const savedOrigin = localStorage.getItem("km-scan-origin");
      if (savedOrigin) setCustomOrigin(savedOrigin);
    } catch {
      // Ignore storage access issues.
    }
  }, []);

  useEffect(() => {
    if (!shown || !id) return;
    let active = true;
    const load = () =>
      api<PairState>("/scan-sessions/" + id)
        .then((current) => {
          if (active) {
            setInfo(current);
            select(current.farm_id);
          }
        })
        .catch(() => {
          if (active) fail(t("pairUnavailable"));
        });
    load();
    const timer = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [shown, id, state.events[0]?.id]);

  useEffect(() => {
    if (!shown) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [shown]);

  useEffect(() => {
    let active = true;
    setQr("");
    if (link) {
      import("qrcode")
        .then((q) =>
          q.toDataURL(link, {
            width: 224,
            margin: 3,
            color: { dark: "#14291a", light: "#ffffff" },
          }),
        )
        .then((image) => {
          if (active) setQr(image);
        })
        .catch(() => {
          if (active) fail(t("usePairCode"));
        });
    }
    return () => {
      active = false;
    };
  }, [link]);

  async function generate(selected = farmId) {
    if (!selected) return;
    const previous = id;
    wait(true);
    setInvite(null);
    setInfo(null);
    setId(0);
    setQr("");
    fail("");
    copiedLink(false);
    setCopiedCode(false);
    try {
      if (previous) await api("/scan-sessions/" + previous + "/cancel", {});
      const next = await api<Invitation>("/scan-sessions", { farm_id: selected });
      sessionStorage.setItem(storage, String(next.id));
      setInfo(null);
      setInvite(next);
      setId(next.id);
      tick(Date.now());
    } catch {
      fail(t("pairUnavailable"));
    } finally {
      wait(false);
    }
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
    show(true);
    dialog.current?.showModal();
    const saved = Number(sessionStorage.getItem(storage));
    if (!farmId && state.farms.length) select(state.farms[0].id);
    if (saved) setId(saved);
    else void generate(farmId || state.farms[0]?.id);
  }

  const status = info?.status || "waiting";
  const seconds = Math.max(0, Math.ceil((info?.expires || invite?.expires || 0) - now / 1000));
  const activeCrop = state.cycles.find((c) => c.farm_id === farmId)?.crop || "";
  const lanSuggestions = (invite?.lan_ips || []).map(
    (ip) => `http://${ip}:${typeof location !== "undefined" && location.port ? location.port : "3000"}`,
  );

  return (
    <>
      <button type="button" disabled={!state.farms.length} onClick={open}>
        <Smartphone size={17} />
        {t("connectCamera")}
      </button>
      <dialog
        aria-label={t("connectCamera")}
        className="km-pair-dialog"
        ref={dialog}
        onClose={() => {
          show(false);
          sessionStorage.removeItem(storage + "-open");
        }}
      >
        <div className="heading km-pair-heading">
          <div className="km-pair-title-wrap">
            <span className="km-list-icon">
              <QrCode size={18} />
            </span>
            <h2>{t("connectCamera")}</h2>
          </div>
          <button
            type="button"
            aria-label={t("closePair")}
            className="iconbtn"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>

        <div className="km-pair-farm-row">
          <label>
            {t("myFarm")}
            <select
              value={farmId}
              disabled={busy}
              onChange={(event) => {
                const next = +event.target.value;
                select(next);
                void generate(next);
              }}
            >
              {state.farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <div className="km-pair-crop-chip">
            <small>{t("crop")}</small>
            <StatusBadge tone="healthy">{activeCrop ? t(activeCrop) : "—"}</StatusBadge>
          </div>
        </div>

        {info?.observation ? (
          <ScreeningResults
            t={t}
            locale={locale}
            caseItem={info.observation}
            farmName={info.farm_name}
            cropName={info.crop}
            imageSrc={workspaceUrl("/cases/" + info.observation.id + "/image")}
            expert={state.user.role === "expert"}
          />
        ) : (
          <div className="km-invitation">
            {status === "waiting" && invite && seconds > 0 && (
              <>
                {qr && (
                  <div className="km-qr-frame">
                    <img src={qr} width="224" height="224" alt={t("scanQr")} />
                  </div>
                )}
                <p>{link ? t("scanQr") : t("lanHint")}</p>

                {!link && lanSuggestions.length > 0 && (
                  <div className="km-lan-quick-row">
                    {lanSuggestions.map((url) => (
                      <button
                        type="button"
                        key={url}
                        className="secondary"
                        onClick={() => {
                          setCustomOrigin(url);
                          try {
                            localStorage.setItem("km-scan-origin", url);
                          } catch {}
                        }}
                      >
                        <QrCode size={14} /> {url}
                      </button>
                    ))}
                  </div>
                )}

                {!invite.public_url && !link && (
                  <div className="km-custom-host-box">
                    <label>
                      {t("customHostLabel")}
                      <input
                        type="url"
                        placeholder="https://... or http://192.168.1.10:3000"
                        value={customOrigin}
                        onChange={(e) => {
                          setCustomOrigin(e.target.value);
                          try {
                            localStorage.setItem("km-scan-origin", e.target.value);
                          } catch {}
                        }}
                      />
                    </label>
                  </div>
                )}

                <div className="km-code-box">
                  <small>{t("pairCode")}</small>
                  <div className="km-code-row">
                    <strong className="km-pair-code">
                      {invite.code.slice(0, 3)} {invite.code.slice(3)}
                    </strong>
                    <button
                      type="button"
                      className="secondary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(invite.code);
                          setCopiedCode(true);
                        } catch {
                          // Ignore clipboard errors.
                        }
                      }}
                    >
                      {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                      {t(copiedCode ? "copiedCode" : "copyCode")}
                    </button>
                  </div>
                </div>

                {link && (
                  <div className="buttons km-pair-links">
                    <a className="km-pair-link-btn" href={link} target="_blank" rel="noreferrer">
                      {t("openScanner")} <ExternalLink size={14} />
                    </a>
                    <button
                      type="button"
                      className="secondary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          copiedLink(true);
                        } catch {
                          fail(t("usePairCode"));
                        }
                      }}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {t(copied ? "copiedLink" : "copyMobile")}
                    </button>
                  </div>
                )}
              </>
            )}

            <div className="km-pair-status-bar" role="status">
              <StatusBadge tone={status === "waiting" ? "info" : "connected"} dot>
                {t("pair_" + (seconds === 0 && info ? "expired" : status))}
              </StatusBadge>
              {seconds > 0 && (
                <time className="km-pair-timer">
                  {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                </time>
              )}
            </div>
          </div>
        )}

        {error && <p role="alert">{error}</p>}

        <div className="buttons km-pair-footer">
          <button
            type="button"
            className="secondary"
            disabled={busy || !farmId}
            onClick={() => void generate()}
          >
            {t("newPair")}
          </button>
          {id > 0 && (
            <button
              type="button"
              className="textbtn"
              disabled={busy}
              onClick={async () => {
                try {
                  await api("/scan-sessions/" + id + "/cancel", {});
                  sessionStorage.removeItem(storage);
                  setId(0);
                  setInfo(null);
                  setInvite(null);
                  dialog.current?.close();
                } catch {
                  fail(t("pairUnavailable"));
                }
              }}
            >
              {t("cancelPair")}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
