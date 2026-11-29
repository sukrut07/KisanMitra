"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, TrendingUp } from "lucide-react";
import { api, type Farm } from "../../app/types";
import type { Submit, Translate } from "../../app/panels";
import { SectionCard } from "../ui/WorkspacePrimitives";

export function FeedbackImpactPanel({
  farm,
  locale,
  t,
  update,
}: {
  farm: Farm;
  locale: string;
  t: Translate;
  update: Submit;
}) {
  const [understood, setUnderstood] = useState(true);
  const [needsRepeat, setNeedsRepeat] = useState(false);
  const [nextAction, setNextAction] = useState("");
  const [compSaved, setCompSaved] = useState(false);
  const [impactSaved, setImpactSaved] = useState(false);

  return (
    <div className="columns km-ps03-feedback-grid">
      <SectionCard title={t("comprehensionTitle")} eyebrow={farm.name}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void update(async () => {
              await api(`/farms/${farm.id}/comprehension`, {
                understood,
                next_action_choice: nextAction,
                needs_repeat: needsRepeat,
                channel: "text",
                locale,
              });
              setCompSaved(true);
            });
          }}
        >
          <p className="km-card-subtitle">{t("didUnderstand")}</p>
          <div className="buttons">
            <button
              type="button"
              className={understood && !needsRepeat ? "" : "secondary"}
              onClick={() => {
                setUnderstood(true);
                setNeedsRepeat(false);
              }}
            >
              <CheckCircle2 size={15} /> {t("yesUnderstand")}
            </button>
            <button
              type="button"
              className={!understood || needsRepeat ? "" : "secondary"}
              onClick={() => {
                setUnderstood(false);
                setNeedsRepeat(true);
              }}
            >
              <ClipboardCheck size={15} /> {t("needSimpler")}
            </button>
          </div>
          <label>
            {t("nextActionQuestion")}
            <input
              type="text"
              value={nextAction}
              maxLength={120}
              onChange={(e) => setNextAction(e.target.value)}
            />
          </label>
          <div className="buttons">
            <button type="submit">{compSaved ? t("feedbackRecorded") : t("submitFeedback")}</button>
          </div>
        </form>
      </SectionCard>

      <SectionCard title={t("inputSavingsTitle")} subtitle={t("selfReportedNotice")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const num = (k: string) => Math.max(0, Number(fd.get(k) || 0));
            void update(async () => {
              await api(`/farms/${farm.id}/impact-feedback`, {
                period_label: "Current cycle",
                crop: "",
                area_acres: farm.area || 1,
                baseline_water_litres: num("baseWater"),
                current_water_litres: num("currWater"),
                baseline_fertilizer_inr: num("baseFert"),
                current_fertilizer_inr: num("currFert"),
                baseline_pesticide_inr: num("basePest"),
                current_pesticide_inr: num("currPest"),
                observed_damage_pct: Math.min(100, num("damagePct")),
                estimated_avoided_loss_inr: num("avoidedInr"),
              });
              setImpactSaved(true);
            });
          }}
        >
          <div className="gridform">
            <label>
              {t("baselineWater")} <input name="baseWater" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              {t("currentWater")} <input name="currWater" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              {t("baselineFertCost")} <input name="baseFert" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              {t("currentFertCost")} <input name="currFert" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              {t("baselinePestCost")} <input name="basePest" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              {t("currentPestCost")} <input name="currPest" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              {t("observedDamagePct")} <input name="damagePct" type="number" min="0" max="100" step="any" defaultValue="0" />
            </label>
            <label>
              {t("estimatedAvoidedLoss")} <input name="avoidedInr" type="number" min="0" step="any" defaultValue="0" />
            </label>
          </div>
          <div className="buttons">
            <button type="submit">
              <TrendingUp size={15} /> {impactSaved ? t("feedbackRecorded") : t("submitFeedback")}
            </button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}
