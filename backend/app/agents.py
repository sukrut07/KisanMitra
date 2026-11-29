"""Controlled multi-node agricultural agent harness with NLP extraction, derived tools, and grounded synthesis."""

from __future__ import annotations

from datetime import date
import json
import os
from typing import Any, Literal

import httpx
from pydantic import BaseModel

from . import intelligence
from .agronomy import CROP_CATALOG, compute_crop_stage
from .assistant import WATER
from .config import get_settings
from .db import actions, cases, cycles, farm_alerts, soil_reports, users
from .knowledge import retrieve_passages, sanitize_untrusted_excerpt
from .locales import Locale
from .nlp import ParsedQuery, extract_nlp_query

LOCALE_NAMES: dict[str, str] = {
    "en": "English",
    "mr": "Marathi",
    "hi": "Hindi",
    "gu": "Gujarati",
    "pa": "Punjabi",
    "kn": "Kannada",
    "ta": "Tamil",
    "te": "Telugu",
    "bn": "Bengali",
}

SUGGESTIONS: dict[str, list[str]] = {
    "en": [
        "How much water does my crop need today?",
        "Give me a full farm summary",
        "Check soil pH and 7-day weather",
        "Any expert replies or active alerts?",
    ],
    "mr": [
        "आज पिकाला किती पाणी द्यावे?",
        "माझ्या शेताचा संपूर्ण आढावा द्या",
        "मातीचा pH आणि ७ दिवसांचे हवामान सांगा",
        "तज्ज्ञांचा सल्ला किंवा सूचना आहेत का?",
    ],
    "hi": [
        "आज फसल को कितना पानी चाहिए?",
        "मेरे खेत का पूरा सारांश दें",
        "मिट्टी का pH और 7 दिन का मौसम बताएं",
        "कोई विशेषज्ञ सलाह या अलर्ट है?",
    ],
}


class IntentResult(BaseModel):
    topic: Literal["summary", "water", "weather", "crop", "review", "soil", "alert", "unknown"]


def _runtime_secret(env_name: str, settings_attr: str, default: str = "") -> str:
    """Resolve provider credentials, honoring pytest monkeypatches without hitting .env keys unexpectedly."""
    if "PYTEST_CURRENT_TEST" in os.environ:
        return (os.getenv(env_name) or default).strip()
    if env_name in os.environ and os.environ[env_name].strip():
        return os.environ[env_name].strip()
    return (getattr(get_settings(), settings_attr, "") or default).strip()


def _llm_classify_intent(question: str) -> tuple[str, str]:
    groq_key = _runtime_secret("GROQ_API_KEY", "groq_api_key")
    groq_model = _runtime_secret("GROQ_MODEL", "groq_model")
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
                            "summary, water, weather, crop, review, soil, alert, or unknown. Never invent measurements."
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

    gemini_key = _runtime_secret("GEMINI_API_KEY", "gemini_api_key")
    gemini_model = _runtime_secret("GEMINI_MODEL", "gemini_model", "gemini-2.5-flash")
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
                                        'Classify this agricultural question into JSON {"topic": ...} where topic is '
                                        "one of: summary, water, weather, crop, review, soil, alert, unknown.\nQuestion: "
                                        + question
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

    return "unknown", "local"


def classify_intent(question: str) -> tuple[str, str]:
    """Classify agricultural question intent via deterministic NLP and optional Groq/Gemini fallback."""
    nlp = extract_nlp_query(question)
    if nlp.is_meaningless:
        return "unknown", "nlp"
    if nlp.primary_topic != "unknown":
        return nlp.primary_topic, "nlp"
    return _llm_classify_intent(question)


