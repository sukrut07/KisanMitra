import os
import secrets
from datetime import date, datetime
import time
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select, update, text

from . import intelligence
from .agents import run_farm_agent
from .agronomy import generate_stage_calendar, reassess_calendar_for_weather, upsert_alert
from .assistant import Question
from .db import (
    actions,
    calendar_revisions,
    case_photos,
    cases,
    cycles,
    db,
    events,
    farm_alerts,
    farms,
    field_notes,
    record_event,
    runs,
    snapshots,
    soil_reports,
    users,
)
from .records import connect
from .routes_v2 import mount_v2_routes
from .config import get_settings
from .security import Account, add_account, issue, Name, current, router

from contextlib import asynccontextmanager


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    from sqlalchemy import inspect
    from .db import engine, is_sqlite, metadata
    s = get_settings()
    if (s.demo_mode and is_sqlite) or (os.getenv("VERCEL") == "1" and is_sqlite):
        metadata.create_all(engine, checkfirst=True)
        insp = inspect(engine)
        alter_stmts = {
            "farms": [("people", "ALTER TABLE farms ADD COLUMN people JSON")],
            "cases": [
                ("validation_status", "ALTER TABLE cases ADD COLUMN validation_status VARCHAR(24)"),
                ("validation_notes", "ALTER TABLE cases ADD COLUMN validation_notes TEXT"),
                ("supporting_sources", "ALTER TABLE cases ADD COLUMN supporting_sources TEXT"),
                ("reviewed_at", "ALTER TABLE cases ADD COLUMN reviewed_at INTEGER"),
            ],
            "actions": [
                ("original_due", "ALTER TABLE actions ADD COLUMN original_due DATE"),
                ("status", "ALTER TABLE actions ADD COLUMN status VARCHAR(24) DEFAULT 'pending'"),
                ("status_reason", "ALTER TABLE actions ADD COLUMN status_reason TEXT DEFAULT ''"),
                ("completed_at", "ALTER TABLE actions ADD COLUMN completed_at INTEGER"),
            ],
        }
        for table_name, cols_ddl in alter_stmts.items():
            existing = {c["name"] for c in insp.get_columns(table_name)}
            with engine.begin() as conn:
                for col_name, ddl in cols_ddl:
                    if col_name not in existing:
                        conn.execute(text(ddl))
    yield


api = FastAPI(title="KisanMitra", version="2.0", lifespan=_lifespan)
P = "/api/v1"
api.include_router(router)


class Planting(BaseModel):
    crop: Literal["tomato", "onion", "soybean", "potato", "pepper", "wheat", "rice", "maize"]
    variety: str = Field(default="", max_length=80)
    sown: date


class FarmPerson(BaseModel):
    name: Name
    role: Literal["farmer", "family", "extension"] = "farmer"
    contact: str = Field(default="", max_length=60)


class Farm(Planting):
    name: Name
    district: Name
    area: float = Field(gt=0, le=100000, description="Acres")
    soil: Name
    irrigation: Name
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    people: list[FarmPerson] = Field(default_factory=list, max_length=12)


class Review(BaseModel):
    reply: str = Field(min_length=2, max_length=4000, pattern=r"\S")
    verdict: Literal["accepted", "corrected", "rejected"] = "accepted"
    validation_notes: str = Field(default="", max_length=1000)
    supporting_sources: str = Field(default="", max_length=500)


def scope(u):
    q = select(farms.c.id).join(users).where(users.c.org == u["org"])
    return q.where(farms.c.owner == u["id"]) if u["role"] == "farmer" else q


def role(u, required):
    if u["role"] != required:
        raise HTTPException(403, "Account role cannot perform this operation")


def get_farm(s, u, fid):
    row = (
        s.execute(select(farms).where(farms.c.id == fid, farms.c.id.in_(scope(u))))
        .mappings()
        .first()
    )
    if not row:
        raise HTTPException(404, "Farm unavailable")
    return row


def plant(s, fid, data):
    ident = s.execute(
        cycles.insert().values(
            farm_id=fid, crop=data.crop, variety=data.variety, sown=data.sown
        )
    ).inserted_primary_key[0]
    generate_stage_calendar(s, fid, data.crop, data.sown, today())
    return ident


def today():
    return datetime.now(ZoneInfo("Asia/Kolkata")).date()


@api.get(P + "/health")
def health(s=Depends(db)):
    s.execute(text("SELECT 1"))
    return {"status": "ok"}


@api.get(P + "/demo/status")
def demo_status():
    return {"enabled": get_settings().demo_mode}


