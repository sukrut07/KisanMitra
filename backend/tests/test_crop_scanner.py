from datetime import timedelta
from io import BytesIO
from pathlib import Path
import time

from fastapi.testclient import TestClient
from PIL import Image, ImageFilter
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import db, metadata
from app.main import api, today
from app.onnx_vision import get_model_readiness
from app.security import Account, add_account

REPO_ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = REPO_ROOT / "models" / "conc" / "model.onnx"
DEMO_CROPS_DIR = REPO_ROOT / "frontend" / "public" / "demo-crops"


@pytest.fixture
def scanner_clients(tmp_path, monkeypatch):
    assert MODEL_PATH.exists(), f"Missing ONNX checkpoint at {MODEL_PATH}"
    monkeypatch.setenv("VISION_MODEL_PATH", str(MODEL_PATH))
    get_settings.cache_clear()

    engine = create_engine("sqlite:///" + str(tmp_path / "scanner.db"))
    metadata.create_all(engine)

    def override_db():
        with Session(engine) as s:
            yield s

    api.dependency_overrides[db] = override_db
    clients = []
    for name, role, org in [("scanner_farmer", "farmer", "org_scan"), ("scanner_expert", "expert", "org_scan")]:
        acc = Account(name=name, password="strong scanner pass")
        with Session(engine) as s:
            add_account(s, acc, role, org)
        c = TestClient(api, base_url="http://testserver/api/v1/")
        assert c.post("login", json=acc.model_dump()).status_code == 200
        clients.append(c)

    yield clients
    api.dependency_overrides.clear()
    get_settings.cache_clear()
    engine.dispose()


def _create_plot(client, crop: str, name: str):
    res = client.post(
        "farms",
        json=dict(
            name=name,
            district="Pune",
            area=1.5,
            soil="Loam",
            irrigation="Drip",
            lat=18.52,
            lon=73.86,
            crop=crop,
            variety="",
            sown=(today() - timedelta(days=20)).isoformat(),
        ),
    )
    assert res.status_code == 201
    return res.json()["id"]


