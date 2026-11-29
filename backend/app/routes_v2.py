"""KisanMitra 2.0 extended endpoints: Farm Twin, Alerts, SSE, Surveillance, Rotation, Knowledge, Voice, Models."""

import asyncio
from contextlib import contextmanager
from .locales import Locale
from datetime import date, datetime, timezone
import json
import os
from pathlib import Path
import time
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, HttpUrl
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError

from . import intelligence
from .agronomy import CROP_CATALOG, estimate_crop_suitability, plan_crop_rotation
from .config import get_settings
from .db import (
    actions,
    advisory_events,
    calendar_revisions,
    cases,
    comprehension_responses,
    cycles,
    db,
    events,
    farm_alerts,
    farms,
    impact_ledger,
    knowledge_articles,
    notification_preferences,
    record_event,
    runs,
    sessions,
    soil_reports,
    users,
    water_logs,
)
from .knowledge import list_all_passages
from .onnx_vision import (
    SUPPORTED_CROPS,
    VERSION as VISION_VERSION,
    get_model_readiness,
    load_class_inventory,
)
from .security import current, digest
from .surveillance import cluster_observations
from .twin import build_farm_twin
from .voice import get_voice_status, parse_diary_intent, synthesize_speech, transcribe_audio


class WaterLogCreate(BaseModel):
    request_id: UUID
    litres: float = Field(gt=0, le=5_000_000)
    method: str = Field(default="drip", min_length=2, max_length=40)
    occurred: date
    source: Literal["farmer_reported", "voice_diary"] = "farmer_reported"
    note: str = Field(default="", max_length=500)


class ScenarioCompareRequest(BaseModel):
    area: float = Field(gt=0, le=100000)
    unit: Literal["acre", "ha", "m2"] = "acre"
    et0: float = Field(ge=0, le=50)
    kc: float = Field(ge=0, le=3)
    efficiency_a: float = Field(default=0.8, gt=0, le=1)
    efficiency_b: float = Field(default=0.8, gt=0, le=1)
    rain_a: float = Field(default=2.0, ge=0, le=1000)
    rain_b: float = Field(default=0.0, ge=0, le=1000)
    cost_per_1000l_inr: float = Field(default=0.0, ge=0, le=1000)


class PreferenceUpdate(BaseModel):
    weather_alerts: bool = True
    expert_alerts: bool = True
    activity_reminders: bool = True
    surveillance_alerts: bool = True
    surveillance_consent: bool = True
    preferred_locale: Locale = "en"


class CasePriorityUpdate(BaseModel):
    priority: Literal["normal", "high", "urgent"]


class CaseFollowUpRequest(BaseModel):
    message: str = Field(min_length=2, max_length=500)


class RotationRequest(BaseModel):
    current_crop: str = Field(min_length=2, max_length=40)
    soil_type: str = Field(default="Loam", min_length=2, max_length=60)
    season: Literal["kharif", "rabi", "summer", "late_kharif"] = "rabi"
    irrigation_available: bool = True


class SuitabilityRequest(BaseModel):
    crop: str = Field(min_length=2, max_length=40)
    soil_type: str = Field(default="Loam", min_length=2, max_length=60)
    ph: float | None = Field(default=None, ge=0, le=14)
    seasonal_rain_mm: float = Field(default=650, ge=0, le=5000)
    mean_temp_c: float = Field(default=27, ge=-5, le=55)


class KnowledgeCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    source_name: str = Field(min_length=2, max_length=120)
    source_url: HttpUrl
    crop: str = Field(default="*", max_length=40)
    region: str = Field(default="*", max_length=80)
    stage: str = Field(default="all", max_length=40)
    locale: Locale = "en"
    reviewed: date
    expires: date
    content: str = Field(min_length=10, max_length=2500)
    keywords: list[str] = Field(min_length=1, max_length=15)


class DiaryParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    locale: Locale = "en"


class VoiceSynthesizeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    language: Locale = "en"


class ActionCreateRequest(BaseModel):
    kind: str = Field(min_length=2, max_length=80)
    due: date
    stage: str = Field(default="custom", max_length=40)
    details: str = Field(default="", max_length=500)


class ActionUpdateRequest(BaseModel):
    due: date | None = None
    status: Literal["pending", "completed", "skipped", "cancelled"] | None = None
    status_reason: str = Field(default="", max_length=400)
    details: str | None = Field(default=None, max_length=500)


class AdvisoryEngagementRequest(BaseModel):
    kind: Literal["delivered", "opened", "audio_played"]
    channel: str = Field(default="workspace", max_length=32)
    locale: Locale = "en"


