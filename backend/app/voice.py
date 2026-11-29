"""Voice provider abstraction (BHASHINI backend adapter) and multilingual diary intent parser."""

import base64
import re
from .locales import Locale, LOCALES
from functools import lru_cache
import time
from typing import Any, Literal

import httpx

from .config import get_settings

BHASHINI_PORTAL = "https://bhashini-developer-portal.bhashini.co.in/"

DIARY_RULES = [
    ("irrigation", re.compile(r"irrigat|watered|drip|पाणी|सिंचन|पानी|सिंचाई|सिंचित", re.IGNORECASE)),
    ("inspection", re.compile(r"inspect|spot|spots|leaf|pest|blight|डाग|निरीक्षण|धब्ब|रोग|कीड", re.IGNORECASE)),
    ("planting", re.compile(r"plant|sow|transplanted|पेरणी|लागवड|बुवाई|रोपाई", re.IGNORECASE)),
    ("harvest", re.compile(r"harvest|picked|कापणी|तोडणी|कटाई|तुड़ाई", re.IGNORECASE)),
]


@lru_cache(maxsize=64)
def discover(task: str, source: str, target: str, time_bucket: int):
    cfg = get_settings()
    language = {"sourceLanguage": source}
    if target:
        language["targetLanguage"] = target
    response = httpx.post("https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline",
        headers={"userID": cfg.bhashini_user_id, "ulcaApiKey": cfg.bhashini_api_key},
        json={"pipelineTasks": [{"taskType": task, "config": {"language": language}}],
              "pipelineRequestConfig": {"pipelineId": cfg.bhashini_pipeline_id}}, timeout=8)
    response.raise_for_status()
    data = response.json()
    for group in data["pipelineResponseConfig"]:
        if group["taskType"] != task:
            continue
        for service in group["config"]:
            if all(service["language"].get(k) == v for k, v in language.items()):
                endpoint = data["pipelineInferenceAPIEndPoint"]
                key = endpoint["inferenceApiKey"]
                return service["serviceId"], endpoint["callbackUrl"], {key["name"]: key["value"]}
    raise ValueError("No matching service")


def compute(task, source, inputs, options=None, target=""):
    service, endpoint, headers = discover(task, source, target, int(time.time()) // 300)
    language = {"sourceLanguage": source}
    if target:
        language["targetLanguage"] = target
    config = {"language": language, "serviceId": service, **(options or {})}
    response = httpx.post(endpoint, headers=headers, json={
        "pipelineTasks": [{"taskType": task, "config": config}], "inputData": inputs
    }, timeout=12)
    response.raise_for_status()
    return response.json()["pipelineResponse"][0]


def get_voice_status(language: Locale = "en") -> dict[str, Any]:
    cfg = get_settings()
    configured = bool(cfg.bhashini_user_id and cfg.bhashini_api_key and cfg.bhashini_pipeline_id)
    available = []
    if configured:
        for task in ("asr", "tts"):
            try:
                discover(task, language, "", int(time.time()) // 300)
                available.append(task)
            except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
                pass
    return {"provider": "bhashini" if available else "browser_fallback",
            "bhashini_configured": configured, "requested_locale": language,
            "interface_locales": LOCALES, "available_tasks": available, "portal": BHASHINI_PORTAL,
            "status": "ready" if available else "provider_unavailable"}


def transcribe_audio(audio_bytes: bytes, language: Locale) -> dict[str, Any]:
    """Transcribe uploaded audio via BHASHINI when configured, or signal fallback explicitly."""
    cfg = get_settings()
    if not (cfg.bhashini_user_id and cfg.bhashini_api_key and cfg.bhashini_pipeline_id):
        return {
            "status": "provider_unavailable",
            "fallback": "web_speech_or_text",
            "message": "BHASHINI server credentials are not configured. Use browser dictation where supported or edit text directly.",
            "transcript": "",
        }
    if not audio_bytes:
        return {"status": "invalid_audio", "transcript": ""}

    encoded = base64.b64encode(audio_bytes).decode("ascii")
    try:
        result = compute("asr", language, {"audio": [{"audioContent": encoded}]},
                         {"audioFormat": "wav", "samplingRate": 16000})
        transcript = result["output"][0]["source"]
        return {"status": "ok", "provider": "bhashini", "transcript": transcript}
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        return {
            "status": "provider_unavailable",
            "fallback": "web_speech_or_text",
            "message": "BHASHINI inference endpoint did not return a valid transcript.",
            "transcript": "",
        }


def synthesize_speech(text: str, language: Locale) -> dict[str, Any]:
    """Synthesize spoken audio via BHASHINI when configured, or return fallback guidance."""
    cfg = get_settings()
    if not (cfg.bhashini_user_id and cfg.bhashini_api_key and cfg.bhashini_pipeline_id):
        return {
            "status": "provider_unavailable",
            "fallback": "browser_speech_synthesis",
            "message": "BHASHINI TTS credentials are not configured; using browser SpeechSynthesis fallback when available.",
        }
    try:
        result = compute("tts", language, {"input": [{"source": text[:1000]}]}, {"gender": "female"})
        audio_b64 = result["audio"][0]["audioContent"]
        return {
            "status": "ok",
            "provider": "bhashini",
            "audio_base64": audio_b64,
            "mime": "audio/wav",
        }
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        return {
            "status": "provider_unavailable",
            "fallback": "browser_speech_synthesis",
            "message": "BHASHINI TTS service unavailable.",
        }


def parse_diary_intent(text: str, locale: str = "en") -> dict[str, Any]:
    """Extract structured farm activity kind and metadata from multilingual spoken/typed diary notes."""
    cleaned = text.strip()
    detected_kind = "general"
    for kind, pattern in DIARY_RULES:
        if pattern.search(cleaned):
            detected_kind = kind
            break

    litres_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:l|litres|liters|लिटर|लीटर)", cleaned, re.IGNORECASE)
    extracted_litres = float(litres_match.group(1)) if litres_match else None

    return {
        "transcript": cleaned,
        "locale": locale,
        "kind": detected_kind,
        "extracted_litres": extracted_litres,
        "requires_confirmation": True,
        "confidence": "rule_matched" if detected_kind != "general" else "ambiguous_requires_review",
    }