def _compute_derived_metrics(
    s,
    farm: dict[str, Any],
    cycle: dict[str, Any] | None,
    stage_info: dict[str, Any] | None,
    nlp: ParsedQuery,
    today_date: date,
    forecast_loader,
    need_weather: bool,
) -> tuple[dict[str, Any], list[dict[str, str]], list[str]]:
    """Compute verified deterministic farm, climate, soil, case, and FAO-56 derived figures."""
    from sqlalchemy import select

    fid = farm["id"]
    derived: dict[str, Any] = {
        "farm_name": farm["name"],
        "district": farm["district"],
        "area": nlp.area or farm["area"],
        "unit": nlp.unit,
        "irrigation_method": nlp.irrigation_method or farm["irrigation"],
        "efficiency": nlp.efficiency,
    }
    evidence: list[dict[str, str]] = []
    nodes: list[str] = []

    target_crop = nlp.target_crop or (cycle["crop"] if cycle else "")
    if target_crop:
        catalog = CROP_CATALOG.get(target_crop, {})
        derived["crop"] = target_crop
        if catalog.get("ph_range"):
            derived["optimal_ph_range"] = catalog["ph_range"]
    if cycle and stage_info and (not nlp.target_crop or nlp.target_crop == cycle["crop"]):
        derived["variety"] = cycle["variety"]
        derived["sown"] = str(cycle["sown"])
        derived["stage"] = stage_info["stage"]
        derived["days_after_sowing"] = stage_info["days_after_sowing"]
        derived["kc"] = stage_info["kc"]
        nodes.append("crop_stage_node")
        evidence.append({
            "kind": "farm_cycle",
            "detail": f"{cycle['crop']} ({stage_info['stage']}, DAS {stage_info['days_after_sowing']}, Kc {stage_info['kc']})",
        })
    elif target_crop and target_crop in CROP_CATALOG:
        derived["kc"] = CROP_CATALOG[target_crop]["kc"]["mid"]
        nodes.append("crop_stage_node")

    next_action = (
        s.execute(
            select(actions.c.details, actions.c.stage, actions.c.due, actions.c.kind)
            .where(actions.c.farm_id == fid, actions.c.done.is_(False))
            .order_by(actions.c.due.asc())
            .limit(1)
        )
        .mappings()
        .first()
    )
    if next_action:
        derived["next_action"] = {
            "title": next_action["details"] or f"{next_action['kind']} ({next_action['stage'] or 'stage'})",
            "due": str(next_action["due"]),
            "kind": next_action["kind"],
        }

    # Weather + FAO-56 derived water calculations
    forecast_data = None
    if need_weather:
        nodes.append("climate_node")
        try:
            forecast = forecast_loader(s, farm)
            forecast_data = forecast
            days = forecast.get("days") or []
            hours = forecast.get("hours") or []
            idx = 1 if nlp.timeframe == "tomorrow" and len(days) > 1 else 0
            selected_day = next((d for d in days if d["date"] == today_date.isoformat()), None) if idx == 0 else None
            if not selected_day and days:
                selected_day = days[min(idx, len(days) - 1)]

            if selected_day and forecast.get("status") != "stale":
                derived["weather_status"] = forecast["status"]
                derived["weather_source"] = forecast["source"]
                derived["weather_fetched"] = forecast["fetched"]
                derived["forecast_date"] = selected_day["date"]
                derived["temp_max_c"] = selected_day["temp"]
                derived["forecast_rain_mm"] = selected_day["rain"]
                derived["et0_mm"] = selected_day["et0"]
                derived["temp_max_7d_c"] = round(max(d["temp"] for d in days), 1)
                derived["rain_total_7d_mm"] = round(sum(d["rain"] for d in days), 1)
                derived["dry_days_7d"] = sum(1 for d in days if float(d["rain"]) < 1.0)
                if hours:
                    winds = [float(h["wind"]) for h in hours[:24]]
                    humidities = [float(h["humidity"]) for h in hours[:24]]
                    derived["wind_max_24h_kmh"] = round(max(winds), 1)
                    derived["humidity_avg_24h_pct"] = round(sum(humidities) / len(humidities), 1)
                    derived["spray_window_safe"] = max(winds) <= 15.0 and float(selected_day["rain"]) < 2.0
                evidence.append({
                    "kind": "weather_forecast",
                    "detail": f"{selected_day['date']}: {selected_day['temp']}°C, rain {selected_day['rain']} mm, ET0 {selected_day['et0']} mm",
                    "url": forecast["source"],
                })
        except Exception:
            derived["weather_status"] = "provider_unavailable"

    if derived.get("et0_mm") is not None and derived.get("kc") is not None:
        eff_rain = nlp.rain_mm if nlp.rain_mm is not None else float(derived.get("forecast_rain_mm") or 0.0)
        eff = float(derived.get("efficiency") or 0.75)
        area_val = float(derived.get("area") or farm["area"] or 1.0)
        scenario = intelligence.Scenario(
            area=area_val,
            unit=nlp.unit,
            et0=float(derived["et0_mm"]),
            kc=float(derived["kc"]),
            rain=eff_rain,
            efficiency=eff,
        )
        calc = scenario.calculate()
        nodes.append("irrigation_math_node")
        derived["effective_rain_mm"] = round(eff_rain, 1)
        derived["deficit_mm"] = round(calc["deficit_mm"], 2)
        derived["litres"] = calc["litres"]
        derived["fao_source"] = calc["source"]
        evidence.append({
            "kind": "fao56_water_math",
            "detail": f"{calc['litres']:,} L ({calc['deficit_mm']:.1f} mm deficit for {area_val:g} {nlp.unit} at {round(eff * 100)}% eff.)",
            "url": calc["source"],
        })

    # Confirmed soil health card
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
        derived["soil_source"] = soil_row["source"]
        derived["soil_measured"] = str(soil_row["measured"])
        derived["soil_readings"] = [
            {"parameter": v["parameter"], "value": v["value"], "unit": v.get("unit", "")}
            for v in soil_row["values"][:6]
        ]

    # Latest case + expert review + unread alerts
    latest_case = (
        s.execute(
            select(cases.c.id, cases.c.reply, cases.c.reviewer, cases.c.screening, cases.c.created)
            .where(cases.c.farm_id == fid)
            .order_by(cases.c.id.desc())
            .limit(1)
        )
        .mappings()
        .first()
    )
    if latest_case:
        derived["latest_case"] = {
            "id": latest_case["id"],
            "reply": latest_case["reply"] or "",
            "reviewer": latest_case["reviewer"] or "",
            "screening": latest_case["screening"] or {},
        }

    open_alerts = (
        s.execute(
            select(farm_alerts.c.kind, farm_alerts.c.message, farm_alerts.c.severity)
            .where(farm_alerts.c.farm_id == fid, farm_alerts.c.read.is_(False))
            .order_by(farm_alerts.c.id.desc())
            .limit(3)
        )
        .mappings()
        .all()
    )
    if open_alerts:
        derived["unread_alerts"] = [dict(a) for a in open_alerts]

    return derived, evidence, nodes


