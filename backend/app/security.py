import hashlib
import hmac
import os
import secrets
import time
from typing import Annotated, Literal

from cryptography.x509 import load_pem_x509_certificate
from fastapi import APIRouter, Depends, HTTPException, Request, Response
import httpx
import jwt
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .config import get_settings
from .db import db, sessions, users

router = APIRouter(prefix="/api/v1")
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)
]
_FIREBASE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
_cert_cache: tuple[float, dict[str, str]] = (0.0, {})


class Account(BaseModel):
    name: Name
    password: str = Field(min_length=10, max_length=128)


def hash_password(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1).hex()


def add_account(s, account, role="farmer", org="Maharashtra pilot", commit=True):
    salt = secrets.token_bytes(16)
    encoded = salt.hex() + "." + hash_password(account.password, salt)
    try:
        ident = s.execute(
            users.insert().values(
                name=account.name, password_hash=encoded, role=role, org=org
            )
        ).inserted_primary_key[0]
        if commit:
            s.commit()
        return ident
    except IntegrityError:
        s.rollback()
        raise HTTPException(409, "Account name already registered")


def issue(s, ident, response, cookie="km_session", commit=True):
    token = secrets.token_urlsafe(32)
    s.execute(
        sessions.insert().values(
            user_id=ident,
            digest=hashlib.sha256(token.encode()).hexdigest(),
            expires=int(time.time()) + 86400,
        )
    )
    if commit:
        s.commit()
    response.set_cookie(
        cookie,
        token,
        httponly=True,
        samesite="strict",
        max_age=86400,
        secure=os.getenv("APP_ENV") == "production" or os.getenv("VERCEL") == "1",
    )
    return {"ok": True}


@router.post("/register", status_code=201)
def register(account: Account, response: Response, s=Depends(db)):
    return issue(s, add_account(s, account), response)


@router.post("/login")
def login(account: Account, response: Response, s=Depends(db)):
    user = (
        s.execute(select(users).where(users.c.name == account.name)).mappings().first()
    )
    salt, expected = user["password_hash"].split(".") if user else ("00" * 16, "")
    if not hmac.compare_digest(
        hash_password(account.password, bytes.fromhex(salt)), expected
    ):
        raise HTTPException(401, "Invalid account name or password")
    return issue(s, user["id"], response)


def digest(request):
    role = request.query_params.get("workspace")
    cookie = "km_demo_" + role if get_settings().demo_mode and role in ("farmer", "expert") else "km_session"
    return hashlib.sha256(request.cookies.get(cookie, "").encode()).hexdigest()


def current(request: Request, s=Depends(db)):
    user = (
        s.execute(
            select(users.c.id, users.c.name, users.c.role, users.c.org)
            .join(sessions)
            .where(
                sessions.c.digest == digest(request), sessions.c.expires > time.time()
            )
        )
        .mappings()
        .first()
    )
    if not user:
        raise HTTPException(401, "Sign in")
    return dict(user)


@router.post("/logout")
def logout(request: Request, response: Response, s=Depends(db)):
    s.execute(sessions.delete().where(sessions.c.digest == digest(request)))
    s.commit()
    response.delete_cookie("km_session")
    role = request.query_params.get("workspace")
    if get_settings().demo_mode and role in ("farmer", "expert"):
        response.delete_cookie("km_demo_" + role)
    return {"ok": True}


class FirebaseSignIn(BaseModel):
    id_token: str = Field(min_length=20, max_length=8192)
    workspace: Literal["farmer", "expert"] = "farmer"


def _google_x509_certs() -> dict[str, str]:
    global _cert_cache
    now = time.time()
    if _cert_cache[1] and now < _cert_cache[0]:
        return _cert_cache[1]
    resp = httpx.get(_FIREBASE_CERTS_URL, timeout=6)
    resp.raise_for_status()
    certs = resp.json()
    _cert_cache = (now + 3600, certs)
    return certs


def _verify_firebase_token(id_token: str) -> dict[str, str]:
    settings = get_settings()
    project_id = (
        os.getenv("FIREBASE_PROJECT_ID")
        or os.getenv("NEXT_PUBLIC_FIREBASE_PROJECT_ID")
        or settings.firebase_project_id
    ).strip()
    web_api_key = (os.getenv("FIREBASE_WEB_API_KEY") or settings.firebase_web_api_key).strip()

    if not project_id and not web_api_key:
        raise HTTPException(503, "Firebase authentication is not configured")

    if project_id:
        try:
            header = jwt.get_unverified_header(id_token)
            kid = header.get("kid")
            certs = _google_x509_certs()
            pem = certs.get(kid or "")
            if not pem:
                raise HTTPException(401, "Invalid or expired Firebase sign-in token")
            public_key = load_pem_x509_certificate(pem.encode()).public_key()
            claims = jwt.decode(
                id_token,
                public_key,
                algorithms=["RS256"],
                audience=project_id,
                issuer=f"https://securetoken.google.com/{project_id}",
            )
            uid = str(claims.get("sub") or "").strip()
            if not uid:
                raise HTTPException(401, "Invalid Firebase subject")
            return {
                "uid": uid,
                "email": str(claims.get("email") or ""),
                "name": str(claims.get("name") or ""),
            }
        except HTTPException:
            raise
        except (jwt.PyJWTError, ValueError, KeyError, httpx.HTTPError):
            raise HTTPException(401, "Invalid or expired Firebase sign-in token")

    try:
        resp = httpx.post(
            "https://identitytoolkit.googleapis.com/v1/accounts:lookup",
            params={"key": web_api_key},
            json={"idToken": id_token},
            timeout=6,
        )
        resp.raise_for_status()
        info = (resp.json().get("users") or [None])[0]
        if not info or not info.get("localId"):
            raise HTTPException(401, "Invalid or expired Firebase sign-in token")
        return {
            "uid": str(info["localId"]),
            "email": str(info.get("email") or ""),
            "name": str(info.get("displayName") or ""),
        }
    except HTTPException:
        raise
    except (ValueError, KeyError, httpx.HTTPError):
        raise HTTPException(401, "Invalid or expired Firebase sign-in token")


@router.post("/auth/firebase")
def firebase_auth(data: FirebaseSignIn, response: Response, s=Depends(db)):
    identity = _verify_firebase_token(data.id_token)
    uid = identity["uid"]
    account_key = f"fb:{data.workspace}:{uid[:48]}"
    existing = (
        s.execute(select(users.c.id).where(users.c.name == account_key)).first()
    )
    if existing:
        return issue(s, existing[0], response)

    org = f"Firebase-{uid[:16]}"
    ident = add_account(
        s,
        Account(name=account_key, password=secrets.token_urlsafe(32)),
        role=data.workspace,
        org=org,
        commit=False,
    )
    return issue(s, ident, response)
