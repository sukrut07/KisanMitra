import hashlib
import hmac
import os
import secrets
import time

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, StringConstraints
from typing import Annotated
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .config import get_settings
from .db import db, sessions, users

router = APIRouter(prefix="/api/v1")
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)
]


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