def _build_deterministic_answer(
    topic: str,
    locale: str,
    derived: dict[str, Any],
    passages: list[Any],
    nlp: ParsedQuery,
) -> tuple[str, str, str]:
    """Compose a verified multilingual response strictly from derived metrics and reviewed passages."""
    source = ""
    uncertainty = "low"
    parts: list[str] = []

    if topic == "water":
        parts.append(WATER[locale])
        if "litres" in derived:
            if locale == "mr":
                parts.append(
                    f"गणित (FAO-56): {derived['area']:g} {derived['unit']} साठी आजचे अंदाजे पाणी "
                    f"{derived['litres']:,} लिटर आहे (तूट {derived['deficit_mm']} mm, ET0 {derived['et0_mm']} mm × "
                    f"Kc {derived['kc']}, प्रभावी पाऊस {derived['effective_rain_mm']} mm, कार्यक्षमता {round(derived['efficiency'] * 100)}%)."
                )
            elif locale == "hi":
                parts.append(
                    f"गणना (FAO-56): {derived['area']:g} {derived['unit']} के लिए अनुमानित सिंचाई "
                    f"{derived['litres']:,} लीटर है (कमी {derived['deficit_mm']} mm, ET0 {derived['et0_mm']} mm × "
                    f"Kc {derived['kc']}, प्रभावी वर्षा {derived['effective_rain_mm']} mm, दक्षता {round(derived['efficiency'] * 100)}%)."
                )
            else:
                parts.append(
                    f"Derived FAO-56 requirement: {derived['litres']:,} L for {derived['area']:g} {derived['unit']} "
                    f"({derived['deficit_mm']} mm deficit; ET0 {derived['et0_mm']} mm × Kc {derived['kc']} − "
                    f"{derived['effective_rain_mm']} mm rain at {round(derived['efficiency'] * 100)}% efficiency)."
                )
        source = intelligence.FAO
        uncertainty = "moderate"

    elif topic == "crop" and derived.get("crop"):
        base = f"{derived['crop']}"
        if derived.get("variety"):
            base += f" · {derived['variety']}"
        if derived.get("sown"):
            base += f" · {derived['sown']}"
        if derived.get("stage"):
            base += f" ({derived['stage']}, DAS {derived['days_after_sowing']}, Kc {derived['kc']})"
        elif derived.get("kc"):
            base += f" (mid Kc {derived['kc']})"
        parts.append(base)
        if derived.get("optimal_ph_range"):
            lo, hi = derived["optimal_ph_range"]
            parts.append(f"Optimal soil pH range: {lo}–{hi}." if locale == "en" else f"pH: {lo}–{hi}")
        if derived.get("next_action"):
            na = derived["next_action"]
            parts.append(f"Next calendar task: {na['title']} ({na['due']})." if locale == "en" else f"पुढील काम / अगला कार्य: {na['title']} ({na['due']})")
        source = "farm"

    elif topic == "weather":
        if derived.get("forecast_date"):
            if nlp.timeframe == "week":
                parts.append(
                    f"7-day outlook: up to {derived['temp_max_7d_c']} °C, total rain {derived['rain_total_7d_mm']} mm across {derived['dry_days_7d']} dry days."
                    if locale == "en"
                    else f"७ दिवस: कमाल {derived['temp_max_7d_c']} °C · एकूण पाऊस / बारिश {derived['rain_total_7d_mm']} mm · कोरडे दिवस {derived['dry_days_7d']}"
                )
            else:
                parts.append(
                    f"{derived['forecast_date']} · {derived['temp_max_c']} °C max · {derived['forecast_rain_mm']} mm rain · ET0 {derived['et0_mm']} mm"
                )
            if "spray_window_safe" in derived:
                if locale == "en":
                    parts.append(
                        "Wind and rain conditions are currently calm for spraying."
                        if derived["spray_window_safe"]
                        else f"High wind ({derived['wind_max_24h_kmh']} km/h) or rain — postpone spraying."
                    )
            source = derived.get("weather_source", intelligence.WEATHER)
            uncertainty = "moderate"
        else:
            uncertainty = "high"

    elif topic == "soil":
        if derived.get("soil_readings"):
            summary = ", ".join(f"{r['parameter']}={r['value']} {r['unit']}".strip() for r in derived["soil_readings"][:5])
            parts.append(f"{derived['soil_source']} ({derived['soil_measured']}): {summary}")
            if derived.get("optimal_ph_range"):
                ph_item = next((r for r in derived["soil_readings"] if "ph" in str(r["parameter"]).casefold()), None)
                if ph_item:
                    lo, hi = derived["optimal_ph_range"]
                    val = float(ph_item["value"])
                    note = "within optimal range" if lo <= val <= hi else ("slightly acidic" if val < lo else "slightly alkaline")
                    parts.append(f"Recorded pH {val} ({note} vs crop target {lo}–{hi}).")
            source = "soil_card"
        else:
            uncertainty = "high"

    elif topic == "review":
        lc = derived.get("latest_case")
        if lc and lc.get("reply"):
            parts.append(f"{lc['reply']} ({lc['reviewer']})")
            source = lc["reviewer"]
        elif lc:
            scr = lc.get("screening") or {}
            status = scr.get("status", "pending")
            label = scr.get("disease_label") or scr.get("top_label") or ""
            conf = scr.get("confidence")
            conf_txt = f" ({round(float(conf) * 100, 1)}%)" if isinstance(conf, (int, float)) else ""
            parts.append(
                f"Latest preliminary screening case #{lc['id']}: {label or status}{conf_txt} — awaiting human expert verification."
            )
            source = "farm_case"
            uncertainty = "moderate"
        else:
            uncertainty = "high"

    elif topic == "alert":
        alerts_list = derived.get("unread_alerts") or []
        if alerts_list:
            parts.extend(f"[{a['severity']}] {a['message']}" for a in alerts_list)
            source = "farm_alerts"
        elif derived.get("forecast_date"):
            parts.append(f"No unread alerts. Latest weather ({derived['forecast_date']}): {derived['temp_max_c']} °C, {derived['forecast_rain_mm']} mm rain.")
            source = derived.get("weather_source", "farm")
            uncertainty = "moderate"
        else:
            uncertainty = "high"

    elif topic == "summary":
        if derived.get("crop"):
            parts.append(
                f"{derived['farm_name']} ({derived['district']}): {derived['crop']}"
                + (f" — {derived['stage']} (DAS {derived['days_after_sowing']})" if derived.get("stage") else "")
            )
        if derived.get("forecast_date"):
            parts.append(f"Weather ({derived['forecast_date']}): {derived['temp_max_c']} °C, rain {derived['forecast_rain_mm']} mm")
        if "litres" in derived:
            parts.append(f"Derived irrigation (FAO-56): {derived['litres']:,} L ({derived['deficit_mm']} mm)")
        if derived.get("unread_alerts"):
            parts.append(f"Active alerts: {len(derived['unread_alerts'])} ({derived['unread_alerts'][0]['message']})")
        if derived.get("soil_readings"):
            parts.append(f"Soil card: {derived['soil_measured']}")
        if parts:
            source = derived.get("fao_source") or derived.get("weather_source") or "farm"
            uncertainty = "moderate"
        else:
            uncertainty = "high"

    if (topic in ("unknown", "knowledge") or not source) and passages:
        best = passages[0]
        parts.append(sanitize_untrusted_excerpt(best.text))
        source = str(best.source)
        uncertainty = "moderate"

    return " ".join(p for p in parts if p).strip(), source, uncertainty


