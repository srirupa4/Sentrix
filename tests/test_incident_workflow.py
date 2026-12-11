from backend.services.incident_service import incident_service
from backend.schemas.gemini import FlaggedEvent


def test_incident_deduplication():
    e1 = FlaggedEvent(
        start_seconds=10.0,
        end_seconds=16.0,
        category="BLOCKED_WALKWAY",
        observable_description="Cart obstructing pedestrian walkway.",
        confidence=0.8,
        uncertainty_notes="Partial view",
        recommended_review_priority="medium",
    )
    e2 = FlaggedEvent(
        start_seconds=15.0,
        end_seconds=22.0,
        category="BLOCKED_WALKWAY",
        observable_description="Walkway remains blocked.",
        confidence=0.85,
        uncertainty_notes="Slight shadow",
        recommended_review_priority="high",
    )
    e3 = FlaggedEvent(
        start_seconds=30.0,
        end_seconds=35.0,
        category="ROAD_SAFETY_CONFLICT",
        observable_description="Sudden braking near crosswalk.",
        confidence=0.9,
        uncertainty_notes="Clear view",
        recommended_review_priority="high",
    )

    merged = incident_service.deduplicate_events([e1, e2, e3])
    assert len(merged) == 2
    assert merged[0].category == "BLOCKED_WALKWAY"
    assert merged[0].start_seconds == 10.0
    assert merged[0].end_seconds == 22.0
    assert merged[0].recommended_review_priority == "high"
    assert merged[1].category == "ROAD_SAFETY_CONFLICT"


def test_manual_demo_event_creation(client):
    response = client.post(
        "/api/incidents/demo-event",
        json={
            "event_category": "UNUSUAL_CROWD_CONGESTION",
            "camera_id": "CAM-DEMO-99",
            "location": "Platform 1 East",
            "latitude": 12.9716,
            "longitude": 77.5946,
            "start_seconds": 4.0,
            "end_seconds": 10.0,
            "description": "Simulation drill scenario",
            "confidence": 0.88,
            "uncertainty_notes": "Test synthetic event",
            "recommended_review_priority": "high",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["source"] == "MANUAL_DEMO_EVENT"
    assert "DEMO TEST EVENT" in data["registered_camera_location"]
    assert "DEMO TEST EVENT" in data["description"]
    assert data["status"] == "PENDING_REVIEW"


def test_incident_review_transitions(client):
    demo_resp = client.post(
        "/api/incidents/demo-event",
        json={
            "event_category": "BLOCKED_WALKWAY",
            "camera_id": "CAM-01",
            "location": "Lobby",
            "latitude": 12.97,
            "longitude": 77.59,
            "start_seconds": 2.0,
            "end_seconds": 6.0,
            "description": "Test obstruction",
            "confidence": 0.8,
            "uncertainty_notes": "Test",
            "recommended_review_priority": "medium",
        },
    )
    incident_id = demo_resp.json()["id"]

    bad_dismiss = client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "DISMISS", "reason_or_notes": ""},
    )
    assert bad_dismiss.status_code == 400

    good_dismiss = client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "DISMISS", "reason_or_notes": "Benign temporary queue cleared."},
    )
    assert good_dismiss.status_code == 200
    assert good_dismiss.json()["status"] == "DISMISSED"

    verify_resp = client.post(
        f"/api/incidents/{incident_id}/review",
        json={"action": "CONFIRM", "reason_or_notes": "Confirmed persistent walkway blockage."},
    )
    assert verify_resp.status_code == 200
    assert verify_resp.json()["status"] == "CONFIRMED"