class ComprehensionRequest(BaseModel):
    understood: bool
    next_action_choice: str = Field(default="", max_length=120)
    needs_repeat: bool = False
    channel: Literal["text", "voice"] = "text"
    locale: Locale = "en"


class ImpactFeedbackRequest(BaseModel):
    period_label: str = Field(default="Current cycle", min_length=2, max_length=60)
    crop: str = Field(default="", max_length=40)
    area_acres: float = Field(default=1.0, gt=0, le=100000)
    baseline_water_litres: float = Field(default=0.0, ge=0, le=1e9)
    current_water_litres: float = Field(default=0.0, ge=0, le=1e9)
    baseline_fertilizer_inr: float = Field(default=0.0, ge=0, le=1e8)
    current_fertilizer_inr: float = Field(default=0.0, ge=0, le=1e8)
    baseline_pesticide_inr: float = Field(default=0.0, ge=0, le=1e8)
    current_pesticide_inr: float = Field(default=0.0, ge=0, le=1e8)
    risk_encountered: str = Field(default="", max_length=120)
    action_taken: str = Field(default="", max_length=200)
    observed_damage_pct: float = Field(default=0.0, ge=0, le=100)
    estimated_avoided_loss_inr: float = Field(default=0.0, ge=0, le=1e8)
    notes: str = Field(default="", max_length=500)


