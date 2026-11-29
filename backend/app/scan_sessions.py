"""One-time pairing grants scoped to a single planting and observation."""
import hashlib
import ipaddress
import secrets
import socket
import time
from typing import Literal

from fastapi import Depends, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .config import get_settings
from .db import cases, cycles, db, farms, record_event, scan_attempts, scan_sessions as pairs, snapshots
from .intelligence import clean_photo
from .security import current

PREFIX = "/api/v1/scan-sessions"
COOKIE = "km_scanner"


class PairRequest(BaseModel):
    farm_id: int = Field(gt=0)


class Claim(BaseModel):
    credential: str = Field(min_length=6, max_length=128)


class Progress(BaseModel):
    status: Literal["captured", "connected", "uploading"]


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def throttle_codes(s, peer, now):
    # Atomic counters across workers, including a shared cap across source IPs.
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from sqlalchemy.dialects.sqlite import insert as sqlite_insert
    insert = pg_insert if s.get_bind().dialect.name == "postgresql" else sqlite_insert
    minute = now // 60
    s.execute(scan_attempts.delete().where(scan_attempts.c.minute < minute))
    for bucket, limit in [("all", 30), (digest(peer), 5)]:
        stmt = insert(scan_attempts).values(bucket=bucket, minute=minute, attempts=1)
        result = s.execute(stmt.on_conflict_do_update(index_elements=["bucket"],
            set_={"attempts": scan_attempts.c.attempts + 1}, where=scan_attempts.c.attempts < limit))
        if not result.rowcount:
            s.commit()
            raise HTTPException(429, "Too many pairing attempts. Try again in one minute.")
    s.commit()


def mobile_row(s, request, ident=None):
    cookie = request.cookies.get(COOKIE)
    if not cookie:
        raise HTTPException(401, "Scanner connection required")
    query = select(pairs).where(pairs.c.mobile_digest == digest(cookie))
    if ident is not None:
        query = query.where(pairs.c.id == ident)
    row = s.execute(query).mappings().first()
    if not row or row["status"] == "cancelled" or row["expires"] <= time.time():
        raise HTTPException(410, "Scanner connection expired")
    return row


def _local_lan_ips() -> list[str]:
    ips: list[str] = []
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            addr = info[4][0]
            ip = ipaddress.ip_address(addr)
            if ip.is_private and not ip.is_loopback and addr not in ips:
                ips.append(addr)
    except OSError:
        pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("10.255.255.255", 1))
            addr = sock.getsockname()[0]
            ip = ipaddress.ip_address(addr)
            if ip.is_private and not ip.is_loopback and addr not in ips:
                ips.insert(0, addr)
    except OSError:
        pass
    return ips[:3]


def _client_is_https(request: Request) -> bool:
    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    if forwarded_proto:
        return forwarded_proto == "https"
    origin = request.headers.get("origin", "").lower()
    if origin.startswith("https://"):
        return True
    if origin.startswith("http://"):
        return False
    return request.url.scheme == "https"


def snapshot(s, row):
    result = None
    if row["observation_id"]:
        result = s.execute(select(cases.c.id, cases.c.created, cases.c.reply, cases.c.reviewer,
            cases.c.read, cases.c.screening).where(cases.c.id == row["observation_id"])).mappings().one()
    farm_row = s.execute(select(farms.c.name, farms.c.district).where(farms.c.id == row["farm_id"])).mappings().first()
    latest_weather = s.execute(
        select(snapshots.c.forecast, snapshots.c.fetched)
        .where(snapshots.c.farm_id == row["farm_id"])
        .order_by(snapshots.c.fetched.desc())
        .limit(1)
    ).mappings().first()
    weather_summary = None
    if latest_weather and time.time() - latest_weather["fetched"] < 86400:
        forecast = latest_weather["forecast"] or {}
        days = forecast.get("days") or []
        hours = forecast.get("hours") or []
        if days:
            day0 = days[0]
            hour0 = hours[0] if hours else {}
            weather_summary = {
                "temp": day0.get("temp"),
                "rain": day0.get("rain"),
                "humidity": hour0.get("humidity"),
                "wind": hour0.get("wind"),
                "fetched": forecast.get("fetched"),
            }
    return {"id":row["id"], "status":"expired" if row["expires"] <= time.time() else row["status"],
        "expires":row["expires"], "farm_id":row["farm_id"],
        "farm_name":farm_row["name"] if farm_row else "",
        "district":farm_row["district"] if farm_row else "",
        "crop":s.scalar(select(cycles.c.crop).where(cycles.c.id == row["cycle_id"])),
        "weather_summary":weather_summary,
        "observation":dict(result) if result else None}