def _synthesize_with_llm(
    question: str,
    locale: str,
    topic: str,
    derived: dict[str, Any],
    passages: list[Any],
    deterministic_answer: str,
    history: list[dict[str, str]] | None,
) -> tuple[str, str]:
    """Use Gemini or Groq strictly grounded in verified farm context to generate a clear conversational answer."""
    gemini_key = _runtime_secret("GEMINI_API_KEY", "gemini_api_key")
    gemini_model = _runtime_secret("GEMINI_MODEL", "gemini_model", "gemini-2.5-flash")
    groq_key = _runtime_secret("GROQ_API_KEY", "groq_api_key")
    groq_model = _runtime_secret("GROQ_MODEL", "groq_model")

    if not gemini_key and not (groq_key and groq_model):
        return deterministic_answer, "deterministic"

    lang_name = LOCALE_NAMES.get(locale, "English")
    excerpt_list = [
        {"title": p.title, "source": str(p.source), "text": sanitize_untrusted_excerpt(p.text)}
        for p in passages[:2]
    ]
    recent_turns = (history or [])[-4:]
    verified_payload = {
        "locale": locale,
        "language": lang_name,
        "topic": topic,
        "derived_farm_facts": derived,
        "knowledge_excerpts": excerpt_list,
        "baseline_verified_answer": deterministic_answer,
        "recent_conversation": recent_turns,
    }
    system_prompt = (
        f"You are KisanMitra's agricultural decision-support assistant. Reply strictly in {lang_name}. "
        "ONLY use verified numbers, dates, crops, alerts, and facts from the JSON context below — never invent "
        "measurements, weather forecasts, soil NPK values, confidence scores, or pesticide dosages. "
        "Keep answers concise (2 to 4 short sentences), clear, practical, and warm. "
        "For preliminary disease screenings, remind the farmer that an agricultural expert reviews the case. "
        + (
            f"Include the core water-planning guidance ({WATER.get(locale, '')}) when topic is water."
            if topic == "water"
            else ""
        )
    )
    user_prompt = f"VERIFIED_CONTEXT:\n{json.dumps(verified_payload, ensure_ascii=False)}\n\nUSER_QUESTION: {question}"

    if gemini_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{gemini_model}:generateContent"
            response = httpx.post(
                url,
                params={"key": gemini_key},
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {"temperature": 0.2, "maxOutputTokens": 320},
                },
                timeout=8,
            )
            response.raise_for_status()
            text = " ".join(response.json()["candidates"][0]["content"]["parts"][0]["text"].split())
            if text:
                if topic == "water" and WATER.get(locale) and "पाणी" not in text and locale == "mr":
                    text = f"{text} ({WATER['mr']})"
                return text, "Gemini"
        except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
            pass

    if groq_key and groq_model:
        try:
            response = httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": "Bearer " + groq_key},
                json={
                    "model": groq_model,
                    "temperature": 0.2,
                    "max_tokens": 320,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
                timeout=8,
            )
            response.raise_for_status()
            text = " ".join(response.json()["choices"][0]["message"]["content"].split())
            if text:
                if topic == "water" and WATER.get(locale) and "पाणी" not in text and locale == "mr":
                    text = f"{text} ({WATER['mr']})"
                return text, "Groq"
        except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
            pass

    return deterministic_answer, "deterministic"


