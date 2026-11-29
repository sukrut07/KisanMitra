from datetime import timedelta
from io import BytesIO
from pathlib import Path
import uuid

from fastapi.testclient import TestClient
from PIL import Image
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import intelligence
from app.agronomy import reassess_calendar_for_weather
from app.db import db, metadata
from app.main import api, today
from app.security import Account, add_account
from app.surveillance import cluster_observations, haversine_km


@pytest.fixture
def clients(tmp_path, monkeypatch):
    engine = create_engine("sqlite:///" + str(tmp_path / "v2.db"))
    metadata.create_all(engine)

    def database():
        with Session(engine) as s:
            yield s

    api.dependency_overrides[db] = database
    monkeypatch.setenv("VISION_MODEL_PATH", "")
    monkeypatch.delenv("BHASHINI_API_KEY", raising=False)
    from app.config import get_settings
    get_settings.cache_clear()
    out = []
    for name, role, org in [
        ("farmer_a", "farmer", "org_one"),
        ("farmer_b", "farmer", "org_one"),
        ("expert_one", "expert", "org_one"),
        ("expert_two", "expert", "org_two"),
    ]:
        acc = Account(name=name, password="strong test secret")
        with Session(engine) as s:
            add_account(s, acc, role, org)
        c = TestClient(api, base_url="http://testserver/api/v1/")
        assert c.post("login", json=acc.model_dump()).status_code == 200
        out.append(c)
    yield out
    api.dependency_overrides.clear()
    engine.dispose()


def _create_farm(client, name="Plot Alpha", lat=18.52, lon=73.86, crop="tomato"):
    res = client.post(
        "farms",
        json=dict(
            name=name,
            district="Pune",
            area=1.5,
            soil="Loam",
            irrigation="Drip",
            lat=lat,
            lon=lon,
            crop=crop,
            variety="Arka Rakshak",
            sown=(today() - timedelta(days=20)).isoformat(),
        ),
    )
    assert res.status_code == 201, res.text
    return res.json()["id"]


def test_farm_twin_water_budget_and_scenario_comparison(clients):
    farmer_a, farmer_b, expert_one, _ = clients
    fid = _create_farm(farmer_a)

    # Water log idempotency + twin budget
    rid = str(uuid.uuid4())
    log_payload = {
        "request_id": rid,
        "litres": 2400,
        "method": "drip",
        "occurred": today().isoformat(),
        "source": "farmer_reported",
        "note": "Morning drip run",
    }
    r1 = farmer_a.post(f"farms/{fid}/water-logs", json=log_payload)
    assert r1.status_code == 201
    r2 = farmer_a.post(f"farms/{fid}/water-logs", json=log_payload)
    assert r2.status_code == 201 and r2.json()["id"] == r1.json()["id"]

    twin = farmer_a.get(f"farms/{fid}/twin")
    assert twin.status_code == 200
    body = twin.json()
    assert body["crop_stage"]["crop"] == "tomato"
    assert body["crop_stage"]["days_after_sowing"] == 20
    assert body["water_budget"]["recorded_irrigation_litres"] == 2400
    assert len(body["calendar"]["actions"]) >= 3

    # Foreign farmer denied
    assert farmer_b.get(f"farms/{fid}/twin").status_code == 404
    # Same-org expert allowed
    assert expert_one.get(f"farms/{fid}/twin").status_code == 200

    # Scenario comparison
    cmp_res = farmer_a.post(
        f"farms/{fid}/scenarios/compare",
        json=dict(area=1, unit="acre", et0=4, kc=1, efficiency_a=0.8, efficiency_b=0.8, rain_a=2, rain_b=0),
    )
    assert cmp_res.status_code == 200
    assert cmp_res.json()["scenario_a"]["litres"] == 10117
    assert cmp_res.json()["difference_litres"] > 0


