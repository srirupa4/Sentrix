def test_alarm_rejected_if_not_verified(client):
    demo_resp = client.post(
        "/api/incidents/demo-event",
        json={
            "event_category": "POSSIBLE_FALL_OR_DISTRESS",
            "camera_id": "CAM-01",
            "location": "Concourse",
            "latitude": 12.97,
            "longitude": 77.59,
            "start_seconds": 1.0,
            "end_seconds": 5.0,
            "description": "Alarm test scenario",
            "confidence": 0.9,
            "uncertainty_notes": "None",
            "recommended_review_priority": "high",
        },
    )
    incident_id = demo_resp.json()["id"]

    alarm_resp = client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "APPROVE_ALARM", "reason_or_notes": "Premature trigger"},
    )
    assert alarm_resp.status_code == 400
    assert "CONFIRMED" in alarm_resp.json()["detail"]


def test_alarm_approved_after_verification(client):
    demo_resp = client.post(
        "/api/incidents/demo-event",
        json={
            "event_category": "ROAD_SAFETY_CONFLICT",
            "camera_id": "CAM-01",
            "location": "Concourse",
            "latitude": 12.97,
            "longitude": 77.59,
            "start_seconds": 1.0,
            "end_seconds": 5.0,
            "description": "Alarm test scenario 2",
            "confidence": 0.95,
            "uncertainty_notes": "None",
            "recommended_review_priority": "high",
        },
    )
    incident_id = demo_resp.json()["id"]

    verify_resp = client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "CONFIRM", "reason_or_notes": "Human reviewer confirms hazard."},
    )
    assert verify_resp.status_code == 200
    assert verify_resp.json()["status"] == "CONFIRMED"

    alarm_resp = client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "APPROVE_ALARM", "reason_or_notes": "Authorizing local station simulation alert."},
    )
    assert alarm_resp.status_code == 200
    data = alarm_resp.json()
    assert data["alarm_approved"] is True
    assert data["alarm_approved_at"] is not None
