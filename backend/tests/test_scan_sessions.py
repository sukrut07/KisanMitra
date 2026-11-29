from fastapi.testclient import TestClient
from sqlalchemy import update

from app.db import db, scan_sessions
from app.main import api
from test_crop_scanner import DEMO_CROPS_DIR, _create_plot, scanner_clients
from test_workflow import clients

PREFIX = "scan-sessions"


def test_pair_capture_and_review(scanner_clients):
    farmer, expert = scanner_clients
    phone = TestClient(api, base_url="http://testserver/api/v1/")
    farm = _create_plot(farmer, "tomato", "Pair test")
    request = {"farm_id": farm}
    assert phone.post(PREFIX, json=request).status_code == 401
    invite = expert.post(PREFIX, json=request).json()
    path = f"{PREFIX}/{invite['id']}"
    assert farmer.get(path).status_code == 404
    assert phone.post(PREFIX + "/claim", json={"credential": invite["code"]}).status_code == 200
    assert phone.post(PREFIX + "/claim", json={"credential": invite["token"]}).status_code == 410
    assert phone.get("workspace").status_code == 401
    assert phone.post(path + "/capture", files={"photo": ("bad.jpg", b"x", "image/jpeg")}).status_code >= 400
    image = (DEMO_CROPS_DIR / "tomato/early-blight.jpg").read_bytes()
    for status in ["captured", "uploading"]:
        assert phone.post(path + "/progress", json={"status": status}).is_success
        assert expert.get(path).json()["status"] == status
    def submit():
        return phone.post(path + "/capture", files={"photo": ("leaf.jpg", image, "image/jpeg")}).json()["observation"]
    case = submit()
    assert case["screening"]["label"] == "tomato/early blight"
    assert submit()["id"] == case["id"]
    assert expert.get(path).json()["observation"]["id"] == case["id"]
    assert phone.get(PREFIX + "/mobile/image").headers["content-type"] == "image/jpeg"
    assert expert.post(f"cases/{case['id']}/review", json={"reply":"Inspect the lower leaves."}).is_success
    assert phone.get(PREFIX + "/mobile").json()["observation"]["reply"] == "Inspect the lower leaves."
    assert expert.post(path + "/cancel").is_success
    assert phone.get(PREFIX + "/mobile/image").status_code == 410


def test_mobile_cookie_https_vs_lan_http_and_mpo_photo(scanner_clients, monkeypatch):
    from io import BytesIO
    from PIL import Image
    from app.config import get_settings
    from app.intelligence import clean_photo

    farmer, expert = scanner_clients
    farm = _create_plot(farmer, "tomato", "LAN test")
    monkeypatch.setenv("PUBLIC_APP_URL", "https://tunnel.example.test")
    get_settings.cache_clear()

    invite_lan = expert.post(PREFIX, json={"farm_id": farm}).json()
    assert "lan_ips" in invite_lan

    lan_claim = farmer.post(
        PREFIX + "/claim",
        json={"credential": invite_lan["code"]},
        headers={"origin": "http://192.168.1.42:3000"},
    )
    assert lan_claim.status_code == 200
    assert "Secure" not in lan_claim.headers.get("set-cookie", "")
    assert lan_claim.json()["district"] == "Pune"

    invite_https = expert.post(PREFIX, json={"farm_id": farm}).json()
    https_claim = farmer.post(
        PREFIX + "/claim",
        json={"credential": invite_https["code"]},
        headers={"x-forwarded-proto": "https"},
    )
    assert https_claim.status_code == 200
    assert "Secure" in https_claim.headers.get("set-cookie", "")

    # Verify MPO-tagged camera buffer converts cleanly without HTTP 422
    buf = BytesIO()
    im1 = Image.new("RGB", (256, 256), (48, 120, 42))
    im2 = Image.new("RGB", (256, 256), (52, 124, 46))
    im1.save(buf, format="MPO", save_all=True, append_images=[im2])
    assert Image.open(BytesIO(buf.getvalue())).format == "MPO"
    cleaned = clean_photo(buf.getvalue())
    assert cleaned[:2] == b"\xff\xd8"
    get_settings.cache_clear()


def test_expiry_and_manual_attempt_limit(scanner_clients):
    farmer, _ = scanner_clients
    farm = _create_plot(farmer, "potato", "Expiry test")
    invite = farmer.post(PREFIX, json={"farm_id": farm}).json()
    for session in api.dependency_overrides[db]():
        session.execute(update(scan_sessions).where(scan_sessions.c.id == invite["id"]).values(expires=0))
        session.commit()
    assert farmer.post(PREFIX + "/claim", json={"credential": invite["token"]}).status_code == 410
    for _ in range(5):
        assert farmer.post(PREFIX + "/claim", json={"credential":"000000"}).status_code == 410
    assert farmer.post(PREFIX + "/claim", json={"credential":"000000"}).status_code == 429


def test_only_scoped_account_can_start_or_monitor_a_scan(clients):
    owner, other_farmer, expert, remote_expert = clients
    farm = _create_plot(owner, "potato", "Scoped plot")
    invite = expert.post(PREFIX, json={"farm_id": farm}).json()
    for outsider in (other_farmer, remote_expert):
        assert outsider.post(PREFIX, json={"farm_id": farm}).status_code == 404
        assert outsider.get(f"{PREFIX}/{invite['id']}").status_code == 404
