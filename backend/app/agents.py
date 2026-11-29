"""Controlled multi-node agricultural agent harness with deterministic tools and provider abstraction."""

from .locales import Locale
from datetime import date
import os
from typing import Any, Literal

import httpx
from pydantic import BaseModel, Field

from . import intelligence
from .agronomy import compute_crop_stage
from .assistant import WATER
from .db import users, cases, cycles, soil_reports
from .knowledge import retrieve_passages, sanitize_untrusted_excerpt


class IntentResult(BaseModel):
    topic: Literal["weather", "water", "crop", "review", "soil", "unknown"]


WORDS = {
    "review": ("expert", "review", "response", "तज्ज्ञ", "विशेषज्ञ", "उत्तर", "जवाब"),
    "weather": ("હવામાન", "ਮੌਸਮ", "ಹವಾಮಾನ", "வானிலை", "వాతావరణ", "আবহাওয়া", "weather", "rain", "forecast", "पाऊस", "हवामान", "बारिश", "मौसम"),
    "water": ("પાણી", "ਪਾਣੀ", "ನೀರು", "நீர்", "నీరు", "সেচ", "water", "irrigat", "पाणी", "सिंचन", "पानी", "सिंचाई"),
    "crop": ("પાક", "ਫ਼ਸਲ", "ಬೆಳೆ", "பயிர்", "పంట", "ফসল", "crop", "sowing", "planting", "stage", "पीक", "पेरणी", "फसल", "बुवाई"),
    "soil": ("soil", "ph", "card", "nitrogen", "माती", "मृदा", "मिट्टी"),
}


def classify_intent(question: str) -> tuple[str, str]:
    """Classify agricultural question intent via optional Groq/Gemini or deterministic keyword fallback."""
    groq_key = os.getenv("GROQ_API_KEY")
    groq_model = os.getenv("GROQ_MODEL")
    if groq_key and groq_model:
        try:
            payload = {
                "model": groq_model,
                "temperature": 0,
                "max_tokens": 48,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "Classify an agricultural question. Return JSON with topic equal to "
                            "weather, water, crop, review, soil, or unknown. Never invent measurements."
                        ),
                    },
                    {"role": "user", "content": question},
                ],
            }
            response = httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": "Bearer " + groq_key},
                json=payload,
                timeout=5,
            )
            response.raise_for_status()
            parsed = IntentResult.model_validate_json(response.json()["choices"][0]["message"]["content"])
            return parsed.topic, "Groq"
        except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
            pass

    gemini_key = os.getenv("GEMINI_API_KEY")
    gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    if gemini_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent"
            response = httpx.post(
                url,
                params={"key": gemini_key},
                json={
                    "contents": [
                        {
                            "parts": [
                                {
                                    "text": (
                                        "Classify this agricultural question into JSON {\"topic\": ...} where topic is "
                                        "one of: weather, water, crop, review, soil, unknown.\nQuestion: " + question
                                    )
                                }
                            ]
                        }
                    ],
                    "generationConfig": {"temperature": 0, "responseMimeType": "application/json"},
                },
                timeout=5,
            )
            response.raise_for_status()
            raw = response.json()["candidates"][0]["content"]["parts"][0]["text"]
            parsed = IntentResult.model_validate_json(raw)
            return parsed.topic, "Gemini"
        except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
            pass

    q_lower = question.casefold()
    for topic, words in WORDS.items():
        if any(word in q_lower for word in words):
            return topic, "local"
    return "unknown", "local"


