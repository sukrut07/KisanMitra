from datetime import date

import httpx

from app import intelligence
from app.nlp import extract_nlp_query
from tests.test_workflow import clients  # noqa: F401


def test_nlp_extracts_derived_irrigation_and_crop_entities():
    parsed = extract_nlp_query(
        "Tomorrow for 2.5 acres tomato with 10 mm rain on drip, how much water?",
        default_crop="onion",
        default_area=1.0,
        default_irrigation="Flood",
    )
    assert parsed.primary_topic == "water"
    assert parsed.target_crop == "tomato"
    assert parsed.area == 2.5
    assert parsed.unit == "acre"
    assert parsed.rain_mm == 10.0
    assert parsed.irrigation_method == "drip"
    assert parsed.efficiency == 0.88
    assert parsed.timeframe == "tomorrow"
    assert parsed.requires_derived_math is True


def test_assistant_computes_derived_fao56_and_supports_history_and_gemini(clients, monkeypatch):  # noqa: F811
    owner, _other, _expert, _remote = clients
    fid = owner.post(
        "farms",
        json=dict(
            name="Satara plot",
            district="Satara",
            lat=17.68,
            lon=74.0,
            soil="Loam",
            area=2.0,
            irrigation="Drip",
            crop="tomato",
            sown="2026-10-01",
        ),
    ).json()["id"]

    # Mock Open-Meteo live forecast for deterministic derived FAO-56 check
    today_iso = date.today().isoformat()
    sample_forecast = {
        "hours": [{"time": f"{today_iso}T09:00", "temp": 29.0, "humidity": 55, "rain_probability": 10, "wind": 8.0}],
        "days": [
            {"date": today_iso, "temp": 31.5, "rain": 2.0, "et0": 5.0},
            {"date": "2099-01-02", "temp": 32.0, "rain": 0.0, "et0": 5.2},
            {"date": "2099-01-03", "temp": 31.0, "rain": 0.0, "et0": 5.0},
            {"date": "2099-01-04", "temp": 30.0, "rain": 0.0, "et0": 4.8},
            {"date": "2099-01-05", "temp": 30.0, "rain": 0.0, "et0": 4.9},
            {"date": "2099-01-06", "temp": 31.0, "rain": 0.0, "et0": 5.1},
            {"date": "2099-01-07", "temp": 31.0, "rain": 0.0, "et0": 5.0},
        ],
        "fetched": f"{today_iso}T08:00:00+00:00",
        "source": intelligence.WEATHER,
        "status": "live",
    }
    monkeypatch.setattr("app.main.farm_forecast", lambda s, farm: sample_forecast)

    # Without LLM key: derived litres & NLP overrides compute cleanly
    res = owner.post(
        f"farms/{fid}/ask",
        json={
            "question": "How much water for 2.5 acres with 1 mm rain on drip?",
            "locale": "en",
            "history": [{"role": "user", "text": "Hello"}],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "water"
    assert body["nlp"]["area"] == 2.5
    assert body["nlp"]["rain_mm"] == 1.0
    assert body["derived"]["litres"] > 0
    assert body["derived"]["deficit_mm"] > 0
    assert "Derived FAO-56 requirement" in body["answer"]
    assert body["answer_provider"] == "deterministic"
    assert len(body["suggestions"]) >= 3

    # Summary intent aggregates crop + weather + water
    summary_res = owner.post(
        f"farms/{fid}/ask",
        json={"question": "Give me a full farm summary today", "locale": "en"},
    )
    assert summary_res.status_code == 200
    sbody = summary_res.json()
    assert sbody["intent"] == "summary"
    assert "Satara plot" in sbody["answer"]
    assert sbody["derived"]["temp_max_c"] == 31.5

    # Mocked Gemini synthesis uses grounded verified context
    class FakeGeminiResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {"text": "Grounded Gemini answer: irrigate today based on FAO-56."}
                            ]
                        }
                    }
                ]
            }

    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")
    monkeypatch.setattr("app.agents.httpx.post", lambda *a, **kw: FakeGeminiResp())
    gem_res = owner.post(
        f"farms/{fid}/ask",
        json={"question": "Give me a full farm summary today", "locale": "en"},
    ).json()
    assert gem_res["answer_provider"] == "Gemini"
    assert "Grounded Gemini answer" in gem_res["answer"]

    # Gibberish still falls through cleanly to refer_to_expert
    unk = owner.post(
        f"farms/{fid}/ask",
        json={"question": "xyz", "locale": "mr"},
    ).json()
    assert unk["trace"][-1] == "refer_to_expert"
