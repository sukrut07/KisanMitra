"""Deterministic multilingual NLP intent and parameter extraction layer for derived agronomy queries."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field

from .agronomy import CROP_CATALOG

TopicType = Literal[
    "summary",
    "water",
    "weather",
    "crop",
    "soil",
    "review",
    "alert",
    "knowledge",
    "unknown",
]

IRRIGATION_EFFICIENCY: dict[str, float] = {
    "drip": 0.88,
    "sprinkler": 0.75,
    "flood": 0.55,
    "furrow": 0.60,
}

_TOPIC_KEYWORDS: dict[str, tuple[str, ...]] = {
    "summary": (
        "summary",
        "overview",
        "status",
        "today plan",
        "what should i do",
        "how is my farm",
        "briefing",
        "report",
        "आढावा",
        "सारांश",
        "आज काय करू",
        "शेताची स्थिती",
        "सारांश",
        "खेत का हाल",
        "आज क्या करूं",
    ),
    "water": (
        "water",
        "irrigat",
        "litre",
        "liter",
        "et0",
        "moisture",
        "drip",
        "sprinkler",
        "flood",
        "deficit",
        "paani",
        "pani",
        "sinchai",
        "પાણી",
        "ਪਾਣੀ",
        "ನೀರು",
        "நீர்",
        "నీరు",
        "সেচ",
        "पाणी",
        "सिंचन",
        "ठिबक",
        "तुषार",
        "पानी",
        "सिंचाई",
        "ड्रिप",
    ),
    "weather": (
        "weather",
        "rain",
        "forecast",
        "temp",
        "temperature",
        "humidity",
        "wind",
        "spray window",
        "climate",
        "mausam",
        "barish",
        "paus",
        "હવામાન",
        "ਮੌਸਮ",
        "ಹವಾಮಾನ",
        "வானிலை",
        "వాతావరణ",
        "আবহাওয়া",
        "पाऊस",
        "हवामान",
        "तापमान",
        "वारा",
        "बारिश",
        "मौसम",
        "नमी",
    ),
    "crop": (
        "crop",
        "sowing",
        "sown",
        "planting",
        "stage",
        "growth",
        "kc",
        "harvest",
        "calendar",
        "fasal",
        "pik",
        "પાક",
        "ਫ਼ਸਲ",
        "ಬೆಳೆ",
        "பயிர்",
        "పంట",
        "ফসল",
        "पीक",
        "पेरणी",
        "अवस्था",
        "दिनदर्शिका",
        "फसल",
        "बुवाई",
        "चरण",
        "कटाई",
    ),
    "soil": (
        "soil",
        "ph",
        "card",
        "nitrogen",
        "phosphorus",
        "potassium",
        "npk",
        "organic carbon",
        "fertilizer",
        "mitti",
        "mati",
        "khad",
        "माती",
        "मृदा",
        "खत",
        "मिट्टी",
        "उर्वरक",
        "खाद",
    ),
    "review": (
        "expert",
        "review",
        "response",
        "case",
        "disease",
        "blight",
        "spot",
        "leaf",
        "scan",
        "triage",
        "diagnosis",
        "rog",
        "bimari",
        "तज्ज्ञ",
        "प्रकरण",
        "रोग",
        "तपासणी",
        "विशेषज्ञ",
        "उत्तर",
        "जवाब",
        "बीमारी",
        "जांच",
    ),
    "alert": (
        "alert",
        "alerts",
        "warning",
        "risk",
        "notification",
        "urgent",
        "सूचना",
        "अलर्ट",
        "धोका",
        "चेतावनी",
        "खतरा",
    ),
}

_CROP_ALIASES: dict[str, tuple[str, ...]] = {
    "tomato": ("tomato", "टोमॅटो", "टमाटर"),
    "onion": ("onion", "कांदा", "प्याज"),
    "soybean": ("soybean", "soya", "सोयाबीन"),
    "potato": ("potato", "बटाटा", "आलू"),
    "pepper": ("pepper", "chilli", "capsicum", "bell pepper", "मिरची", "मिर्च", "शिमला मिर्च"),
    "wheat": ("wheat", "गहू", "गेहूं", "गेहूँ"),
    "rice": ("rice", "paddy", "भात", "तांदूळ", "धान", "चावल"),
    "maize": ("maize", "corn", "मका", "मक्का"),
}

_AREA_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(acres?|ac\b|hectares?|ha\b|sq\s*m|m2|एकड़|एकर|हेक्टर|हेक्टेयर)",
    re.IGNORECASE,
)
_RAIN_RE = re.compile(
    r"(?:rain(?:fall)?|पाऊस|बारिश)?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm|\b(\d+(?:\.\d+)?)\s*mm\s*(?:rain|पाऊस|बारिश)",
    re.IGNORECASE,
)
_EFF_PCT_RE = re.compile(r"(\d{2,3})\s*%")


class ParsedQuery(BaseModel):
    primary_topic: TopicType = "unknown"
    topics: list[TopicType] = Field(default_factory=list)
    matched_keywords: list[str] = Field(default_factory=list)
    target_crop: str | None = None
    area: float | None = None
    unit: Literal["acre", "ha", "m2"] = "acre"
    rain_mm: float | None = None
    efficiency: float | None = None
    irrigation_method: str | None = None
    timeframe: Literal["today", "tomorrow", "week"] = "today"
    requires_derived_math: bool = False
    is_meaningless: bool = False


def normalize_efficiency(irrigation: str) -> float:
    low = (irrigation or "").casefold()
    for method, val in IRRIGATION_EFFICIENCY.items():
        if method in low or (
            method == "drip" and any(w in low for w in ("ठिबक", "ड्रिप"))
        ) or (
            method == "sprinkler" and any(w in low for w in ("तुषार", "स्प्रिंकलर"))
        ) or (
            method == "flood" and any(w in low for w in ("पाट", "बहाव"))
        ):
            return val
    return 0.75


def extract_nlp_query(
    question: str,
    default_crop: str = "",
    default_area: float = 1.0,
    default_irrigation: str = "Drip",
) -> ParsedQuery:
    """Parse user question into intents and numeric/agronomic entities for derived calculations."""
    text = " ".join((question or "").split())
    q_lower = text.casefold()

    scores: list[tuple[int, str, list[str]]] = []
    for topic, words in _TOPIC_KEYWORDS.items():
        hits = [w for w in words if w in q_lower]
        if hits:
            scores.append((len(hits), topic, hits))

    scores.sort(key=lambda item: item[0], reverse=True)
    topics: list[TopicType] = [item[1] for item in scores]  # type: ignore[misc]
    matched = [kw for item in scores for kw in item[2]]

    target_crop: str | None = None
    for crop_id, aliases in _CROP_ALIASES.items():
        if crop_id in CROP_CATALOG and any(alias in q_lower for alias in aliases):
            target_crop = crop_id
            break

    area: float | None = None
    unit: Literal["acre", "ha", "m2"] = "acre"
    area_match = _AREA_RE.search(text)
    if area_match:
        val = float(area_match.group(1))
        raw_unit = area_match.group(2).casefold()
        if 0 < val <= 100000:
            area = val
            if raw_unit.startswith(("h", "हे")):
                unit = "ha"
            elif "m" in raw_unit:
                unit = "m2"
            else:
                unit = "acre"

    rain_mm: float | None = None
    rain_match = _RAIN_RE.search(text)
    if rain_match:
        raw_num = rain_match.group(1) or rain_match.group(2)
        if raw_num is not None:
            parsed_rain = float(raw_num)
            if 0 <= parsed_rain <= 1000:
                rain_mm = parsed_rain

    irrigation_method: str | None = None
    efficiency: float | None = None
    for method in IRRIGATION_EFFICIENCY:
        if method in q_lower:
            irrigation_method = method
            efficiency = IRRIGATION_EFFICIENCY[method]
            break
    if irrigation_method is None:
        if any(w in q_lower for w in ("ठिबक", "ड्रिप")):
            irrigation_method, efficiency = "drip", IRRIGATION_EFFICIENCY["drip"]
        elif any(w in q_lower for w in ("तुषार", "स्प्रिंकलर")):
            irrigation_method, efficiency = "sprinkler", IRRIGATION_EFFICIENCY["sprinkler"]
        elif any(w in q_lower for w in ("पाट", "बहाव")):
            irrigation_method, efficiency = "flood", IRRIGATION_EFFICIENCY["flood"]

    eff_match = _EFF_PCT_RE.search(text)
    if eff_match:
        pct = float(eff_match.group(1))
        if 10 <= pct <= 100:
            efficiency = round(pct / 100.0, 2)

    timeframe: Literal["today", "tomorrow", "week"] = "today"
    if any(w in q_lower for w in ("tomorrow", "उद्या", "कल", "next day")):
        timeframe = "tomorrow"
    elif any(w in q_lower for w in ("week", "7 day", "7-day", "आठवडा", "सप्ताह", "हफ्ते")):
        timeframe = "week"

    # If user explicitly supplied numeric irrigation parameters without naming topic, treat as water calculation.
    if not topics and (area is not None or rain_mm is not None or efficiency is not None):
        topics.append("water")
    elif not topics and target_crop is not None:
        topics.append("crop")

    primary: TopicType = topics[0] if topics else "unknown"
    requires_derived_math = any(
        t in ("water", "weather", "crop", "soil", "summary", "alert") for t in topics
    ) or area is not None or rain_mm is not None

    # Short ASCII non-word gibberish like "xyz" without agri cues
    alpha_tokens = re.findall(r"[a-zA-Z]+", text)
    is_meaningless = (
        not topics
        and len(text) <= 4
        and bool(alpha_tokens)
        and text.isascii()
        and not any(c.isdigit() for c in text)
    )

    return ParsedQuery(
        primary_topic=primary,
        topics=topics,
        matched_keywords=matched[:8],
        target_crop=target_crop or (default_crop if default_crop in CROP_CATALOG else None),
        area=area if area is not None else default_area,
        unit=unit,
        rain_mm=rain_mm,
        efficiency=efficiency if efficiency is not None else normalize_efficiency(default_irrigation),
        irrigation_method=irrigation_method or default_irrigation,
        timeframe=timeframe,
        requires_derived_math=requires_derived_math,
        is_meaningless=is_meaningless,
    )
