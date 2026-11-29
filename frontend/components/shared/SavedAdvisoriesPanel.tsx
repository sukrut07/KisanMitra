"use client";

import { useEffect, useState } from "react";
import {
  Award,
  Check,
  Coins,
  Copy,
  Download,
  Gift,
  MessageCircle,
  Send,
  Share2,
} from "lucide-react";
import { api, type Farm, type FarmTwin } from "../../app/types";
import { FarmPeopleStrip, PersonRoleIcon, personRoleLabel, type Translate } from "./PeopleIcons";

export interface SavedAdvisoryEntry {
  farmId: number;
  farmName: string;
  district?: string;
  crop?: string;
  adviceText: string;
  fetched: string;
  source: string;
  savedAt: string;
}

export function saveStructuredAdvisory(entry: SavedAdvisoryEntry) {
  try {
    const raw = localStorage.getItem("km-saved-advisories");
    const list: SavedAdvisoryEntry[] = raw ? JSON.parse(raw) : [];
    const next = [entry, ...list.filter((item) => item.farmId !== entry.farmId)].slice(0, 8);
    localStorage.setItem("km-saved-advisories", JSON.stringify(next));
    window.dispatchEvent(new Event("km-advisories-updated"));
  } catch {
    // Ignore quota restrictions cleanly.
  }
}

function buildShareText(farm: Farm, entry: SavedAdvisoryEntry | undefined, twin: FarmTwin | null, t: Translate) {
  const lines = [
    `KisanMitra · ${entry?.farmName || farm.name} (${farm.district})`,
    twin?.crop_stage
      ? `${t("crop")}: ${t(twin.crop_stage.crop)} · ${twin.crop_stage.stage} (Kc ${twin.crop_stage.kc})`
      : "",
    twin
      ? `${t("waterBudget")}: ${Math.round(twin.water_budget.estimated_demand_litres).toLocaleString()} L`
      : "",
    entry?.adviceText ? `${t("advice")}: ${entry.adviceText}` : "",
    entry?.source ? `Source: ${entry.source}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

export function SavedAdvisoriesPanel({
  farm,
  twin,
  t,
}: {
  farm: Farm;
  twin: FarmTwin | null;
  t: Translate;
}) {
  const [savedList, setSavedList] = useState<SavedAdvisoryEntry[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem("km-saved-advisories");
        if (raw) {
          setSavedList(JSON.parse(raw));
          return;
        }
        const legacy = localStorage.getItem("km-advice");
        if (legacy) {
          const [farmName, adviceText, fetched, source] = JSON.parse(legacy) as string[];
          if (farmName && adviceText) {
            setSavedList([
              {
                farmId: farm.id,
                farmName,
                adviceText,
                fetched: fetched || "",
                source: source || "",
                savedAt: new Date().toISOString(),
              },
            ]);
          }
        }
      } catch {
        setSavedList([]);
      }
    };
    load();
    window.addEventListener("km-advisories-updated", load);
    return () => window.removeEventListener("km-advisories-updated", load);
  }, [farm.id]);

  const activeEntry = savedList.find((x) => x.farmId === farm.id) || savedList[0];
  const shareText = buildShareText(farm, activeEntry, twin, t);

  async function copySummary(targetId: number, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback in restricted HTTP contexts.
    }
    setCopiedId(targetId);
    window.setTimeout(() => setCopiedId((prev) => (prev === targetId ? null : prev)), 2500);
  }

  async function shareNative(text: string) {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `KisanMitra · ${farm.name}`, text });
        return;
      } catch {
        // User cancelled or Web Share unsupported; fall through to copy.
      }
    }
    await copySummary(farm.id, text);
  }

  function downloadSummary(text: string) {
    try {
      const blob = new Blob([text + "\n"], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kisanmitra-advisory-${farm.id}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      void api(`/farms/${farm.id}/advisory-engagement`, { kind: "opened", channel: "download" }).catch(() => {});
    } catch {
      // Ignore blob download failures cleanly.
    }
  }

  const stageValue = twin?.crop_stage ? `${t(twin.crop_stage.crop)} · ${twin.crop_stage.stage}` : farm.irrigation;
  const waterValue = twin
    ? `${Math.round(twin.water_budget.estimated_demand_litres).toLocaleString()} L`
    : `${farm.area} ${t("acresUnit")}`;
  const sharePeople = farm.people || [];

  return (
    <section className="km-advisory-hub" aria-label={t("savedAdvisoriesTitle")}>
      {/* Vibrant flat visual insight tiles inspired by colorful achievement/card visuals */}
      <div className="km-visual-cards">
        <div className="km-visual-tile is-coral">
          <div className="km-visual-art" aria-hidden="true">
            <Award size={36} strokeWidth={2.2} />
          </div>
          <div className="km-visual-body">
            <small>{t("crop")}</small>
            <strong>{stageValue}</strong>
          </div>
        </div>
        <div className="km-visual-tile is-cobalt">
          <div className="km-visual-art" aria-hidden="true">
            <Coins size={36} strokeWidth={2.2} />
          </div>
          <div className="km-visual-body">
            <small>{t("waterBudget")}</small>
            <strong>{waterValue}</strong>
          </div>
        </div>
        <div className="km-visual-tile is-amber">
          <div className="km-visual-art" aria-hidden="true">
            <Gift size={36} strokeWidth={2.2} />
          </div>
          <div className="km-visual-body">
            <small>{t("savedAdvisoriesTitle")}</small>
            <strong>{savedList.length} {t("saved")}</strong>
          </div>
        </div>
      </div>

      <div className="km-share-box">
        <div className="km-share-head">
          <div>
            <h3>{t("savedAdvisoriesTitle")}</h3>
            {activeEntry ? (
              <p className="km-share-advice">{activeEntry.adviceText}</p>
            ) : (
              <p className="km-share-advice">{t("offline")}</p>
            )}
          </div>
          <div className="km-share-buttons">
            <button type="button" onClick={() => void shareNative(shareText)}>
              <Share2 size={15} /> {t("shareWithRecipients")}
            </button>
            <button type="button" className="secondary" onClick={() => void copySummary(farm.id, shareText)}>
              {copiedId === farm.id ? <Check size={15} /> : <Copy size={15} />}
              {copiedId === farm.id ? t("copiedAdvisory") : t("copyAdvisory")}
            </button>
            <button type="button" className="secondary" onClick={() => downloadSummary(shareText)}>
              <Download size={15} /> {t("downloadAdvisory")}
            </button>
            <a
              className="km-share-link-pill"
              href={`sms:?&body=${encodeURIComponent(shareText)}`}
            >
              <MessageCircle size={14} /> SMS
            </a>
            <a
              className="km-share-link-pill"
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Send size={14} /> WhatsApp
            </a>
          </div>
        </div>

        {sharePeople.length > 0 && (
          <div className="km-share-recipients">
            <FarmPeopleStrip people={sharePeople} t={t} />
            <div className="km-recipient-actions">
              {sharePeople
                .filter((p) => p.contact && /\d{6,}/.test(p.contact))
                .map((p, idx) => (
                  <a
                    key={`${p.name}-${idx}`}
                    className={`km-person-share-btn is-${p.role}`}
                    href={`sms:${p.contact}?&body=${encodeURIComponent(shareText)}`}
                  >
                    <PersonRoleIcon role={p.role} size={13} />
                    <span>{p.name} ({personRoleLabel(p.role, t)})</span>
                    <MessageCircle size={13} />
                  </a>
                ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
