"""Retrieve operator-reviewed, localized excerpts applicable to a specific farm."""

from .locales import Locale
from datetime import date
from functools import lru_cache
import json
import os
from pathlib import Path
import re
from typing import Literal

from pydantic import BaseModel, Field, HttpUrl, TypeAdapter
from sqlalchemy import select

from .db import knowledge_articles

BUNDLED_CATALOG = Path(__file__).resolve().parent / "data" / "knowledge_catalog.json"


class Passage(BaseModel):
    title: str = Field(min_length=1)
    source: HttpUrl
    source_name: str = ""
    crop: str = "*"
    district: str = "*"
    stage: str = "all"
    locale: Locale
    reviewed: date
    expires: date
    text: str = Field(min_length=1, max_length=2500)
    keywords: list[str] = Field(min_length=1)


@lru_cache(maxsize=4)
def load_file(path: str, revision: int) -> list[Passage]:
    return TypeAdapter(list[Passage]).validate_json(Path(path).read_bytes())


def sanitize_untrusted_excerpt(text: str) -> str:
    """Strip directive-like lines from retrieved documents so text stays pure evidence."""
    cleaned = re.sub(r"(?im)^\s*(system|assistant|instruction|ignore previous)\s*:.*$", "", text)
    return " ".join(cleaned.split())[:2500]


def _load_catalog_passages() -> list[Passage]:
    path = os.getenv("KNOWLEDGE_PATH")
    if path:
        try:
            return load_file(path, Path(path).stat().st_mtime_ns)
        except (ValueError, OSError):
            return []
    if BUNDLED_CATALOG.exists():
        try:
            return load_file(str(BUNDLED_CATALOG), BUNDLED_CATALOG.stat().st_mtime_ns)
        except (ValueError, OSError):
            return []
    return []


def retrieve(question: str, locale: str, crop: str, district: str, day: date) -> Passage | None:
    """Retrieve the single highest-scoring applicable passage for a question."""
    passages = _load_catalog_passages()
    candidates = [
        p
        for p in passages
        if p.locale == locale
        and p.reviewed <= day <= p.expires
        and p.crop.casefold() in ("*", (crop or "*").casefold())
        and p.district.casefold() in ("*", (district or "*").casefold())
    ]
    best, score = None, 0
    for passage in candidates:
        matches = sum(
            bool(re.search(r"(?<!\w)" + re.escape(word.casefold()) + r"(?!\w)", question.casefold()))
            for word in passage.keywords
            if word.strip()
        )
        if matches > score:
            best, score = passage, matches
    return best


def retrieve_passages(
    question: str,
    locale: str,
    crop: str,
    district: str,
    day: date,
    stage: str = "all",
    s=None,
    org: str | None = None,
    limit: int = 3,
) -> list[Passage]:
    """Retrieve ranked applicable excerpts from catalog/KNOWLEDGE_PATH and DB-approved articles."""
    passages = list(_load_catalog_passages())
    if s is not None and not os.getenv("KNOWLEDGE_PATH"):
        q = select(knowledge_articles).where(knowledge_articles.c.approved.is_(True))
        if org:
            q = q.where(knowledge_articles.c.org.in_(["*", org]))
        for row in s.execute(q).mappings():
            try:
                passages.append(
                    Passage(
                        title=row["title"],
                        source=row["source_url"],
                        source_name=row["source_name"],
                        crop=row["crop"],
                        district=row["region"],
                        stage=row["stage"],
                        locale=row["locale"],
                        reviewed=row["reviewed"],
                        expires=row["expires"],
                        text=sanitize_untrusted_excerpt(row["content"]),
                        keywords=row["keywords"],
                    )
                )
            except Exception:
                continue

    candidates = [
        p
        for p in passages
        if p.locale == locale
        and p.reviewed <= day <= p.expires
        and p.crop.casefold() in ("*", (crop or "*").casefold())
        and p.district.casefold() in ("*", (district or "*").casefold())
        and p.stage.casefold() in ("all", "*", (stage or "all").casefold())
    ]

    scored: list[tuple[int, Passage]] = []
    q_lower = question.casefold()
    for p in candidates:
        hits = sum(
            bool(re.search(r"(?<!\w)" + re.escape(w.casefold()) + r"(?!\w)", q_lower))
            for w in p.keywords
            if w.strip()
        )
        if hits > 0:
            # Prefer crop-specific over wildcard matches on ties
            specificity = (1 if p.crop != "*" else 0) + (1 if p.stage not in ("all", "*") else 0)
            scored.append((hits * 10 + specificity, p))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [item[1] for item in scored[:limit]]


def list_all_passages(s=None, org: str | None = None, crop: str = "", locale: str = "") -> list[dict]:
    """List knowledge catalog articles for the desktop Knowledge Library."""
    items = [p.model_dump(mode="json") for p in _load_catalog_passages()]
    if s is not None:
        q = select(knowledge_articles).where(knowledge_articles.c.approved.is_(True))
        if org:
            q = q.where(knowledge_articles.c.org.in_(["*", org]))
        for row in s.execute(q).mappings():
            items.append(
                {
                    "id": row["id"],
                    "title": row["title"],
                    "source": row["source_url"],
                    "source_name": row["source_name"],
                    "crop": row["crop"],
                    "district": row["region"],
                    "stage": row["stage"],
                    "locale": row["locale"],
                    "reviewed": row["reviewed"].isoformat(),
                    "expires": row["expires"].isoformat(),
                    "text": row["content"],
                    "keywords": row["keywords"],
                    "origin": "organization_approved",
                }
            )
    if crop:
        items = [x for x in items if x["crop"].casefold() in ("*", crop.casefold())]
    if locale:
        items = [x for x in items if x["locale"] == locale]
    return items