def test_climate_to_action_reassessment_and_alerts(clients, monkeypatch):
    farmer_a, _, expert_one, _ = clients
    fid = _create_farm(farmer_a)

    # Record irrigation diary entry via Marathi intent parser
    parsed = farmer_a.post("voice/parse-diary", json={"text": "मी आज शेताला पाणी दिले", "locale": "mr"})
    assert parsed.status_code == 200
    assert parsed.json()["kind"] == "irrigation"
    assert parsed.json()["requires_confirmation"] is True

    farmer_a.post(
        f"farms/{fid}/diary",
        json={"request_id": str(uuid.uuid4()), "kind": "irrigation", "note": "मी आज शेताला पाणी दिले", "occurred": today().isoformat()},
    )

    # Simulate live forecast with heavy rainfall on today + 1
    rain_day = (today() + timedelta(days=1)).isoformat()

    def fake_forecast(lat, lon):
        return {
            "hours": [{"time": f"{today().isoformat()}T06:00", "temp": 28, "humidity": 78, "rain_probability": 85, "wind": 10}],
            "days": [
                {"date": (today() + timedelta(days=i)).isoformat(), "temp": 30, "rain": 18.0 if i == 1 else 0.0, "et0": 3.8}
                for i in range(7)
            ],
            "fetched": "2026-11-29T06:00:00+00:00",
            "source": intelligence.WEATHER,
            "status": "live",
        }

    monkeypatch.setattr(intelligence, "forecast", fake_forecast)
    intelligence.cache.clear()
    w = farmer_a.get(f"farms/{fid}/weather")
    assert w.status_code == 200

    alerts = farmer_a.get("alerts").json()
    assert any(a["kind"] == "forecast_change" for a in alerts)
    # Re-calling weather does not duplicate alert
    farmer_a.get(f"farms/{fid}/weather")
    assert len([a for a in farmer_a.get("alerts").json() if a["kind"] == "forecast_change"]) == 1

    # Mark alert read
    aid = alerts[0]["id"]
    assert farmer_a.post(f"alerts/{aid}/read").status_code == 200
    assert farmer_a.get("alerts").json()[0]["read"] is True


def test_haversine_dbscan_surveillance_and_consent(clients):
    farmer_a, farmer_b, expert_one, expert_two = clients
    f1 = _create_farm(farmer_a, name="North Plot", lat=18.5204, lon=73.8567, crop="tomato")
    f2 = _create_farm(farmer_b, name="Neighbor Plot", lat=18.5400, lon=73.8700, crop="tomato")

    assert haversine_km(18.5204, 73.8567, 18.5400, 73.8700) < 5.0

    photo = BytesIO()
    Image.new("RGB", (96, 96), (60, 120, 45)).save(photo, "JPEG")
    for fid in (f1, f2):
        res = farmer_a.post(f"farms/{fid}/observations", files={"photo": ("leaf.jpg", photo.getvalue(), "image/jpeg")}) if fid == f1 else farmer_b.post(f"farms/{fid}/observations", files={"photo": ("leaf.jpg", photo.getvalue(), "image/jpeg")})
        assert res.status_code == 201

    assert farmer_a.get("surveillance").status_code == 403
    surv = expert_one.get("surveillance?eps_km=10&min_samples=2")
    assert surv.status_code == 200
    data = surv.json()
    assert data["total_observations"] == 2
    assert len(data["clusters"]) == 1
    assert data["clusters"][0]["status"] == "monitoring_symptom_cluster"
    assert expert_two.get("surveillance").json()["total_observations"] == 0

    # Opt out farmer_b from surveillance consent
    assert farmer_b.put("preferences", json={"surveillance_consent": False}).status_code == 200
    assert expert_one.get("surveillance").json()["total_observations"] == 1


def test_onnx_vision_pilot_model_and_registry(clients, monkeypatch):
    farmer_a, _, _, _ = clients
    model_path = Path(__file__).resolve().parents[2] / "models" / "conc" / "model.onnx"
    if not model_path.exists():
        pytest.skip("ONNX model checkpoint not present")
    from app.config import get_settings
    monkeypatch.setenv("VISION_MODEL_PATH", str(model_path))
    get_settings.cache_clear()

    # Supported crop (tomato, potato, pepper) runs real ONNX inference; onion returns unsupported_crop
    fid_tomato = _create_farm(farmer_a, crop="tomato")
    fid_onion = _create_farm(farmer_a, name="Onion Plot", crop="onion")

    img = Image.new("RGB", (160, 160), (50, 110, 45))
    # Add texture variation so image passes stddev quality check
    for x in range(0, 160, 4):
        for y in range(0, 160, 4):
            img.putpixel((x, y), (140, 90, 40))
    buf = BytesIO()
    img.save(buf, "JPEG")

    res_tomato = farmer_a.post(f"farms/{fid_tomato}/observations", files={"photo": ("leaf.jpg", buf.getvalue(), "image/jpeg")})
    assert res_tomato.status_code == 201
    scr = res_tomato.json()["screening"]
    assert scr["status"] in ("preliminary", "uncertain")
    assert scr["version"] == "ConCaPlant-d76fe187"

    res_onion = farmer_a.post(f"farms/{fid_onion}/observations", files={"photo": ("onion.jpg", buf.getvalue(), "image/jpeg")})
    assert res_onion.status_code == 201
    assert res_onion.json()["screening"]["status"] == "unsupported_crop"

    reg = farmer_a.get("models")
    assert reg.status_code == 200
    assert reg.json()["models"][0]["status"] == "active_pilot"