def run_farm_agent(
    s,
    farm: dict[str, Any],
    question: str,
    locale: Locale,
    today_date: date,
    forecast_loader,
) -> dict[str, Any]:
    """Execute the controlled agricultural agent pipeline with verification and traces."""
    from sqlalchemy import select

    fid = farm["id"]
    topic, classifier = classify_intent(question)
    trace = ["farm_access", classifier, topic]
    nodes_executed = ["farm_context_node"]

    cycle = (
        s.execute(select(cycles).where(cycles.c.farm_id == fid).order_by(cycles.c.id.desc()))
        .mappings()
        .first()
    )
    stage_info = compute_crop_stage(cycle["crop"], cycle["sown"], today_date) if cycle else None

    source = ""
    answer = ""
    uncertainty = "low"
    evidence: list[dict[str, str]] = []

    if topic == "crop" and cycle:
        nodes_executed.append("crop_stage_node")
        answer = f"{cycle['crop']} · {cycle['variety']} · {cycle['sown']}"
        if stage_info:
            answer += f" ({stage_info['stage']}, DAS {stage_info['days_after_sowing']}, Kc {stage_info['kc']})"
        source = "farm"
        evidence.append({"kind": "farm_cycle", "detail": f"Sown {cycle['sown']} ({stage_info['stage'] if stage_info else 'active'})"})

    elif topic == "review":
        nodes_executed.append("expert_case_node")
        row = s.execute(
            select(cases.c.reply, cases.c.reviewer)
            .where(cases.c.farm_id == fid, cases.c.reply.is_not(None))
            .order_by(cases.c.id.desc())
        ).first()
        if row:
            answer, source = row
            evidence.append({"kind": "expert_review", "detail": f"Reviewed by {source}"})
        else:
            uncertainty = "high"

    elif topic == "weather":
        nodes_executed.append("climate_node")
        try:
            forecast = forecast_loader(s, farm)
            day = next((d for d in forecast["days"] if d["date"] == today_date.isoformat()), None)
            if day and forecast["status"] != "stale":
                answer = f"{day['date']} · {day['temp']} °C max · {day['rain']} mm"
                source = forecast["source"]
                uncertainty = "moderate"
                evidence.append({"kind": "weather_forecast", "detail": f"Open-Meteo {forecast['status']} ({forecast['fetched']})"})
            else:
                uncertainty = "high"
        except Exception:
            trace.append("provider_unavailable")
            uncertainty = "high"

    elif topic == "water":
        nodes_executed.extend(["climate_node", "irrigation_math_node"])
        source, answer = intelligence.FAO, WATER[locale]
        if stage_info:
            evidence.append({"kind": "fao56_stage_kc", "detail": f"{stage_info['crop']} {stage_info['stage']} Kc={stage_info['kc']}"})
        uncertainty = "moderate"

    elif topic == "soil":
        nodes_executed.append("soil_intelligence_node")
        soil_row = (
            s.execute(
                select(*(c for c in soil_reports.c if c.name != "document"))
                .where(soil_reports.c.farm_id == fid, soil_reports.c.confirmed.is_(True))
                .order_by(soil_reports.c.measured.desc())
                .limit(1)
            )
            .mappings()
            .first()
        )
        if soil_row:
            summary = ", ".join(f"{v['parameter']}={v['value']} {v['unit']}".strip() for v in soil_row["values"][:5])
            answer = f"{soil_row['source']} ({soil_row['measured']}): {summary}"
            source = "soil_card"
            evidence.append({"kind": "confirmed_soil_card", "detail": answer})
        else:
            uncertainty = "high"

    if topic == "unknown" or not source:
        nodes_executed.append("agronomy_rag_node")
        crop_name = cycle["crop"] if cycle else "*"
        stage_name = stage_info["stage"] if stage_info else "all"
        passages = retrieve_passages(
            question,
            locale,
            crop_name,
            farm["district"],
            today_date,
            org=s.execute(select(users.c.org).where(users.c.id == farm["owner"])).scalar_one(),
            stage=stage_name,
            s=s,
        )
        trace.append("knowledge_retrieval")
        if passages:
            best = passages[0]
            answer = sanitize_untrusted_excerpt(best.text)
            source = str(best.source)
            topic = "knowledge"
            uncertainty = "moderate"
            evidence.append({"kind": "knowledge_excerpt", "detail": best.title, "url": source})

    nodes_executed.append("verification_node")
    if source:
        trace.append("cited")
    else:
        trace.append("refer_to_expert")
        uncertainty = "high"

    nodes_executed.append("communication_node")
    return {
        "answer": answer,
        "source": source,
        "intent": topic,
        "trace": trace,
        "nodes": nodes_executed,
        "uncertainty": uncertainty,
        "evidence": evidence,
        "provider": classifier,
    }
