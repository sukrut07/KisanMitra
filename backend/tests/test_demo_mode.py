import os
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import db, metadata
from app.main import api


def _make_jpeg_bytes() -> bytes:
    buf = BytesIO()
    Image.new("RGB", (64, 64), (72, 132, 68)).save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture
def demo_clients(tmp_path, monkeypatch):
    demo_db = tmp_path / "demo_isolated.db"
    main_db = tmp_path / "main_prod.db"
    engine_demo = create_engine(f"sqlite:///{demo_db}")
    engine_main = create_engine(f"sqlite:///{main_db}")
    metadata.create_all(engine_demo)
    metadata.create_all(engine_main)

    monkeypatch.setenv("DEMO_MODE", "true")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{main_db}")
    monkeypatch.setenv("DEMO_DATABASE_URL", f"sqlite:///{demo_db}")
    monkeypatch.delenv("VISION_MODEL_PATH", raising=False)
    get_settings.cache_clear()

    def override_db():
        with Session(engine_demo) as s:
            yield s

    api.dependency_overrides[db] = override_db
    yield engine_demo, engine_main
    api.dependency_overrides.clear()
    get_settings.cache_clear()
    engine_demo.dispose()
    engine_main.dispose()


def test_demo_mode_disabled_returns_404_on_demo_session(tmp_path, monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "false")
    get_settings.cache_clear()
    engine = create_engine(f"sqlite:///{tmp_path / 'normal.db'}")
    metadata.create_all(engine)

    def override_db():
        with Session(engine) as s:
            yield s

    api.dependency_overrides[db] = override_db
    client = TestClient(api, base_url="http://testserver/api/v1/")
    assert client.get("demo/status").json() == {"enabled": False}
    assert client.post("demo/session?workspace=farmer").status_code == 404
    api.dependency_overrides.clear()
    get_settings.cache_clear()
    engine.dispose()


def test_demo_mode_creates_isolated_org_and_supports_farmer_expert_roundtrip(demo_clients):
    _, engine_main = demo_clients
    c_browser_a = TestClient(api, base_url="http://testserver/api/v1/")
    c_browser_b = TestClient(api, base_url="http://testserver/api/v1/")

    assert c_browser_a.get("demo/status").json() == {"enabled": True}

    s1 = c_browser_a.post("demo/session?workspace=farmer")
    assert s1.status_code == 200
    assert s1.json() == {"created": True}

    # Re-entering expert workspace in same browser reuses the paired org session
    s1_expert = c_browser_a.post("demo/session?workspace=expert")
    assert s1_expert.status_code == 200
    assert s1_expert.json() == {"created": False}

    # Separate browser gets its own isolated Demo org
    s2 = c_browser_b.post("demo/session?workspace=farmer")
    assert s2.status_code == 200 and s2.json() == {"created": True}

    # Farmer reads seeded demo farms (tomato, potato, pepper) in org A
    f_state = c_browser_a.get("workspace?workspace=farmer")
    assert f_state.status_code == 200
    f_data = f_state.json()
    assert f_data["user"]["role"] == "farmer"
    assert len(f_data["farms"]) == 5
    assert {c["crop"] for c in f_data["cycles"]} == {"tomato", "potato", "pepper", "onion", "okra"}
    fid = f_data["farms"][0]["id"]

    # Farmer submits crop observation
    obs = c_browser_a.post(
        f"farms/{fid}/observations?workspace=farmer",
        files={"photo": ("leaf.jpg", _make_jpeg_bytes(), "image/jpeg")},
        data={"note": "Yellow spots on lower tomato leaves"},
    )
    assert obs.status_code == 201
    cid = obs.json()["id"]

    # Expert in browser A sees the observation; browser B does not
    e_state_a = c_browser_a.get("workspace?workspace=expert").json()
    e_state_b = c_browser_b.get("workspace?workspace=farmer").json()
    assert any(c["id"] == cid for c in e_state_a["cases"])
    assert not any(c["id"] == cid for c in e_state_b["cases"])

    # Expert reviews observation; farmer sees reply
    rev = c_browser_a.post(
        f"cases/{cid}/review?workspace=expert",
        json={"reply": "Prune affected lower leaves and check drainage before irrigation."},
    )
    assert rev.status_code == 200
    refreshed = c_browser_a.get("workspace?workspace=farmer").json()
    assert refreshed["cases"][0]["reply"].startswith("Prune affected lower leaves")

    # Main production database untouched
    with Session(engine_main) as ms:
        from sqlalchemy import select, func
        from app.db import users
        assert ms.scalar(select(func.count()).select_from(users)) == 0
