from datetime import datetime, timedelta, timezone
from io import BytesIO
import time

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient
import jwt
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import db, metadata
from app.main import api


def _self_signed_cert():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "firebase-test")])
    now = datetime.now(timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(hours=1))
        .sign(key, hashes.SHA256())
    )
    pem = cert.public_bytes(serialization.Encoding.PEM).decode()
    return key, pem


def test_demo_preview_and_firebase_auth_and_expert_observation(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'auth_scanner.db'}")
    metadata.create_all(engine)

    def override_db():
        with Session(engine) as s:
            yield s

    api.dependency_overrides[db] = override_db
    monkeypatch.setenv("DEMO_MODE", "false")
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("FIREBASE_WEB_API_KEY", raising=False)
    get_settings.cache_clear()

    try:
        client = TestClient(api, base_url="http://testserver/api/v1/")
        # Regular demo/session stays 404 when DEMO_MODE=false
        assert client.post("demo/session?workspace=farmer").status_code == 404

        # Firebase returns 503 when unconfigured
        assert client.post("auth/firebase", json={"id_token": "x" * 30, "workspace": "farmer"}).status_code == 503

        # One-click demo preview works on non-demo Vercel builds cleanly
        preview = client.post("auth/demo-preview", json={"workspace": "expert"})
        assert preview.status_code == 200 and preview.json() == {"created": True}
        ws = client.get("workspace").json()
        assert ws["user"]["role"] == "expert"
        assert len(ws["farms"]) == 3

        # Expert can run crop disease scan on an org farm directly
        buf = BytesIO()
        Image.new("RGB", (80, 80), (60, 140, 60)).save(buf, "JPEG")
        fid = ws["farms"][0]["id"]
        obs = client.post(
            f"farms/{fid}/observations",
            files={"photo": ("leaf.jpg", buf.getvalue(), "image/jpeg")},
            data={"note": "Dashboard verification scan"},
        )
        assert obs.status_code == 201
        assert "screening" in obs.json()

        # Verify real RS256 Firebase JWT verification + isolation
        key, pem = _self_signed_cert()
        monkeypatch.setenv("FIREBASE_PROJECT_ID", "kisanmitra-prod")
        monkeypatch.setattr("app.security._google_x509_certs", lambda: {"kid-1": pem})
        now_i = int(time.time())
        valid_jwt = jwt.encode(
            {
                "sub": "firebase-user-123",
                "aud": "kisanmitra-prod",
                "iss": "https://securetoken.google.com/kisanmitra-prod",
                "iat": now_i,
                "exp": now_i + 300,
                "email": "grower@example.com",
            },
            key,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        )
        fb_client = TestClient(api, base_url="http://testserver/api/v1/")
        res = fb_client.post("auth/firebase", json={"id_token": valid_jwt, "workspace": "farmer"})
        assert res.status_code == 200 and res.json() == {"ok": True}
        fb_ws = fb_client.get("workspace").json()
        assert fb_ws["user"]["role"] == "farmer"
        assert fb_ws["user"]["org"].startswith("Firebase-")
        # Isolated from other users' farms
        assert fb_client.post(
            f"farms/{fid}/observations",
            files={"photo": ("leaf.jpg", buf.getvalue(), "image/jpeg")},
        ).status_code == 404

        # Wrong audience fails cleanly
        bad_jwt = jwt.encode(
            {
                "sub": "firebase-user-123",
                "aud": "wrong-project",
                "iss": "https://securetoken.google.com/wrong-project",
                "iat": now_i,
                "exp": now_i + 300,
            },
            key,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        )
        assert fb_client.post("auth/firebase", json={"id_token": bad_jwt, "workspace": "farmer"}).status_code == 401
    finally:
        api.dependency_overrides.clear()
        get_settings.cache_clear()
        engine.dispose()
