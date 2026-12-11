def test_audit_logs_recorded_for_actions(client):
    demo_resp = client.post(
        "/api/incidents/demo-event",
        json={
            "event_category": "POSSIBLE_FALL_OR_DISTRESS",
            "camera_id": "CAM-01",
            "location": "Platform",
            "latitude": 12.97,
            "longitude": 77.59,
            "start_seconds": 1.0,
            "end_seconds": 4.0,
            "description": "Distress test",
            "confidence": 0.8,
            "uncertainty_notes": "None",
            "recommended_review_priority": "medium",
        },
    )
    incident_id = demo_resp.json()["id"]

    client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "CONFIRM", "reason_or_notes": "Confirmed by reviewer"},
    )

    audit_resp = client.get("/api/audit-logs")
    assert audit_resp.status_code == 200
    logs = audit_resp.json()
    assert len(logs) >= 2

    actions = [log["action"] for log in logs]
    assert any("MANUAL_DEMO_EVENT_TRIGGERED" in a for a in actions)
    assert any("INCIDENT_REVIEW_CONFIRM" in a for a in actions)
