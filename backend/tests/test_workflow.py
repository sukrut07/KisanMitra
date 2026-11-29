from datetime import timedelta
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import intelligence
from app.db import db, metadata
from app.main import api, today
from app.security import Account, add_account


@pytest.fixture
def clients(tmp_path, monkeypatch):
    engine = create_engine("sqlite:///" + str(tmp_path / "test.db"))
    metadata.create_all(engine)

    def database():
        with Session(engine) as s:
            yield s

    api.dependency_overrides[db] = database
    monkeypatch.setenv("VISION_MODEL_PATH", "")
    from app.config import get_settings
    get_settings.cache_clear()
    out = []
    for name, role, org in [
        ("owner", "farmer", "one"),
        ("other", "farmer", "one"),
        ("expert", "expert", "one"),
        ("remote", "expert", "two"),
    ]:
        account = Account(name=name, password="local test secret")
        with Session(engine) as s:
            add_account(s, account, role, org)
        c = TestClient(api, base_url="http://testserver/api/v1/")
        assert c.post("login", json=account.model_dump()).status_code == 200
        out.append(c)
    yield out
    api.dependency_overrides.clear()
    engine.dispose()


def test_review_loop(clients):
    owner, other, expert, remote = clients
    data = dict(
        name="Test plot",
        district="Pune",
        lat=18.5,
        lon=73.8,
        soil="Loam",
        area=1,
        irrigation="Drip",
        crop="tomato",
        sown="2026-10-01",
    )
    assert owner.post("farms", json={**data, "area": 0}).status_code == 422
    fid = owner.post("farms", json=data).json()["id"]
    assert owner.post(f"farms/{fid}/cycles", json=data).status_code == 201
    photo = BytesIO()
    Image.new("RGB", (80, 80), "green").save(photo, "JPEG")
    path = f"farms/{fid}/observations"
    assert owner.post(path, files={"photo": ("x", "bad")}).status_code == 422
    result = owner.post(
        path, files={"photo": ("leaf.jpg", photo.getvalue(), "image/jpeg")}
    ).json()
    assert result["screening"] == {"status": "model_unavailable"}
    cid = result["id"]
    for c in (other, remote):
        assert c.get("workspace").json()["farms"] == []
        assert c.get(f"cases/{cid}/image").status_code == 404
    assert expert.get(f"cases/{cid}/image").headers["content-type"] == "image/jpeg"
    review = f"cases/{cid}/review"
    assert owner.post(review, json={"reply": "Check again"}).status_code == 403
    assert remote.post(review, json={"reply": "Check again"}).status_code == 409
    assert expert.post(review, json={"reply": "निरीक्षण नोंदवा"}).status_code == 200
    assert expert.post(review, json={"reply": "Repeat"}).status_code == 409
    record = owner.get("workspace").json()
    assert record["cases"][0]["reply"] == "निरीक्षण नोंदवा"
    assert not record["cases"][0]["read"]
    assert owner.post(f"cases/{cid}/read").status_code == 200
    aid = record["actions"][0]["id"]
    assert owner.post(f"actions/{aid}/complete").status_code == 200
    assert expert.get("workspace").json()["stats"]["done"] == 1
    owner.post("logout")
    assert owner.get("workspace").status_code == 401


@pytest.mark.parametrize(
    "updates,expected",
    [
        ({}, 10117),
        ({"efficiency": 0}, 422),
        ({"rain": -1}, 422),
        ({"rain": 5}, 0),
        ({"unit": "ha"}, 25000),
        ({"area": -1}, 422),
    ],
)
def test_water(clients, updates, expected):
    res = clients[0].post(
        "scenarios",
        json=dict(dict(area=1, kc=1, et0=4, rain=2, efficiency=0.8), **updates),
    )
    assert (
        res.status_code == 422 if expected == 422 else res.json()["litres"] == expected
    )


def test_weather(monkeypatch):
    intelligence.cache.clear()

    def fetch(*a, **kw):
        class R:
            def raise_for_status(self):
                pass

            def json(self):
                return {
                    "hourly": {
                        "time": ["2026-11-28T00:00"],
                        "temperature_2m": [27],
                        "relative_humidity_2m": [60],
                        "precipitation_probability": [20],
                        "wind_speed_10m": [8],
                    },
                    "daily": {
                        "time": [
                            (today() + timedelta(days=i)).isoformat() for i in range(7)
                        ],
                        "temperature_2m_max": [29] * 7,
                        "precipitation_sum": [1] * 7,
                        "et0_fao_evapotranspiration": [3] * 7,
                    },
                }

        return R()

    monkeypatch.setattr(intelligence.httpx, "get", fetch)
    assert intelligence.forecast(1, 2)["status"] == "live"
    monkeypatch.setattr(
        intelligence.httpx, "get", lambda *a, **kw: (_ for _ in ()).throw(ValueError())
    )
    assert intelligence.forecast(1, 2)["status"] == "cached"
    stamp, result = intelligence.cache[1, 2]
    intelligence.cache[1, 2] = stamp - timedelta(hours=2), result
    assert intelligence.forecast(1, 2)["status"] == "stale"
    with pytest.raises(intelligence.HTTPException):
        intelligence.forecast(2, 3)
    intelligence.cache.clear()