def mount_scan_sessions(api, get_farm, save_observation):
    def owner_row(s, user, ident):
        row = s.execute(select(pairs).where(pairs.c.id == ident, pairs.c.owner == user["id"],
                                            pairs.c.org == user["org"])).mappings().first()
        if not row:
            raise HTTPException(404, "Pairing unavailable")
        get_farm(s, user, row["farm_id"])
        return row

    @api.post(PREFIX, status_code=201)
    def create(data: PairRequest, response: Response, user=Depends(current), s=Depends(db)):
        response.headers["Cache-Control"] = "private, no-store"
        farm = get_farm(s, user, data.farm_id)
        cycle = s.scalar(select(cycles.c.id).where(cycles.c.farm_id == farm["id"]).order_by(cycles.c.id.desc()).limit(1))
        if not cycle:
            raise HTTPException(422, "Register a planting first")
        now = int(time.time())
        s.execute(pairs.delete().where(pairs.c.expires < now - 86400))
        for _ in range(6):
            token, code = secrets.token_urlsafe(32), f"{secrets.randbelow(1000000):06d}"
            try:
                with s.begin_nested():
                    ident = s.execute(pairs.insert().values(owner=user["id"], org=user["org"], farm_id=farm["id"],
                        cycle_id=cycle, token_digest=digest(token), code_digest=digest(code),
                        status="waiting", created=now, expires=now+300)).inserted_primary_key[0]
                s.commit()
                return {"id":ident, "token":token, "code":code, "expires":now+300,
                        "public_url":get_settings().public_app_url.rstrip("/"),
                        "lan_ips":_local_lan_ips()}
            except IntegrityError:
                continue
        raise HTTPException(503, "Please try again")

    @api.post(PREFIX + "/claim")
    def claim(data: Claim, request: Request, response: Response, s=Depends(db)):
        now = int(time.time())
        is_code = len(data.credential) == 6 and data.credential.isascii() and data.credential.isdigit()
        if is_code:
            throttle_codes(s, request.client.host if request.client else "local", now)
        mobile = secrets.token_urlsafe(32)
        column = pairs.c.code_digest if is_code else pairs.c.token_digest
        ident = s.scalar(pairs.update().where(column == digest(data.credential), pairs.c.expires > now,
            pairs.c.status == "waiting").values(status="connected", claimed=now, expires=now+1200,
            token_digest=None, code_digest=None, mobile_digest=digest(mobile)).returning(pairs.c.id))
        if ident is None:
            raise HTTPException(410, "Invalid, used or expired pairing")
        row = s.execute(select(pairs).where(pairs.c.id == ident)).mappings().one()
        record_event(s, row["farm_id"], {"id":row["owner"]}, "scanner_connected", ident)
        s.commit()
        response.headers["Cache-Control"] = "private, no-store"
        response.set_cookie(COOKIE, mobile, max_age=1200, httponly=True, samesite="lax", path=PREFIX,
                            secure=_client_is_https(request))
        return snapshot(s, row)

    @api.get(PREFIX + "/mobile")
    def mobile(request: Request, response: Response, s=Depends(db)):
        response.headers["Cache-Control"] = "private, no-store"
        if not request.cookies.get(COOKIE):
            return None
        return snapshot(s, mobile_row(s, request))

    @api.get(PREFIX + "/mobile/image")
    def image(request: Request, s=Depends(db)):
        row = mobile_row(s, request)
        data = s.scalar(select(cases.c.image).where(cases.c.id == row["observation_id"]))
        if not data:
            raise HTTPException(404)
        return Response(data, media_type="image/jpeg", headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"})

    @api.post(PREFIX + "/{ident}/progress")
    def progress(ident: int, data: Progress, request: Request, s=Depends(db)):
        row = mobile_row(s, request, ident)
        result = s.execute(pairs.update().where(pairs.c.id == ident,
            pairs.c.status.in_(["connected","captured","uploading","failed"])).values(status=data.status))
        if not result.rowcount:
            raise HTTPException(409, "Scanner already processed")
        record_event(s, row["farm_id"], {"id":row["owner"]}, "scanner_progress", ident)
        s.commit()
        return {"ok":True}

    @api.post(PREFIX + "/{ident}/capture")
    def capture(ident: int, request: Request, photo: UploadFile = File(), note: str = Form("", max_length=2000), s=Depends(db)):
        row = mobile_row(s, request, ident)
        if row["observation_id"]:
            return snapshot(s, row)
        clean = clean_photo(photo.file.read(5 * 1024**2 + 1))
        cycle = s.execute(select(cycles).where(cycles.c.id == row["cycle_id"])).mappings().one()
        if s.scalar(select(cycles.c.id).where(cycles.c.farm_id == row["farm_id"]).order_by(cycles.c.id.desc()).limit(1)) != cycle["id"]:
            raise HTTPException(409, "Planting changed. Pair again.")
        allowed = ["connected", "captured", "uploading", "failed"]
        ok = s.execute(pairs.update().where(pairs.c.id == ident, pairs.c.status.in_(allowed),
            pairs.c.expires > time.time()).values(status="analyzing"))
        if not ok.rowcount:
            s.rollback()
            return snapshot(s, mobile_row(s, request, ident))
        actor = {"id":row["owner"]}
        record_event(s, row["farm_id"], actor, "scanner_analyzing", ident)
        s.commit()
        try:
            result = save_observation(s, row["farm_id"], cycle, clean, note, [], actor, source="mobile_pairing")
            ok = s.execute(pairs.update().where(pairs.c.id == ident, pairs.c.status == "analyzing",
                pairs.c.expires > time.time()).values(observation_id=result["id"], status="completed"))
            if not ok.rowcount:
                raise HTTPException(410, "Scanner connection ended")
            s.commit()
        except Exception:
            s.rollback()
            s.execute(pairs.update().where(pairs.c.id == ident, pairs.c.status == "analyzing").values(status="failed"))
            s.commit()
            raise
        return snapshot(s, mobile_row(s, request, ident))

    @api.get(PREFIX + "/{ident}")
    def status(ident: int, response: Response, user=Depends(current), s=Depends(db)):
        response.headers["Cache-Control"] = "private, no-store"
        return snapshot(s, owner_row(s, user, ident))

    @api.post(PREFIX + "/{ident}/cancel")
    def cancel(ident: int, user=Depends(current), s=Depends(db)):
        row = owner_row(s, user, ident)
        s.execute(pairs.update().where(pairs.c.id == ident).values(status="cancelled", code_digest=None, token_digest=None, mobile_digest=None))
        record_event(s, row["farm_id"], user, "scanner_cancelled", ident)
        s.commit()
        return {"ok": True}