class DemoPreviewRequest(BaseModel):
    workspace: Literal["farmer", "expert"] = "farmer"


def _seed_demo_workspace(s, response: Response, workspace: Literal["farmer", "expert"], demo_cookies: bool):
    org = "Demo-" + secrets.token_hex(16)
    selected_id = None
    for role_name in ("farmer", "expert"):
        account = Account(name=f"{org}-{role_name}", password=secrets.token_urlsafe(32))
        ident = add_account(s, account, role_name, org, commit=False)
        if demo_cookies:
            issue(s, ident, response, cookie="km_demo_" + role_name, commit=False)
        elif role_name == workspace:
            selected_id = ident
        if role_name == "farmer":
            for fname, fdist, fcrop, flat, flon in [
                ("Demo · Pune", "Pune", "tomato", 18.52, 73.86),
                ("Demo · Nashik", "Nashik", "potato", 20.00, 73.79),
                ("Demo · Satara", "Satara", "pepper", 17.69, 74.00),
            ]:
                farm_id = s.execute(farms.insert().values(owner=ident, name=fname, district=fdist,
                    area=1.2, soil="Loam", irrigation="Drip", lat=flat, lon=flon)).inserted_primary_key[0]
                plant(s, farm_id, Planting(crop=fcrop, sown=today()))
    if not demo_cookies and selected_id is not None:
        issue(s, selected_id, response, cookie="km_session", commit=False)
    s.commit()
    return {"created": True}


@api.post(P + "/demo/session")
def demo_session(request: Request, response: Response, workspace: Literal["farmer", "expert"], s=Depends(db)):
    if not get_settings().demo_mode:
        raise HTTPException(404, "Demo mode disabled")
    try:
        user = current(request, s)
        if user["org"].startswith("Demo-") and user["role"] == workspace:
            return {"created": False}
    except HTTPException as exc:
        if exc.status_code != 401:
            raise
    return _seed_demo_workspace(s, response, workspace, demo_cookies=True)


@api.post(P + "/auth/demo-preview")
def demo_preview(data: DemoPreviewRequest, response: Response, s=Depends(db)):
    """Provision an isolated one-click demo workspace session even when DEMO_MODE=false."""
    return _seed_demo_workspace(s, response, data.workspace, demo_cookies=False)


@api.post(P + "/farms", status_code=201)
def add_farm(data: Farm, u=Depends(current), s=Depends(db)):
    role(u, "farmer")
    payload = data.model_dump(exclude={"crop", "variety", "sown", "people"})
    payload["people"] = [p.model_dump() for p in data.people]
    ident = s.execute(
        farms.insert().values(owner=u["id"], **payload)
    ).inserted_primary_key[0]
    plant(s, ident, data)
    record_event(s, ident, u, "farm_registered", ident)
    s.commit()
    return {"id": ident}


@api.post(P + "/farms/{fid}/cycles", status_code=201)
def cycle(fid: int, data: Planting, u=Depends(current), s=Depends(db)):
    role(u, "farmer")
    get_farm(s, u, fid)
    ident = plant(s, fid, data)
    record_event(s, fid, u, "planting", ident)
    s.commit()
    return {"id": ident}


@api.get(P + "/workspace")
def workspace(u=Depends(current), s=Depends(db)):
    ids = scope(u)

    def rows(q):
        return [dict(row) for row in s.execute(q).mappings()]

    fields = rows(select(farms).where(farms.c.id.in_(ids)).order_by(farms.c.id.desc()))
    observations = rows(
        select(*(c for c in cases.c if c.name != "image"))
        .where(cases.c.farm_id.in_(ids))
        .order_by(cases.c.id.desc())
    )
    tasks = rows(
        select(actions).where(actions.c.farm_id.in_(ids)).order_by(actions.c.due, actions.c.id)
    )
    return {
        "user": u,
        "farms": fields,
        "cycles": rows(
            select(cycles).where(cycles.c.farm_id.in_(ids)).order_by(cycles.c.id.desc())
        ),
        "cases": observations,
        "actions": tasks,
        "events": rows(
            select(events).where(events.c.farm_id.in_(ids)).order_by(events.c.id.desc()).limit(500)
        ),
        "photos": rows(
            select(case_photos.c.id, case_photos.c.case_id, case_photos.c.view)
            .join(cases)
            .where(cases.c.farm_id.in_(ids))
        ),
        "diary": rows(
            select(field_notes)
            .where(field_notes.c.farm_id.in_(ids))
            .order_by(field_notes.c.occurred.desc(), field_notes.c.id.desc())
        ),
        "soil_reports": rows(
            select(*(c for c in soil_reports.c if c.name != "document"))
            .where(soil_reports.c.farm_id.in_(ids), soil_reports.c.confirmed.is_(True))
            .order_by(soil_reports.c.measured.desc())
        ),
        "alerts": rows(
            select(farm_alerts)
            .where(farm_alerts.c.farm_id.in_(ids))
            .order_by(farm_alerts.c.created.desc())
            .limit(50)
        ),
        "revisions": rows(
            select(calendar_revisions)
            .where(calendar_revisions.c.farm_id.in_(ids))
            .order_by(calendar_revisions.c.id.desc())
            .limit(50)
        ),
        "stats": {
            "farms": len(fields),
            "area": round(sum(f["area"] for f in fields), 2),
            "pending": sum(x["reply"] is None for x in observations),
            "done": sum(x["done"] for x in tasks),
        },
    }