def run_farm_agent(
    s,
    farm: dict[str, Any],
    question: str,
    locale: Locale,
    today_date: date,
    forecast_loader,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Execute NLP extraction, derived farm calculations, RAG retrieval, and grounded synthesis."""
    from sqlalchemy import select

    fid = farm["id"]
    cycle = (
        s.execute(select(cycles).where(cycles.c.farm_id == fid).order_by(cycles.c.id.desc()))
        .mappings()
        .first()
    )
    stage_info = compute_crop_stage(cycle["crop"], cycle["sown"], today_date) if cycle else None

    nlp = extract_nlp_query(
        question,
        default_crop=cycle["crop"] if cycle else "",
        default_area=float(farm.get("area") or 1.0),
        default_irrigation=str(farm.get("irrigation") or "Drip"),
    )
    classifier = "nlp"
    topic = nlp.primary_topic
    if nlp.is_meaningless:
        topic = "unknown"
    elif topic == "unknown":
        llm_topic, llm_cls = _llm_classify_intent(question)
        if llm_topic != "unknown":
            topic = llm_topic  # type: ignore[assignment]
            classifier = llm_cls

    trace = ["farm_access", classifier, topic]
    nodes_executed = ["farm_context_node", "nlp_extract_node"]

    need_weather = topic in ("weather", "water", "summary", "alert") or nlp.rain_mm is not None or nlp.area is not None
    derived, evidence, calc_nodes = _compute_derived_metrics(
        s, farm, cycle, stage_info, nlp, today_date, forecast_loader, need_weather
    )
    nodes_executed.extend(calc_nodes)
    if derived.get("weather_status") == "provider_unavailable":
        trace.append("provider_unavailable")

    # Always pull applicable reviewed knowledge passages for enrichment/RAG fallback
    crop_name = nlp.target_crop or (cycle["crop"] if cycle else "*")
    stage_name = stage_info["stage"] if stage_info else "all"
    org_name = s.execute(select(users.c.org).where(users.c.id == farm["owner"])).scalar_one()
    passages = retrieve_passages(
        question,
        locale,
        crop_name,
        farm["district"],
        today_date,
        org=org_name,
        stage=stage_name,
        s=s,
    )
    if topic == "unknown" or nlp.requires_derived_math or passages:
        nodes_executed.append("agronomy_rag_node")
        trace.append("knowledge_retrieval")
    for p in passages[:2]:
        evidence.append({"kind": "knowledge_excerpt", "detail": p.title, "url": str(p.source)})

    deterministic_answer, source, uncertainty = _build_deterministic_answer(
        topic, locale, derived, passages, nlp
    )
    if topic == "unknown" and source:
        topic = "knowledge"
        trace[2] = "knowledge"

    nodes_executed.append("verification_node")
    answer = deterministic_answer
    answer_provider = "deterministic"

    if source:
        trace.append("cited")
        answer, answer_provider = _synthesize_with_llm(
            question, locale, topic, derived, passages, deterministic_answer, history
        )
    else:
        trace.append("refer_to_expert")
        uncertainty = "high"

    if derived.get("soil_readings"):
        nodes_executed.append("soil_intelligence_node")
    if topic == "review":
        nodes_executed.append("expert_case_node")

    nodes_executed.append("communication_node")
    return {
        "answer": answer,
        "source": source,
        "intent": topic,
        "trace": trace,
        "nodes": list(dict.fromkeys(nodes_executed)),
        "uncertainty": uncertainty,
        "evidence": evidence,
        "provider": classifier,
        "answer_provider": answer_provider,
        "nlp": nlp.model_dump(),
        "derived": derived,
        "suggestions": SUGGESTIONS.get(locale, SUGGESTIONS["en"]),
    }