def mount_v2_routes(api, prefix: str, get_farm, role, scope, today_fn):
    r = APIRouter(prefix=prefix)

    @r.get("/public/models-summary")
    def public_models_summary():
        """Honest public summary of supported crops across vision screening and agronomy."""
        readiness = get_model_readiness()
        return {
            "vision_model": {
                "version": readiness["version"],
                "configured": readiness["configured"],
                "loaded": readiness["loaded"],
                "provider": readiness["provider"],
                "supported_crops": readiness["supported_crops"],
                "class_count": readiness["class_count"],
                "classes": readiness["labels"],
            },
            "crops": [
                {
                    "crop": name,
                    "scientific": info["scientific"],
                    "family": info["family"],
                    "category": info.get("category", "field"),
                    "vision_supported": info["vision_supported"],
                    "advisory_supported": True,
                    "duration_days": info["duration_days"],
                    "seasons": info["seasons"],
                    "ph_range": info.get("ph_range", [6.0, 7.5]),
                    "water_requirement_mm": info.get("water_requirement_mm"),
                    "fertilizer_npk": info.get("fertilizer_npk"),
                    "common_diseases": info.get("common_diseases", []),
                    "approach": info.get("approach"),
                    "irrigation_method": info.get("irrigation_method"),
                    "pest_management": info.get("pest_management"),
                    "nutrient_plan": info.get("nutrient_plan"),
                }
                for name, info in CROP_CATALOG.items()
            ],
        }

    @r.get("/public/weather-preview")
    def public_weather_preview(lat: float = 18.52, lon: float = 73.86):
        """Optional live Open-Meteo preview for the public website with provenance."""
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise HTTPException(422, "Invalid coordinates")
        data = intelligence.forecast(round(lat, 2), round(lon, 2))
        return {
            "label": "Representative Open-Meteo forecast (Maharashtra coordinates)",
            "lat": round(lat, 2),
            "lon": round(lon, 2),
            "source": data["source"],
            "fetched": data["fetched"],
            "status": data["status"],
            "days": data["days"][:3],
        }

    @r.get("/farms/{fid}/twin")
    def farm_twin(fid: int, u=Depends(current), s=Depends(db)):
        farm = get_farm(s, u, fid)
        return build_farm_twin(s, farm, today_fn())

    @r.post("/farms/{fid}/water-logs", status_code=201)
    def add_water_log(fid: int, data: WaterLogCreate, u=Depends(current), s=Depends(db)):
        role(u, "farmer")
        get_farm(s, u, fid)
        vals = data.model_dump(mode="json")
        vals["occurred"] = data.occurred
        try:
            wid = s.execute(
                water_logs.insert().values(farm_id=fid, created=int(time.time()), **vals)
            ).inserted_primary_key[0]
            record_event(s, fid, u, "irrigation_logged", wid)
            s.commit()
        except IntegrityError:
            s.rollback()
            saved = (
                s.execute(
                    select(water_logs).where(
                        water_logs.c.farm_id == fid,
                        water_logs.c.request_id == str(data.request_id),
                    )
                )
                .mappings()
                .first()
            )
            if not saved:
                raise HTTPException(409, "Conflicting water log")
            wid = saved["id"]
        return {"id": wid}

    @r.post("/farms/{fid}/scenarios/compare")
    def compare_scenarios(fid: int, data: ScenarioCompareRequest, u=Depends(current), s=Depends(db)):
        get_farm(s, u, fid)
        sc_a = intelligence.Scenario(
            area=data.area,
            unit=data.unit,
            et0=data.et0,
            kc=data.kc,
            rain=data.rain_a,
            efficiency=data.efficiency_a,
        ).calculate()
        sc_b = intelligence.Scenario(
            area=data.area,
            unit=data.unit,
            et0=data.et0,
            kc=data.kc,
            rain=data.rain_b,
            efficiency=data.efficiency_b,
        ).calculate()
        delta = sc_b["litres"] - sc_a["litres"]
        return {
            "scenario_a": {**sc_a, "rain": data.rain_a, "efficiency": data.efficiency_a, "est_cost_inr": round(sc_a["litres"] / 1000 * data.cost_per_1000l_inr, 2)},
            "scenario_b": {**sc_b, "rain": data.rain_b, "efficiency": data.efficiency_b, "est_cost_inr": round(sc_b["litres"] / 1000 * data.cost_per_1000l_inr, 2)},
            "difference_litres": delta,
            "assumptions": "Deterministic FAO-56 daily crop demand comparison; excludes deep percolation and soil storage carry-over.",
            "source": intelligence.FAO,
        }

    @r.get("/alerts")
    def list_alerts(u=Depends(current), s=Depends(db)):
        ids = scope(u)
        rows = (
            s.execute(
                select(farm_alerts)
                .where(farm_alerts.c.farm_id.in_(ids))
                .order_by(farm_alerts.c.created.desc())
                .limit(100)
            )
            .mappings()
            .all()
        )
        return [dict(row) for row in rows]

    @r.post("/alerts/{alid}/read")
    def mark_alert_read(alid: int, u=Depends(current), s=Depends(db)):
        ids = scope(u)
        changed = s.execute(
            update(farm_alerts)
            .where(farm_alerts.c.id == alid, farm_alerts.c.farm_id.in_(ids))
            .values(read=True)
        )
        if not changed.rowcount:
            raise HTTPException(404, "Alert unavailable")
        s.commit()
        return {"ok": True}

    @r.post("/calendar/revisions/{rev_id}/confirm")
    def confirm_revision(rev_id: int, u=Depends(current), s=Depends(db)):
        role(u, "farmer")
        ids = scope(u)
        rev = (
            s.execute(
                select(calendar_revisions).where(
                    calendar_revisions.c.id == rev_id,
                    calendar_revisions.c.farm_id.in_(ids),
                )
            )
            .mappings()
            .first()
        )
        if not rev:
            raise HTTPException(404, "Revision unavailable")
        s.execute(
            update(calendar_revisions)
            .where(calendar_revisions.c.id == rev_id)
            .values(confirmed=True)
        )
        s.execute(
            update(actions)
            .where(actions.c.id == rev["action_id"])
            .values(due=rev["updated_due"], status_reason=rev["reason"])
        )
        record_event(s, rev["farm_id"], u, "calendar_revision_confirmed", rev_id)
        s.commit()
        return {"ok": True}

    @r.post("/calendar/revisions/{rev_id}/reject")
    def reject_revision(rev_id: int, u=Depends(current), s=Depends(db)):
        role(u, "farmer")
        ids = scope(u)
        rev = (
            s.execute(
                select(calendar_revisions).where(
                    calendar_revisions.c.id == rev_id,
                    calendar_revisions.c.farm_id.in_(ids),
                )
            )
            .mappings()
            .first()
        )
        if not rev:
            raise HTTPException(404, "Revision unavailable")
        s.execute(delete(calendar_revisions).where(calendar_revisions.c.id == rev_id))
        record_event(s, rev["farm_id"], u, "calendar_revision_rejected", rev_id)
        s.commit()
        return {"ok": True}

    @r.post("/farms/{fid}/actions", status_code=201)
    def create_action(fid: int, data: ActionCreateRequest, u=Depends(current), s=Depends(db)):
        get_farm(s, u, fid)
        ident = s.execute(
            actions.insert().values(
                farm_id=fid,
                kind=data.kind.strip(),
                due=data.due,
                original_due=data.due,
                done=False,
                status="pending",
                status_reason="",
                source="farmer_custom" if u["role"] == "farmer" else u["name"],
                stage=data.stage.strip() or "custom",
                details=data.details.strip(),
            )
        ).inserted_primary_key[0]
        record_event(s, fid, u, "action_created", ident)
        s.commit()
        return {"id": ident}

    @r.patch("/actions/{aid}")
    def update_action(aid: int, data: ActionUpdateRequest, u=Depends(current), s=Depends(db)):
        ids = scope(u)
        row = (
            s.execute(select(actions).where(actions.c.id == aid, actions.c.farm_id.in_(ids)))
            .mappings()
            .first()
        )
        if not row:
            raise HTTPException(404, "Action unavailable")
        patch: dict[str, object] = {}
        if data.due is not None:
            patch["due"] = data.due
            if not row.get("original_due"):
                patch["original_due"] = row["due"]
        if data.status is not None:
            patch["status"] = data.status
            patch["done"] = data.status == "completed"
            if data.status == "completed":
                patch["completed_at"] = int(time.time())
        if data.status_reason:
            patch["status_reason"] = data.status_reason.strip()
        if data.details is not None:
            patch["details"] = data.details.strip()
        if not patch:
            return {"ok": True}
        s.execute(update(actions).where(actions.c.id == aid).values(**patch))
        record_event(s, row["farm_id"], u, "action_updated", aid)
        s.commit()
        return {"ok": True}

    @r.post("/farms/{fid}/advisory-engagement", status_code=201)
    def record_advisory_engagement(fid: int, data: AdvisoryEngagementRequest, u=Depends(current), s=Depends(db)):
        get_farm(s, u, fid)
        ident = s.execute(
            advisory_events.insert().values(
                farm_id=fid,
                user_id=u["id"],
                kind=data.kind,
                channel=data.channel,
                locale=data.locale,
                created=int(time.time()),
            )
        ).inserted_primary_key[0]
        s.commit()
        return {"id": ident}

    @r.post("/farms/{fid}/comprehension", status_code=201)
    def submit_comprehension(fid: int, data: ComprehensionRequest, u=Depends(current), s=Depends(db)):
        get_farm(s, u, fid)
        ident = s.execute(
            comprehension_responses.insert().values(
                farm_id=fid,
                user_id=u["id"],
                understood=data.understood,
                next_action_choice=data.next_action_choice.strip(),
                needs_repeat=data.needs_repeat,
                channel=data.channel,
                locale=data.locale,
                created=int(time.time()),
            )
        ).inserted_primary_key[0]
        record_event(s, fid, u, "comprehension_recorded", ident)
        s.commit()
        return {"id": ident}

    @r.post("/farms/{fid}/impact-feedback", status_code=201)
    def submit_impact_feedback(fid: int, data: ImpactFeedbackRequest, u=Depends(current), s=Depends(db)):
        get_farm(s, u, fid)
        now_ts = int(time.time())
        created_ids: list[int] = []
        base_cost = data.baseline_fertilizer_inr + data.baseline_pesticide_inr
        curr_cost = data.current_fertilizer_inr + data.current_pesticide_inr
        if base_cost > 0:
            saved_inr = round(base_cost - curr_cost, 2)
            created_ids.append(
                s.execute(
                    impact_ledger.insert().values(
                        farm_id=fid,
                        category="input_savings",
                        classification="self_reported",
                        value=saved_inr,
                        unit="INR",
                        methodology=f"Self-reported cost delta over {data.period_label} ({data.area_acres} ac)",
                        evidence={
                            "period": data.period_label,
                            "crop": data.crop,
                            "area_acres": data.area_acres,
                            "baseline_inr": base_cost,
                            "current_inr": curr_cost,
                            "notes": data.notes,
                        },
                        created=now_ts,
                    )
                ).inserted_primary_key[0]
            )
        if data.baseline_water_litres > 0:
            saved_l = round(data.baseline_water_litres - data.current_water_litres, 1)
            created_ids.append(
                s.execute(
                    impact_ledger.insert().values(
                        farm_id=fid,
                        category="water_savings",
                        classification="self_reported",
                        value=saved_l,
                        unit="L",
                        methodology=f"Self-reported water volume delta over {data.period_label} ({data.area_acres} ac)",
                        evidence={
                            "period": data.period_label,
                            "crop": data.crop,
                            "area_acres": data.area_acres,
                            "baseline_litres": data.baseline_water_litres,
                            "current_litres": data.current_water_litres,
                        },
                        created=now_ts,
                    )
                ).inserted_primary_key[0]
            )
        if data.estimated_avoided_loss_inr > 0 or data.observed_damage_pct > 0 or data.risk_encountered:
            created_ids.append(
                s.execute(
                    impact_ledger.insert().values(
                        farm_id=fid,
                        category="avoided_loss",
                        classification="self_reported",
                        value=round(data.estimated_avoided_loss_inr, 2),
                        unit="INR",
                        methodology="Self-reported avoided crop loss estimate separated from observed damage %",
                        evidence={
                            "period": data.period_label,
                            "crop": data.crop,
                            "risk_encountered": data.risk_encountered,
                            "action_taken": data.action_taken,
                            "observed_damage_pct": data.observed_damage_pct,
                            "notes": data.notes,
                        },
                        created=now_ts,
                    )
                ).inserted_primary_key[0]
            )
        record_event(s, fid, u, "impact_feedback", created_ids[0] if created_ids else fid)
        s.commit()
        return {"ids": created_ids, "classification": "self_reported"}

    @r.get("/preferences")
    def get_preferences(u=Depends(current), s=Depends(db)):
        row = (
            s.execute(
                select(notification_preferences).where(notification_preferences.c.user_id == u["id"])
            )
            .mappings()
            .first()
        )
        if not row:
            return {
                "user_id": u["id"],
                "weather_alerts": True,
                "expert_alerts": True,
                "activity_reminders": True,
                "surveillance_alerts": True,
                "surveillance_consent": True,
                "preferred_locale": "en",
            }
        return dict(row)

    @r.put("/preferences")
    def put_preferences(data: PreferenceUpdate, u=Depends(current), s=Depends(db)):
        existing = s.execute(
            select(notification_preferences.c.user_id).where(notification_preferences.c.user_id == u["id"])
        ).first()
        if existing:
            s.execute(
                update(notification_preferences)
                .where(notification_preferences.c.user_id == u["id"])
                .values(**data.model_dump())
            )
        else:
            s.execute(
                notification_preferences.insert().values(user_id=u["id"], **data.model_dump())
            )
        s.commit()
        return {"ok": True, **data.model_dump()}

    @contextmanager
    def _short_db(request: Request):
        provider = request.app.dependency_overrides.get(db, db)
        gen = provider()
        session = next(gen)
        try:
            yield session
        finally:
            try:
                next(gen)
            except StopIteration:
                pass
            else:
                gen.close()

    @r.get("/events/stream")
    async def stream_events(request: Request, max_ticks: int = 24):
        """Authenticated Server-Sent Events stream scoped to the current user's farms/org."""
        with _short_db(request) as s:
            user = current(request, s)
            ids = scope(user)
            bounded_ticks = max(1, min(60, max_ticks))
            last_id = (
                s.scalar(select(events.c.id).where(events.c.farm_id.in_(ids)).order_by(events.c.id.desc()).limit(1))
                or 0
            )

        async def event_generator():
            nonlocal last_id
            yield f"event: connected\ndata: {json.dumps({'last_event_id': last_id})}\n\n"
            ticks = 0
            while ticks < bounded_ticks:
                if await request.is_disconnected():
                    break
                with _short_db(request) as s:
                    new_rows = (
                        s.execute(
                            select(events)
                            .where(events.c.farm_id.in_(ids), events.c.id > last_id)
                            .order_by(events.c.id.asc())
                            .limit(50)
                        )
                        .mappings()
                        .all()
                    )
                for row in new_rows:
                    last_id = row["id"]
                    yield f"id: {last_id}\nevent: farm_event\ndata: {json.dumps(dict(row))}\n\n"
                if not new_rows:
                    yield ": heartbeat\n\n"
                ticks += 1
                if ticks < bounded_ticks:
                    await asyncio.sleep(2.5)

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    @r.get("/surveillance")
    def regional_surveillance(eps_km: float = 25.0, min_samples: int = 2, u=Depends(current), s=Depends(db)):
        role(u, "expert")
        if not (1.0 <= eps_km <= 500.0 and 2 <= min_samples <= 50):
            raise HTTPException(422, "Invalid clustering parameters")
        ids = scope(u)
        rows = (
            s.execute(
                select(
                    cases.c.id,
                    cases.c.farm_id,
                    cases.c.screening,
                    cases.c.reply,
                    cases.c.created,
                    farms.c.lat,
                    farms.c.lon,
                    farms.c.district,
                    farms.c.owner,
                    cycles.c.crop,
                )
                .join(farms, cases.c.farm_id == farms.c.id)
                .join(cycles, cases.c.cycle_id == cycles.c.id)
                .where(cases.c.farm_id.in_(ids))
                .order_by(cases.c.id.desc())
                .limit(500)
            )
            .mappings()
            .all()
        )
        consent_map = {
            row["user_id"]: row["surveillance_consent"]
            for row in s.execute(select(notification_preferences)).mappings()
        }
        eligible = [
            dict(row)
            for row in rows
            if row["lat"] is not None
            and row["lon"] is not None
            and consent_map.get(row["owner"], True)
        ]
        return cluster_observations(eligible, eps_km=eps_km, min_samples=min_samples)

    @r.post("/cases/{cid}/priority")
    def set_case_priority(cid: int, data: CasePriorityUpdate, u=Depends(current), s=Depends(db)):
        role(u, "expert")
        changed = s.execute(
            update(cases)
            .where(cases.c.farm_id.in_(scope(u)), cases.c.id == cid)
            .values(priority=data.priority)
        )
        if not changed.rowcount:
            raise HTTPException(404, "Case unavailable")
        s.commit()
        return {"ok": True, "priority": data.priority}

    @r.post("/cases/{cid}/request-info")
    def request_case_info(cid: int, data: CaseFollowUpRequest, u=Depends(current), s=Depends(db)):
        role(u, "expert")
        row = (
            s.execute(
                select(cases.c.id, cases.c.farm_id).where(
                    cases.c.farm_id.in_(scope(u)), cases.c.id == cid
                )
            )
            .mappings()
            .first()
        )
        if not row:
            raise HTTPException(404, "Case unavailable")
        s.execute(update(cases).where(cases.c.id == cid).values(follow_up_requested=True))
        s.execute(
            farm_alerts.insert().values(
                farm_id=row["farm_id"],
                kind="missing_observation",
                severity="info",
                dedup_key=f"followup:{cid}:{int(time.time())}",
                title="Expert requested follow-up photo",
                message=data.message,
                payload={"case_id": cid, "reviewer": u["name"]},
                read=False,
                created=int(time.time()),
            )
        )
        record_event(s, row["farm_id"], u, "follow_up_requested", cid)
        s.commit()
        return {"ok": True}

    @r.post("/rotation/plan")
    def rotation_plan(data: RotationRequest, u=Depends(current)):
        return plan_crop_rotation(
            data.current_crop, data.soil_type, data.season, data.irrigation_available
        )

    @r.post("/suitability/estimate")
    def suitability_estimate(data: SuitabilityRequest, u=Depends(current)):
        return estimate_crop_suitability(
            data.crop, data.soil_type, data.ph, data.seasonal_rain_mm, data.mean_temp_c
        )

    @r.get("/knowledge")
    def get_knowledge(crop: str = "", locale: str = "", u=Depends(current), s=Depends(db)):
        return {"items": list_all_passages(s=s, org=u["org"], crop=crop, locale=locale)}

    @r.post("/knowledge", status_code=201)
    def create_knowledge(data: KnowledgeCreate, u=Depends(current), s=Depends(db)):
        role(u, "expert")
        ident = s.execute(
            knowledge_articles.insert().values(
                org=u["org"],
                title=data.title,
                source_name=data.source_name,
                source_url=str(data.source_url),
                crop=data.crop.lower(),
                region=data.region,
                stage=data.stage,
                locale=data.locale,
                reviewed=data.reviewed,
                expires=data.expires,
                approved=True,
                content=data.content,
                keywords=data.keywords,
                created=int(time.time()),
            )
        ).inserted_primary_key[0]
        s.commit()
        return {"id": ident}

    @r.get("/models")
    def model_registry(u=Depends(current)):
        readiness = get_model_readiness()
        return {
            "models": [
                {
                    "name": "ConCaPlant MobileNetV3 Screening Graph",
                    "version": readiness["version"],
                    "architecture": "MobileNetV3 ONNX",
                    "status": "active_pilot" if readiness["loaded"] else ("configured_unloaded" if readiness["configured"] else "unconfigured"),
                    "loaded": readiness["loaded"],
                    "provider": readiness["provider"],
                    "input_shape": readiness["input_shape"],
                    "supported_crops": readiness["supported_crops"],
                    "class_count": readiness["class_count"],
                    "labels": readiness["labels"],
                    "training_datasets": ["PlantVillage (CC BY-SA 3.0)"],
                    "calibration_status": "Softmax temperature=1.0, confidence gate >= 0.85; independent Maharashtra field validation pending.",
                    "known_limitations": "Trained on laboratory leaf backgrounds; non-tomato/potato/pepper crops return unsupported_crop; all uploads escalate to expert review.",
                },
                {
                    "name": "FAO-56 Deterministic Crop Evapotranspiration",
                    "version": "FAO-56-v1",
                    "architecture": "Deterministic Python",
                    "status": "active",
                    "supported_crops": list(CROP_CATALOG.keys()),
                    "calibration_status": "Standard FAO-56 coefficients",
                    "known_limitations": "Assumes uniform application efficiency and ignores unmeasured deep percolation.",
                },
            ]
        }

    @r.get("/impact")
    def impact_analytics(u=Depends(current), s=Depends(db)):
        ids = scope(u)
        today_d = today_fn()
        farm_rows = s.execute(select(farms).where(farms.c.id.in_(ids))).mappings().all()
        eligible_farmers = {int(f["owner"]) for f in farm_rows}
        action_rows = s.execute(select(actions).where(actions.c.farm_id.in_(ids))).mappings().all()
        case_rows = (
            s.execute(
                select(
                    cases.c.id,
                    cases.c.reply,
                    cases.c.read,
                    cases.c.created,
                    cases.c.validation_status,
                    cases.c.reviewed_at,
                ).where(cases.c.farm_id.in_(ids))
            )
            .mappings()
            .all()
        )
        water_rows = s.execute(select(water_logs).where(water_logs.c.farm_id.in_(ids))).mappings().all()
        ledger_rows = s.execute(select(impact_ledger).where(impact_ledger.c.farm_id.in_(ids))).mappings().all()
        adv_rows = s.execute(select(advisory_events).where(advisory_events.c.farm_id.in_(ids))).mappings().all()
        comp_rows = s.execute(select(comprehension_responses).where(comprehension_responses.c.farm_id.in_(ids))).mappings().all()

        total_actions = len(action_rows)
        completed_actions = sum(1 for a in action_rows if a["done"])
        reviewed_cases = sum(1 for c in case_rows if c["reply"] is not None)
        read_replies = sum(1 for c in case_rows if c["read"])

        # A. Advisory reach (deduplicated unique farmers)
        reached_farmers = {int(row["user_id"]) for row in adv_rows}
        delivered_n = sum(1 for row in adv_rows if row["kind"] == "delivered")
        opened_n = sum(1 for row in adv_rows if row["kind"] == "opened")
        audio_n = sum(1 for row in adv_rows if row["kind"] == "audio_played")

        # B. Farmer comprehension
        comp_total = len(comp_rows)
        comp_ok = sum(1 for row in comp_rows if row["understood"])
        comp_repeat = sum(1 for row in comp_rows if row["needs_repeat"])

        # C. Timely agricultural actions (due <= today, excluding cancelled/skipped)
        cancelled_n = sum(1 for a in action_rows if (a.get("status") or "") in ("cancelled", "skipped"))
        eligible_due = [
            a
            for a in action_rows
            if a["due"] <= today_d and (a.get("status") or "") not in ("cancelled", "skipped")
        ]
        on_time_completed = 0
        for a in eligible_due:
            if a["done"]:
                comp_ts = a.get("completed_at")
                if comp_ts is None:
                    on_time_completed += 1
                else:
                    comp_d = datetime.fromtimestamp(int(comp_ts), tz=timezone.utc).date()
                    if comp_d <= a["due"]:
                        on_time_completed += 1
        overdue_n = sum(1 for a in eligible_due if not a["done"])

        # D & E. Self-reported input savings and avoided losses
        input_rows = [r for r in ledger_rows if r["category"] == "input_savings"]
        water_sav_rows = [r for r in ledger_rows if r["category"] == "water_savings"]
        loss_rows = [r for r in ledger_rows if r["category"] == "avoided_loss"]

        base_inr = sum(float((r["evidence"] or {}).get("baseline_inr", 0)) for r in input_rows)
        curr_inr = sum(float((r["evidence"] or {}).get("current_inr", 0)) for r in input_rows)
        input_sav_pct = round((base_inr - curr_inr) / base_inr * 100, 1) if base_inr > 0 else 0.0

        base_w = sum(float((r["evidence"] or {}).get("baseline_litres", 0)) for r in water_sav_rows)
        curr_w = sum(float((r["evidence"] or {}).get("current_litres", 0)) for r in water_sav_rows)
        water_sav_pct = round((base_w - curr_w) / base_w * 100, 1) if base_w > 0 else 0.0

        dmg_vals = [float((r["evidence"] or {}).get("observed_damage_pct", 0)) for r in loss_rows]
        avoided_inr = round(sum(float(r["value"] or 0) for r in loss_rows), 2)

        # F. Expert validation ledger
        completed_reviews = [c for c in case_rows if c["reply"] is not None]
        accepted_n = sum(1 for c in completed_reviews if (c.get("validation_status") or "accepted") == "accepted")
        corrected_n = sum(1 for c in completed_reviews if c.get("validation_status") == "corrected")
        rejected_n = sum(1 for c in completed_reviews if c.get("validation_status") == "rejected")
        review_durations_h = [
            max(0.0, (int(c["reviewed_at"]) - int(c["created"])) / 3600.0)
            for c in completed_reviews
            if c.get("reviewed_at") and c.get("created")
        ]

        return {
            "scope_org": u["org"],
            "demo_scope": str(u["org"]).startswith("Demo-"),
            "measured_counts": {
                "registered_farms": len(farm_rows),
                "monitored_area_acres": round(sum(float(f["area"] or 0) for f in farm_rows), 2),
                "total_activities": total_actions,
                "completed_activities": completed_actions,
                "completion_rate_pct": round(completed_actions / total_actions * 100, 1) if total_actions else 0.0,
                "total_observations": len(case_rows),
                "expert_reviewed_cases": reviewed_cases,
                "farmer_acknowledged_replies": read_replies,
                "recorded_irrigation_events": len(water_rows),
                "recorded_irrigation_litres": round(sum(float(w["litres"]) for w in water_rows), 1),
            },
            "ps03_metrics": {
                "advisory_reach": {
                    "unique_farmers_reached": len(reached_farmers),
                    "total_eligible_farmers": len(eligible_farmers),
                    "reach_pct": round(len(reached_farmers) / len(eligible_farmers) * 100, 1) if eligible_farmers else 0.0,
                    "advisories_delivered": delivered_n,
                    "advisories_opened": opened_n,
                    "audio_played": audio_n,
                },
                "comprehension": {
                    "response_count": comp_total,
                    "understood_count": comp_ok,
                    "needs_repeat_count": comp_repeat,
                    "comprehension_rate_pct": round(comp_ok / comp_total * 100, 1) if comp_total else 0.0,
                    "bias_notice": "Farmer comprehension surveys carry self-selection and courtesy response bias.",
                },
                "timely_actions": {
                    "eligible_due_count": len(eligible_due),
                    "on_time_completed": on_time_completed,
                    "overdue_or_missed": overdue_n,
                    "cancelled_or_skipped": cancelled_n,
                    "timely_action_rate_pct": round(on_time_completed / len(eligible_due) * 100, 1) if eligible_due else 0.0,
                },
                "input_savings": {
                    "sample_count": len(input_rows) + len(water_sav_rows),
                    "baseline_input_inr": round(base_inr, 2),
                    "current_input_inr": round(curr_inr, 2),
                    "input_savings_pct": input_sav_pct,
                    "baseline_water_litres": round(base_w, 1),
                    "current_water_litres": round(curr_w, 1),
                    "water_savings_pct": water_sav_pct,
                    "classification": "self_reported",
                },
                "avoided_losses": {
                    "report_count": len(loss_rows),
                    "mean_observed_damage_pct": round(sum(dmg_vals) / len(dmg_vals), 1) if dmg_vals else 0.0,
                    "total_self_reported_avoided_loss_inr": avoided_inr,
                    "classification": "self_reported",
                },
                "expert_validation": {
                    "total_completed_reviews": len(completed_reviews),
                    "accepted_count": accepted_n,
                    "corrected_count": corrected_n,
                    "rejected_count": rejected_n,
                    "acceptance_rate_pct": round(accepted_n / len(completed_reviews) * 100, 1) if completed_reviews else 0.0,
                    "avg_review_time_hours": round(sum(review_durations_h) / len(review_durations_h), 2) if review_durations_h else 0.0,
                },
            },
            "ledger_entries": [dict(r) for r in ledger_rows],
            "methodology_notice": (
                "Demo organization metrics are synthetic demo telemetry."
                if str(u["org"]).startswith("Demo-")
                else "All figures derive directly from persisted database records. Self-reported savings and avoided losses are separated from measured field counts."
            ),
        }

    @r.get("/voice/status")
    def voice_status(language: Locale = "en", u=Depends(current)):
        return get_voice_status(language)

    @r.post("/voice/parse-diary")
    def voice_parse_diary(data: DiaryParseRequest, u=Depends(current)):
        return parse_diary_intent(data.text, data.locale)

    @r.post("/voice/transcribe")
    def voice_transcribe(
        audio: UploadFile = File(),
        language: Locale = Form("mr"),
        u=Depends(current),
    ):
        raw = audio.file.read(5 * 1024**2 + 1)
        if len(raw) > 5 * 1024**2:
            raise HTTPException(413, "Audio exceeds 5 MB")
        return transcribe_audio(raw, language)

    @r.post("/voice/synthesize")
    def voice_synthesize(data: VoiceSynthesizeRequest, u=Depends(current)):
        return synthesize_speech(data.text, data.language)

    api.include_router(r)