def farm_forecast(s, farm):
    latest = (
        s.execute(
            select(snapshots)
            .where(snapshots.c.farm_id == farm["id"])
            .order_by(snapshots.c.fetched.desc())
            .limit(1)
        )
        .mappings()
        .first()
    )
    if latest and time.time() - latest["fetched"] < 1800:
        return {**latest["forecast"], "status": "cached"}
    try:
        result = intelligence.forecast(farm["lat"], farm["lon"])
    except HTTPException:
        if latest and time.time() - latest["fetched"] < 86400:
            return {**latest["forecast"], "status": "stale"}
        raise
    if result["status"] != "stale" and (
        not latest or result["fetched"] != latest["forecast"]["fetched"]
    ):
        s.execute(
            snapshots.insert().values(
                farm_id=farm["id"],
                forecast=result,
                fetched=int(datetime.fromisoformat(result["fetched"]).timestamp()),
            )
        )
        reassess_calendar_for_weather(s, farm["id"], result, today())
        s.commit()
    return result


@api.get(P + "/farms/{fid}/weather")
def weather(fid: int, u=Depends(current), s=Depends(db)):
    farm = get_farm(s, u, fid)
    result = farm_forecast(s, farm)
    day = next((d for d in result["days"] if d["date"] == today().isoformat()), None)
    advice = None
    if day and result["status"] != "stale":
        advice = "rain_check" if day["rain"] > 0 else "moisture_check"
    return {**result, "advice": advice}


@api.post(P + "/scenarios")
def scenarios(data: intelligence.Scenario, u=Depends(current)):
    return data.calculate()


@api.post(P + "/farms/{fid}/observations", status_code=201)
def observe(
    fid: int,
    photo: UploadFile = File(),
    note: str = Form("", max_length=2000),
    plant_photo: UploadFile | None = File(None),
    detail_photo: UploadFile | None = File(None),
    field_photo: UploadFile | None = File(None),
    u=Depends(current),
    s=Depends(db),
):
    get_farm(s, u, fid)
    cycle = (
        s.execute(
            select(cycles).where(cycles.c.farm_id == fid).order_by(cycles.c.id.desc())
        )
        .mappings()
        .first()
    )
    if not cycle:
        raise HTTPException(422, "Register a planting cycle before submitting an observation")
    image = intelligence.clean_photo(photo.file.read(5 * 1024**2 + 1))
    additional = [
        (view, intelligence.clean_photo(f.file.read(5 * 1024**2 + 1)))
        for view, f in (("plant", plant_photo), ("detail", detail_photo), ("field", field_photo))
        if f
    ]
    result = save_observation(s, fid, cycle, image, note, additional, u)
    s.commit()
    return result


def save_observation(s, fid, cycle, image, note, additional, u, source=None):
    screening = intelligence.screen(image, cycle["crop"])
    if source:
        screening["source"] = source
    ident = s.execute(
        cases.insert().values(
            farm_id=fid,
            cycle_id=cycle["id"],
            image=image,
            note=note,
            screening=screening,
            created=int(time.time()),
            priority="high" if screening.get("status") == "preliminary" and not str(screening.get("label", "")).endswith("healthy") else "normal",
            follow_up_requested=False,
        )
    ).inserted_primary_key[0]
    for view, attachment in additional:
        s.execute(case_photos.insert().values(case_id=ident, view=view, image=attachment))
    if screening.get("status") in ("preliminary", "uncertain"):
        upsert_alert(
            s,
            fid,
            kind="screening_result",
            severity="info",
            dedup_key=f"screening:{ident}",
            title="Crop screening logged for expert review",
            message=f"Preliminary status: {screening.get('status')} ({screening.get('label', 'awaiting verification')}).",
            payload={"case_id": ident, "screening": screening},
        )
    record_event(s, fid, u, "observe", ident)
    return {"id": ident, "screening": screening}


