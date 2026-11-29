from tests.test_workflow import clients  # noqa: F401


def test_farm_creation_stores_farmers_family_and_extension_workers(clients):  # noqa: F811
    owner, _other, expert, _remote = clients
    res = owner.post(
        "farms",
        json={
            "name": "Riverbend plot",
            "district": "Satara",
            "area": 2.5,
            "soil": "Loam",
            "irrigation": "Drip",
            "lat": 17.68,
            "lon": 74.0,
            "crop": "tomato",
            "sown": "2026-10-01",
            "people": [
                {"name": "Ramesh Patil", "role": "farmer", "contact": "9876543210"},
                {"name": "Sunita Patil", "role": "family", "contact": "9876500001"},
                {"name": "Dr. Kulkarni", "role": "extension", "contact": "9822011223"},
            ],
        },
    )
    assert res.status_code == 201
    ws_farmer = owner.get("workspace").json()
    people = ws_farmer["farms"][0]["people"]
    assert len(people) == 3
    assert [p["role"] for p in people] == ["farmer", "family", "extension"]
    ws_expert = expert.get("workspace").json()
    assert len(ws_expert["farms"][0]["people"]) == 3
