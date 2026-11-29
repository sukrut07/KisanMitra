"""Farm Digital Twin state aggregation and deterministic water budget calculator."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import select

from .agronomy import FAO_SOURCE, compute_crop_stage
from .db import (
    actions,
    calendar_revisions,
    cases,
    cycles,
    events,
    farm_alerts,
    field_notes,
    snapshots,
    soil_reports,
    water_logs,
)


def build_farm_twin(s, farm: dict[str, Any], today_date: date) -> dict[str, Any]:
    """Assemble the unified Farm Digital Twin state for a single authorized farm."""
    fid = farm["id"]

    active_cycle = (
        s.execute(select(cycles).where(cycles.c.farm_id == fid).order_by(cycles.c.id.desc()).limit(1))
        .mappings()
        .first()
    )
    cycle_dict = dict(active_cycle) if active_cycle else None
    stage_info = (
        compute_crop_stage(cycle_dict["crop"], cycle_dict["sown"], today_date)
        if cycle_dict
        else None
    )

    latest_snapshot = (
        s.execute(select(snapshots).where(snapshots.c.farm_id == fid).order_by(snapshots.c.fetched.desc()).limit(1))
        .mappings()
        .first()
    )
    weather_summary = None
    estimated_demand_7d_litres = 0
    if latest_snapshot:
        fc = latest_snapshot["forecast"]
        days = fc.get("days", [])
        kc = stage_info["kc"] if stage_info else 1.0
        area_m2 = float(farm["area"]) * 4046.8564224
        eff = 0.85 if "drip" in str(farm.get("irrigation", "")).lower() else 0.70
        for d in days[:7]:
            deficit = max(0.0, float(d.get("et0", 0.0)) * kc - float(d.get("rain", 0.0)) * 0.8)
            estimated_demand_7d_litres += round(area_m2 * deficit / eff)
        weather_summary = {
            "fetched": fc.get("fetched"),
            "source": fc.get("source"),
            "days": days[:7],
            "note": "Modeled gridded forecast from Open-Meteo (not an on-farm sensor).",
        }

    latest_soil = (
        s.execute(
            select(*(c for c in soil_reports.c if c.name != "document"))
            .where(soil_reports.c.farm_id == fid, soil_reports.c.confirmed.is_(True))
            .order_by(soil_reports.c.measured.desc(), soil_reports.c.id.desc())
            .limit(1)
        )
        .mappings()
        .first()
    )

    seven_days_ago = today_date - timedelta(days=7)
    recent_water_rows = (
        s.execute(
            select(water_logs)
            .where(water_logs.c.farm_id == fid, water_logs.c.occurred >= seven_days_ago)
            .order_by(water_logs.c.occurred.desc())
        )
        .mappings()
        .all()
    )
    applied_7d_litres = round(sum(float(r["litres"]) for r in recent_water_rows))

    irrigation_notes = (
        s.execute(
            select(field_notes)
            .where(field_notes.c.farm_id == fid, field_notes.c.kind == "irrigation")
            .order_by(field_notes.c.occurred.desc())
            .limit(5)
        )
        .mappings()
        .all()
    )

    farm_actions = (
        s.execute(select(actions).where(actions.c.farm_id == fid).order_by(actions.c.due))
        .mappings()
        .all()
    )
    revisions = (
        s.execute(select(calendar_revisions).where(calendar_revisions.c.farm_id == fid).order_by(calendar_revisions.c.id.desc()).limit(10))
        .mappings()
        .all()
    )

    farm_cases = (
        s.execute(
            select(*(c for c in cases.c if c.name != "image"))
            .where(cases.c.farm_id == fid)
            .order_by(cases.c.id.desc())
            .limit(10)
        )
        .mappings()
        .all()
    )

    active_alerts = (
        s.execute(
            select(farm_alerts)
            .where(farm_alerts.c.farm_id == fid)
            .order_by(farm_alerts.c.created.desc())
            .limit(15)
        )
        .mappings()
        .all()
    )

    recent_events = (
        s.execute(
            select(events).where(events.c.farm_id == fid).order_by(events.c.id.desc()).limit(25)
        )
        .mappings()
        .all()
    )

    return {
        "farm": dict(farm),
        "active_cycle": {
            **cycle_dict,
            "sown": cycle_dict["sown"].isoformat(),
        }
        if cycle_dict
        else None,
        "crop_stage": stage_info,
        "weather": weather_summary,
        "soil_profile": {
            "declared_type": farm["soil"],
            "confirmed_report": {
                "id": latest_soil["id"],
                "source": latest_soil["source"],
                "measured": latest_soil["measured"].isoformat() if latest_soil["measured"] else None,
                "values": latest_soil["values"],
            }
            if latest_soil
            else None,
        },
        "water_budget": {
            "window_days": 7,
            "estimated_demand_litres": estimated_demand_7d_litres,
            "recorded_irrigation_litres": applied_7d_litres,
            "balance_litres": applied_7d_litres - estimated_demand_7d_litres,
            "assumptions": {
                "efficiency": 0.85 if "drip" in str(farm.get("irrigation", "")).lower() else 0.70,
                "effective_rainfall_factor": 0.8,
                "source": FAO_SOURCE,
            },
            "recent_logs": [
                {**dict(r), "occurred": r["occurred"].isoformat()} for r in recent_water_rows
            ],
            "irrigation_diary_count": len(irrigation_notes),
        },
        "calendar": {
            "actions": [
                {**dict(a), "due": a["due"].isoformat() if a["due"] else None} for a in farm_actions
            ],
            "revisions": [
                {
                    **dict(rev),
                    "original_due": rev["original_due"].isoformat(),
                    "updated_due": rev["updated_due"].isoformat(),
                }
                for rev in revisions
            ],
        },
        "observations": [dict(c) for c in farm_cases],
        "alerts": [dict(al) for al in active_alerts],
        "events": [dict(ev) for ev in recent_events],
    }