@api.get(P + "/cases/{cid}/image")
def image(cid: int, u=Depends(current), s=Depends(db)):
    photo = s.scalar(
        select(cases.c.image).where(cases.c.farm_id.in_(scope(u)), cases.c.id == cid)
    )
    if not photo:
        raise HTTPException(404, "Observation unavailable")
    return Response(
        photo, media_type="image/jpeg", headers={"Cache-Control": "private, no-store"}
    )


@api.post(P + "/cases/{cid}/review")
def review(cid: int, data: Review, u=Depends(current), s=Depends(db)):
    role(u, "expert")
    now_ts = int(time.time())
    changed = s.execute(
        update(cases)
        .where(
            cases.c.farm_id.in_(scope(u)), cases.c.id == cid, cases.c.reply.is_(None)
        )
        .values(
            reply=data.reply.strip(),
            reviewer=u["name"],
            follow_up_requested=False,
            validation_status=data.verdict,
            validation_notes=data.validation_notes.strip(),
            supporting_sources=data.supporting_sources.strip(),
            reviewed_at=now_ts,
        )
    )
    if not changed.rowcount:
        raise HTTPException(409, "Case unavailable or already reviewed")
    fid = s.scalar(select(cases.c.farm_id).where(cases.c.id == cid))
    upsert_alert(
        s,
        fid,
        kind="expert_reply",
        severity="info",
        dedup_key=f"expert_reply:{cid}",
        title=f"Expert advisory from {u['name']}",
        message=data.reply.strip()[:280],
        payload={"case_id": cid, "reviewer": u["name"]},
    )
    record_event(s, fid, u, "review", cid)
    s.commit()
    return {"ok": True}


@api.post(P + "/cases/{cid}/read")
def read(cid: int, u=Depends(current), s=Depends(db)):
    role(u, "farmer")
    if not s.execute(
        update(cases)
        .where(
            cases.c.farm_id.in_(scope(u)), cases.c.id == cid, cases.c.reply.is_not(None)
        )
        .values(read=True)
    ).rowcount:
        raise HTTPException(404, "Reply unavailable")
    s.commit()
    return {"ok": True}


@api.post(P + "/actions/{aid}/complete")
def complete(aid: int, u=Depends(current), s=Depends(db)):
    role(u, "farmer")
    if not s.execute(
        update(actions)
        .where(actions.c.farm_id.in_(scope(u)), actions.c.id == aid)
        .values(done=True, status="completed", completed_at=int(time.time()))
    ).rowcount:
        raise HTTPException(404, "Action unavailable")
    s.commit()
    return {"ok": True}


@api.post(P + "/farms/{fid}/ask")
def ask(fid: int, data: Question, u=Depends(current), s=Depends(db)):
    farm = get_farm(s, u, fid)
    res = run_farm_agent(
        s,
        farm,
        data.question,
        data.locale,
        today(),
        farm_forecast,
        history=[turn.model_dump() for turn in data.history],
    )
    s.execute(
        runs.insert().values(
            farm_id=fid, intent=res["intent"], created=int(time.time()), trace=res["trace"]
        )
    )
    s.commit()
    return res


@api.get(P + "/agent-runs")
def agent_runs(u=Depends(current), s=Depends(db)):
    role(u, "expert")
    return [
        dict(r)
        for r in s.execute(
            select(runs)
            .where(runs.c.farm_id.in_(scope(u)))
            .order_by(runs.c.id.desc())
            .limit(50)
        ).mappings()
    ]


connect(api, P, get_farm, role)
mount_v2_routes(api, P, get_farm, role, scope, today)


@api.get(P + "/cases/{cid}/photos/{pid}")
def case_attachment(cid: int, pid: int, u=Depends(current), s=Depends(db)):
    image = s.scalar(
        select(case_photos.c.image)
        .join(cases)
        .where(cases.c.farm_id.in_(scope(u)), cases.c.id == cid, case_photos.c.id == pid)
    )
    if not image:
        raise HTTPException(404, "Photo unavailable")
    return Response(
        image, media_type="image/jpeg", headers={"Cache-Control": "private, no-store"}
    )

from .scan_sessions import mount_scan_sessions
mount_scan_sessions(api, get_farm, save_observation)
app = api
