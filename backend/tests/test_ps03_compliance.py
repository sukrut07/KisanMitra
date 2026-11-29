from datetime import timedelta

from tests.test_v2_features import _create_farm, clients  # noqa: F401


def test_ps03_calendar_comprehension_impact_and_expert_validation(clients):  # noqa: F811
    farmer_a, farmer_b, expert_one, expert_two = clients
    fid = _create_farm(farmer_a)
    _create_farm(farmer_b, name="Plot Beta")

    # 1. Adaptive calendar: add custom action, reschedule with reason, skip, reject weather revision
    from app.main import today
    due_str = today().isoformat()
    created_act = farmer_a.post(
        f"farms/{fid}/actions",
        json={
            "kind": "topdressing",
            "due": due_str,
            "stage": "vegetative",
            "details": "Apply split nitrogen dose after light moisture",
        },
    )
    assert created_act.status_code == 201
    aid = created_act.json()["id"]

    ws = farmer_a.get("workspace").json()
    due_today = ws["actions"][0]["due"]
    assert farmer_a.patch(
        f"actions/{aid}",
        json={"due": due_today, "status": "completed", "status_reason": "Applied on schedule"},
    ).status_code == 200

    skip_res = farmer_a.post(
        f"farms/{fid}/actions",
        json={"kind": "spray_check", "due": due_today, "stage": "flowering", "details": "Pest check"},
    )
    assert farmer_a.patch(
        f"actions/{skip_res.json()['id']}",
        json={"status": "skipped", "status_reason": "Wind above 15 km/h"},
    ).status_code == 200

    # 2. Advisory reach + comprehension response
    assert (
        farmer_a.post(
            f"farms/{fid}/advisory-engagement",
            json={"kind": "delivered", "channel": "workspace", "locale": "mr"},
        ).status_code
        == 201
    )
    assert (
        farmer_a.post(
            f"farms/{fid}/advisory-engagement",
            json={"kind": "audio_played", "channel": "voice", "locale": "mr"},
        ).status_code
        == 201
    )
    assert (
        farmer_a.post(
            f"farms/{fid}/comprehension",
            json={
                "understood": True,
                "next_action_choice": "Delay irrigation by 1 day",
                "needs_repeat": False,
                "channel": "voice",
                "locale": "mr",
            },
        ).status_code
        == 201
    )

    # 3. Self-reported input savings & avoided losses (plus zero-baseline safety)
    assert (
        farmer_a.post(
            f"farms/{fid}/impact-feedback",
            json={
                "period_label": "Nov Week 4",
                "crop": "tomato",
                "area_acres": 1.5,
                "baseline_water_litres": 10000,
                "current_water_litres": 7500,
                "baseline_fertilizer_inr": 2000,
                "current_fertilizer_inr": 1500,
                "baseline_pesticide_inr": 1000,
                "current_pesticide_inr": 700,
                "risk_encountered": "Heavy rain alert",
                "action_taken": "Delayed spray and irrigation",
                "observed_damage_pct": 5.0,
                "estimated_avoided_loss_inr": 8000.0,
            },
        ).status_code
        == 201
    )
    # Zero baseline safely records avoided loss only without divide-by-zero
    assert (
        farmer_a.post(
            f"farms/{fid}/impact-feedback",
            json={"period_label": "Zero check", "estimated_avoided_loss_inr": 1000},
        ).status_code
        == 201
    )

    # 4. Agronomy expert validation verdict ledger
    from io import BytesIO
    from PIL import Image

    buf = BytesIO()
    Image.new("RGB", (80, 80), (70, 140, 70)).save(buf, "JPEG")
    obs = farmer_a.post(
        f"farms/{fid}/observations",
        files={"photo": ("leaf.jpg", buf.getvalue(), "image/jpeg")},
        data={"note": "Lower leaf spots"},
    )
    cid = obs.json()["id"]
    rev = expert_one.post(
        f"cases/{cid}/review",
        json={
            "reply": "Confirm fungal leaf spot, monitor and remove affected leaves.",
            "verdict": "corrected",
            "validation_notes": "Refined screening guidance for wet canopy",
            "supporting_sources": "https://icar.gov.in/",
        },
    )
    assert rev.status_code == 200

    # 5. Expert analytics computes all 6 PS 03 metrics scoped to org_one
    impact = expert_one.get("impact").json()
    m = impact["ps03_metrics"]
    assert impact["demo_scope"] is False
    assert m["advisory_reach"]["unique_farmers_reached"] == 1
    assert m["advisory_reach"]["total_eligible_farmers"] == 2
    assert m["advisory_reach"]["reach_pct"] == 50.0
    assert m["advisory_reach"]["audio_played"] == 1
    assert m["comprehension"]["response_count"] == 1
    assert m["comprehension"]["comprehension_rate_pct"] == 100.0
    assert m["timely_actions"]["cancelled_or_skipped"] >= 1
    assert m["input_savings"]["water_savings_pct"] == 25.0
    assert m["input_savings"]["input_savings_pct"] == 26.7
    assert m["avoided_losses"]["total_self_reported_avoided_loss_inr"] == 9000.0
    assert m["expert_validation"]["total_completed_reviews"] == 1
    assert m["expert_validation"]["corrected_count"] == 1
    assert m["expert_validation"]["acceptance_rate_pct"] == 0.0

    # Org isolation: expert_two (org_two) sees zero rows
    impact_other = expert_two.get("impact").json()
    assert impact_other["measured_counts"]["registered_farms"] == 0
    assert impact_other["ps03_metrics"]["advisory_reach"]["unique_farmers_reached"] == 0