def test_real_onnx_model_readiness_and_inference_across_crops(scanner_clients):
    farmer, expert = scanner_clients

    # Readiness & registry checks
    readiness = get_model_readiness(str(MODEL_PATH))
    assert readiness["configured"] is True
    assert readiness["loaded"] is True
    assert readiness["class_count"] == 15
    reg = farmer.get("models").json()["models"][0]
    assert reg["status"] == "active_pilot"
    assert reg["loaded"] is True

    # Real PlantVillage samples for Tomato, Potato, and Bell Pepper
    cases = [
        ("tomato", DEMO_CROPS_DIR / "tomato" / "early-blight.jpg", "tomato/early blight"),
        ("potato", DEMO_CROPS_DIR / "potato" / "late-blight.jpg", "potato/late blight"),
        ("pepper", DEMO_CROPS_DIR / "pepper" / "bacterial-spot.jpg", "pepper/bacterial spot"),
        ("pepper", DEMO_CROPS_DIR / "pepper" / "healthy.jpg", "pepper/healthy"),
    ]
    created_ids = []
    for crop, path, expected_label in cases:
        assert path.exists(), f"Missing dataset sample {path}"
        fid = _create_plot(farmer, crop, f"Plot {crop}")
        t0 = time.perf_counter()
        resp = farmer.post(
            f"farms/{fid}/observations",
            files={"photo": (path.name, path.read_bytes(), "image/jpeg")},
            data={"note": f"Automated screening check for {crop}"},
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000
        assert resp.status_code == 201
        body = resp.json()
        created_ids.append(body["id"])
        scr = body["screening"]
        assert scr["status"] == "preliminary"
        assert scr["label"] == expected_label
        assert scr["confidence"] >= 0.85
        assert len(scr["top_candidates"]) >= 2
        assert elapsed_ms < 5000

    # Unsupported crop check (onion)
    fid_onion = _create_plot(farmer, "onion", "Onion Plot")
    onion_path = DEMO_CROPS_DIR / "other" / "onion-unsupported.jpg"
    res_onion = farmer.post(
        f"farms/{fid_onion}/observations",
        files={"photo": (onion_path.name, onion_path.read_bytes(), "image/jpeg")},
    )
    assert res_onion.status_code == 201
    assert res_onion.json()["screening"]["status"] == "unsupported_crop"

    # Low-light poor quality image returns uncertain (image_quality)
    fid_tomato = _create_plot(farmer, "tomato", "Quality Test Tomato")
    dark_img = BytesIO()
    Image.new("RGB", (128, 128), (10, 11, 10)).filter(ImageFilter.GaussianBlur(3)).save(dark_img, "JPEG")
    res_dark = farmer.post(
        f"farms/{fid_tomato}/observations",
        files={"photo": ("dark.jpg", dark_img.getvalue(), "image/jpeg")},
    )
    assert res_dark.status_code == 201
    assert res_dark.json()["screening"]["status"] == "uncertain"
    assert res_dark.json()["screening"]["reason"] == "image_quality"

    # Crop mismatch returns uncertain (crop_mismatch)
    res_mismatch = farmer.post(
        f"farms/{fid_tomato}/observations",
        files={"photo": ("pepper.jpg", (DEMO_CROPS_DIR / "pepper" / "bacterial-spot.jpg").read_bytes(), "image/jpeg")},
    )
    assert res_mismatch.status_code == 201
    assert res_mismatch.json()["screening"]["status"] == "uncertain"
    assert res_mismatch.json()["screening"]["reason"] == "crop_mismatch"

    # Expert dashboard sees all submitted cases and replies
    e_ws = expert.get("workspace").json()
    assert len(e_ws["cases"]) >= 6
    assert expert.post(
        f"cases/{created_ids[0]}/review",
        json={"reply": "Confirm symptoms on lower leaf margin; apply cultural sanitation."},
    ).status_code == 200
    assert expert.get(f"cases/{created_ids[0]}/image").status_code == 200


def test_invalid_oversized_and_missing_model_handling(tmp_path, monkeypatch):
    engine = create_engine("sqlite:///" + str(tmp_path / "err.db"))
    metadata.create_all(engine)

    def override_db():
        with Session(engine) as s:
            yield s

    api.dependency_overrides[db] = override_db
    acc = Account(name="err_farmer", password="strong test password")
    with Session(engine) as s:
        add_account(s, acc, "farmer", "org_err")
    c = TestClient(api, base_url="http://testserver/api/v1/")
    assert c.post("login", json=acc.model_dump()).status_code == 200
    fid = _create_plot(c, "tomato", "Error Plot")

    # Invalid file bytes rejected with 422
    bad_file = c.post(f"farms/{fid}/observations", files={"photo": ("bad.txt", b"not-an-image", "text/plain")})
    assert bad_file.status_code == 422

    # Tiny image (< 64px) rejected with 422
    tiny = BytesIO()
    Image.new("RGB", (32, 32), (80, 140, 80)).save(tiny, "JPEG")
    assert c.post(f"farms/{fid}/observations", files={"photo": ("tiny.jpg", tiny.getvalue(), "image/jpeg")}).status_code == 422

    # Oversized upload (> 5 MB) rejected with 413
    big = b"\xff\xd8\xff" + b"\x00" * (5 * 1024**2 + 64)
    assert c.post(f"farms/{fid}/observations", files={"photo": ("big.jpg", big, "image/jpeg")}).status_code == 413

    # Missing model falls back explicitly to model_unavailable
    monkeypatch.setenv("VISION_MODEL_PATH", str(tmp_path / "nonexistent.onnx"))
    get_settings.cache_clear()
    good = BytesIO()
    Image.new("RGB", (128, 128), (70, 125, 65)).save(good, "JPEG")
    res_unavail = c.post(f"farms/{fid}/observations", files={"photo": ("good.jpg", good.getvalue(), "image/jpeg")})
    assert res_unavail.status_code == 201
    assert res_unavail.json()["screening"]["status"] == "model_unavailable"

    api.dependency_overrides.clear()
    engine.dispose()