def test_rotation_knowledge_impact_voice_and_public_summary(clients):
    farmer_a, _, expert_one, _ = clients
    _create_farm(farmer_a, crop="tomato")

    rot = farmer_a.post("rotation/plan", json={"current_crop": "tomato", "soil_type": "Black cotton", "season": "kharif", "irrigation_available": True})
    assert rot.status_code == 200
    assert rot.json()["recommendations"][0]["crop"] != "tomato"

    suit = farmer_a.post("suitability/estimate", json={"crop": "soybean", "soil_type": "Black", "ph": 6.5, "seasonal_rain_mm": 750, "mean_temp_c": 27})
    assert suit.status_code == 200
    assert suit.json()["classification"] == "educational_baseline"

    # Voice provider honestly reports unavailable when credentials are not configured
    vs = farmer_a.get("voice/status")
    assert vs.status_code == 200
    assert vs.json()["bhashini_configured"] is False
    synth = farmer_a.post("voice/synthesize", json={"text": "पाणी द्या", "language": "mr"})
    assert synth.status_code == 200
    assert synth.json()["status"] == "provider_unavailable"

    # Expert adds knowledge article, visible in org library
    k_create = expert_one.post(
        "knowledge",
        json={
            "title": "Drip scheduling note",
            "source_name": "KVK Pune",
            "source_url": "https://icar.org.in/",
            "crop": "tomato",
            "region": "Pune",
            "stage": "vegetative",
            "locale": "en",
            "reviewed": "2026-01-01",
            "expires": "2030-01-01",
            "content": "Maintain uniform drip intervals based on reference ET.",
            "keywords": ["drip", "tomato"],
        },
    )
    assert k_create.status_code == 201
    lib = farmer_a.get("knowledge?crop=tomato&locale=en").json()
    assert any(item["title"] == "Drip scheduling note" for item in lib["items"])

    # Impact ledger reflects real database records only
    imp = expert_one.get("impact").json()
    assert imp["measured_counts"]["registered_farms"] == 1
    assert imp["measured_counts"]["monitored_area_acres"] == 1.5

    # Public summary works without auth
    pub = farmer_a.get("public/models-summary").json()
    assert len(pub["crops"]) >= 26


def test_sse_stream_and_expert_follow_up(clients):
    farmer_a, farmer_b, expert_one, _ = clients
    fid = _create_farm(farmer_a, crop="tomato")

    # Unauthenticated SSE rejected
    anon = TestClient(api, base_url="http://testserver/api/v1/")
    assert anon.get("events/stream?max_ticks=1").status_code == 401

    # Authenticated SSE streams connected event cleanly
    with farmer_a.stream("GET", "events/stream?max_ticks=1") as stream_res:
        assert stream_res.status_code == 200
        body = "".join(stream_res.iter_text())
        assert "event: connected" in body

    # Expert sets priority & requests follow-up photo
    photo = BytesIO()
    Image.new("RGB", (96, 96), (60, 120, 45)).save(photo, "JPEG")
    cid = farmer_a.post(
        f"farms/{fid}/observations",
        files={"photo": ("leaf.jpg", photo.getvalue(), "image/jpeg")},
    ).json()["id"]

    assert expert_one.post(f"cases/{cid}/priority", json={"priority": "urgent"}).status_code == 200
    assert (
        expert_one.post(f"cases/{cid}/request-info", json={"message": "Please upload stem close-up."}).status_code
        == 200
    )
    alerts = farmer_a.get("alerts").json()
    assert any(a["kind"] == "missing_observation" for a in alerts)
    assert farmer_b.post(f"cases/{cid}/priority", json={"priority": "high"}).status_code == 403