def test_assistant_evidence(clients, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    owner, other, expert, remote = clients
    fid = owner.post(
        "farms",
        json=dict(
            name="Plot",
            district="Pune",
            lat=18,
            lon=74,
            soil="Loam",
            area=1,
            irrigation="Drip",
            crop="onion",
            sown="2026-10-01",
        ),
    ).json()["id"]
    path = f"farms/{fid}/ask"
    data = {"question": "पाणी किती?", "locale": "mr"}
    result = owner.post(path, json=data).json()
    assert result["source"] == intelligence.FAO and "पाणी" in result["answer"]
    assert other.post(path, json=data).status_code == 404
    assert (
        owner.post(path, json={**data, "question": "xyz"}).json()["trace"][-1]
        == "refer_to_expert"
    )
    assert len(expert.get("agent-runs").json()) == 2
    assert remote.get("agent-runs").json() == []
    assert owner.get("agent-runs").status_code == 403


def test_reviewed_knowledge_filters(tmp_path, monkeypatch):
    import json
    from app.knowledge import retrieve
    path = tmp_path / "catalog.json"
    passage = dict(title="Water demand",source=intelligence.FAO,crop="tomato",district="Pune",
                   locale="en",reviewed="2020-01-01",expires="2030-01-01",
                   text="Crop evapotranspiration uses a crop coefficient.", keywords=["coefficient"])
    path.write_text(json.dumps([passage]))
    monkeypatch.setenv("KNOWLEDGE_PATH",str(path))
    assert retrieve("coefficient","en","tomato","Pune",today()).text == passage["text"]
    assert retrieve("coefficient","en","onion","Pune",today()) is None
    assert retrieve("coefficient","mr","tomato","Pune",today()) is None
    assert retrieve("coefficient","en","tomato","Pune",today().replace(year=2031)) is None


def test_diary_and_soil_confirmation(clients):
    import uuid
    from PIL import ImageDraw, ImageFont
    from app.soil import proposals
    owner, other, expert, remote=clients
    farm=owner.post("farms",json=dict(name="West field",district="Pune",lat=18.5,lon=73.8,
        soil="Clay",area=1,irrigation="Drip",crop="tomato",sown="2026-10-01")).json()["id"]
    base=f"farms/{farm}"
    entry=dict(note="I irrigated today",kind="irrigation",occurred="2026-11-29",request_id=str(uuid.uuid4()))
    rid=owner.post(base+"/diary",json=entry).json()["id"]
    assert owner.post(base+"/diary",json=entry).json()["id"]==rid
    assert owner.post(base+"/diary",json={**entry,"note":"Changed"}).status_code==409
    assert other.post(base+"/diary",json=entry).status_code==404
    assert expert.post(base+"/diary",json=entry).status_code==403
    im=Image.new("RGB",(900,350),"white")
    ImageDraw.Draw(im).text((30,30),"pH: 6.8\nNitrogen: 42 kg/ha",fill="black",font=ImageFont.load_default(size=44))
    out=BytesIO()
    im.save(out,"PDF")
    res=owner.post(base+"/soil/extract",files={"file":("soil.pdf",out.getvalue(),"application/pdf")})
    assert res.status_code==200,res.text
    draft=res.json()
    assert expert.get("workspace").json()["soil_reports"]==[]
    values=proposals("pH: 6.8\nNitrogen: 42 kg/ha")
    assert values[1]=={"parameter":"N","value":42.0,"unit":"kg/ha"}
    data=dict(draft_id=draft["draft_id"],source="Lab report",measured="2026-10-18",values=values)
    assert owner.post(base+"/soil/confirm",json={**data,"values":[{"parameter":"N","value":42,"unit":""}]}).status_code==422
    assert other.post(base+"/soil/confirm",json=data).status_code==404
    assert owner.post(base+"/soil/confirm",json=data).status_code==200
    assert owner.post(base+"/soil/confirm",json=data).status_code==409
    snapshot=expert.get("workspace").json()
    assert snapshot["soil_reports"][0]["values"]==values
    assert len(snapshot["diary"])==1 and len(snapshot["events"])==3
    assert remote.get("workspace").json()["events"]==[]
    url=base+"/soil/"+str(draft["draft_id"])+"/document"
    assert expert.get(url).content==out.getvalue()
    assert remote.get(url).status_code==404
    photo=BytesIO()
    im.save(photo,"JPEG")
    result=owner.post(base+"/observations",files={k:("photo.jpg",photo.getvalue(),"image/jpeg") for k in ["photo","plant_photo"]}).json()
    extra=expert.get("workspace").json()["photos"][0]
    url=f"cases/{result['id']}/photos/{extra['id']}"
    assert expert.get(url).status_code==200 and other.get(url).status_code==404
