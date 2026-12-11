import hashlib
import hmac
import json
import os
import tempfile
from pathlib import Path
import cv2
import numpy as np
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from ai.datasets.ucf_crime import UCFCrimeDatasetManager
from backend.app.core.config import settings
from backend.app.core.security import sign_webhook_payload
from backend.app.database.session import Base, get_db
import backend.app.main as app_main
import backend.app.database.session as db_session_module
from backend.app.main import app, seed_initial_data
from backend.app.models.incident import Incident
from backend.app.models.processing_job import ProcessingJob
from backend.app.models.video import Video
from backend.app.services.incident_service import incident_service
from backend.app.services.storage_service import storage_service


SQLALCHEMY_TEST_URL = "sqlite:///:memory:"
test_engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture()
def v2_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    app_main.engine = test_engine
    app_main.SessionLocal = TestSessionLocal
    db_session_module.engine = test_engine
    db_session_module.SessionLocal = TestSessionLocal
    db = TestSessionLocal()
    seed_initial_data(db)
    yield db
    db.close()


@pytest.fixture()
def v2_client(v2_db):
    def override_get_db():
        try:
            yield v2_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _login_headers(client: TestClient, username: str, password: str) -> dict:
    resp = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


def _make_sample_mp4(path: Path, num_frames: int = 30, fps: float = 10.0) -> bytes:
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, fps, (160, 120))
    for i in range(num_frames):
        frame = np.zeros((120, 160, 3), dtype=np.uint8)
        if 10 <= i <= 20:
            # Simulate bright moving rectangle for motion energy spike
            x = (i - 10) * 12
            cv2.rectangle(frame, (x, 30), (x + 35, 85), (255, 255, 255), -1)
        writer.write(frame)
    writer.release()
    return path.read_bytes()


def test_v1_authentication_and_me(v2_client):
    assert v2_client.get("/api/v1/videos").status_code == 401
    bad = v2_client.post("/api/v1/auth/login", json={"username": "operator", "password": "wrong"})
    assert bad.status_code == 401

    headers = _login_headers(v2_client, "reviewer", "reviewer123")
    me = v2_client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "REVIEWER"


def test_v1_role_permissions_rbac(v2_client):
    op_h = _login_headers(v2_client, "operator", "operator123")
    rev_h = _login_headers(v2_client, "reviewer", "reviewer123")
    adm_h = _login_headers(v2_client, "admin", "admin123")
    view_h = _login_headers(v2_client, "viewer", "viewer123")

    # Operator blocked from admin users endpoint
    assert v2_client.get("/api/v1/admin/users", headers=op_h).status_code == 403
    # Reviewer blocked from uploading video
    assert (
        v2_client.post(
            "/api/v1/videos/upload",
            headers=rev_h,
            files={"file": ("clip.mp4", b"\x00\x00\x00\x18ftypmp42", "video/mp4")},
        ).status_code
        == 403
    )
    # Admin allowed
    assert v2_client.get("/api/v1/admin/users", headers=adm_h).status_code == 200
    assert v2_client.get("/api/v1/admin/cameras", headers=adm_h).status_code == 200
    # Viewer blocked from demo event creation
    assert v2_client.post("/api/v1/incidents/demo-event", headers=view_h, json={}).status_code == 403


def test_v1_video_upload_checksum_and_invalid_handling(v2_client, tmp_path):
    op_h = _login_headers(v2_client, "operator", "operator123")

    # Empty upload rejected
    empty_resp = v2_client.post(
        "/api/v1/videos/upload",
        headers=op_h,
        files={"file": ("empty.mp4", b"", "video/mp4")},
    )
    assert empty_resp.status_code == 400

    # Invalid extension rejected
    bad_ext = v2_client.post(
        "/api/v1/videos/upload",
        headers=op_h,
        files={"file": ("script.sh", b"#!/bin/sh", "text/plain")},
    )
    assert bad_ext.status_code == 400

    # Valid MP4 with checksum and signed stream URL
    mp4_path = tmp_path / "sample.mp4"
    mp4_bytes = _make_sample_mp4(mp4_path)
    expected_sha = hashlib.sha256(mp4_bytes).hexdigest()

    up_resp = v2_client.post(
        "/api/v1/videos/upload",
        headers=op_h,
        files={"file": ("cctv_gate4.mp4", mp4_bytes, "video/mp4")},
        data={"camera_id": "CAM-01", "face_blur_requested": "true"},
    )
    assert up_resp.status_code == 200, up_resp.text
    vid = up_resp.json()
    assert vid["checksum_sha256"] == expected_sha
    assert vid["signed_stream_url"]

    # Stream using signed token without auth header
    stream_resp = v2_client.get(vid["signed_stream_url"])
    assert stream_resp.status_code == 200
    # Unauthenticated without token must fail
    assert v2_client.get(f"/api/v1/videos/{vid['id']}/stream").status_code == 401


def test_storage_path_traversal_and_missing_file(v2_client):
    with pytest.raises(HTTPException):
        storage_service.save_upload(b"bad", "../../outside.mp4")
    op_h = _login_headers(v2_client, "operator", "operator123")
    assert v2_client.get("/api/v1/videos/nonexistent-id", headers=op_h).status_code == 404


def test_ucf_crime_dataset_validation(v2_client, tmp_path, monkeypatch):
    root = tmp_path / "ucf_crime"
    (root / "RoadAccidents").mkdir(parents=True)
    (root / "Robbery").mkdir(parents=True)
    (root / "Normal").mkdir(parents=True)

    (root / "RoadAccidents" / "Road001.mp4").write_bytes(b"video")
    (root / "Robbery" / "Robbery001.mp4").write_bytes(b"video")
    (root / "Normal" / "Normal001.mp4").write_bytes(b"video")

    # Corrupted Anomaly_Train_Fixed.txt with corrupted marker, duplicate, missing video, excluded class
    (root / "Anomaly_Train_Fixed.txt").write_text(
        "#corrupted_header_line\n"
        "RoadAccidents/Road001.mp4\n"
        "RoadAccidents/Road001.mp4\n"
        "Robbery/Robbery001.mp4\n"
        "RoadAccidents/Missing999.mp4\n"
        "bad_non_video_token\n",
        encoding="utf-8",
    )
    (root / "Anomaly_Test.txt").write_text("Normal/Normal001.mp4\n", encoding="utf-8")
    (root / "Temporal_Anomaly_Annotation_for_Testing_Videos.txt").write_text(
        "Normal001.mp4 Normal -1 -1 -1 -1\n"
        "malformed_line_only_two_cols bad\n",
        encoding="utf-8",
    )

    adm_h = _login_headers(v2_client, "admin", "admin123")
    manifest_out = tmp_path / "manifest.json"
    mgr = UCFCrimeDatasetManager(root_dir=str(root), manifest_path=str(manifest_out))
    manifest = mgr.validate_and_generate_manifest()

    assert manifest["videos_found"] == 3
    assert manifest["videos_missing"] == 1
    assert manifest["training_video_count"] == 2
    assert manifest["testing_video_count"] == 1
    assert manifest["malformed_entries_count"] == 3
    assert manifest["excluded_categories_count"] == 1
    assert manifest_out.exists()

    # Verify API endpoint config + status using isolated manifest path
    monkeypatch.setattr(settings, "UCF_CRIME_MANIFEST_PATH", str(tmp_path / "api_manifest.json"))
    cfg_resp = v2_client.post("/api/v1/datasets/config", headers=adm_h, json={"root_dir": str(root)})
    assert cfg_resp.status_code == 200
    assert cfg_resp.json()["videos_found"] == 3


def test_processing_jobs_duplicate_prevention_and_retry(v2_client, v2_db, tmp_path):
    op_h = _login_headers(v2_client, "operator", "operator123")
    mp4_bytes = _make_sample_mp4(tmp_path / "job_test.mp4")
    up = v2_client.post(
        "/api/v1/videos/upload",
        headers=op_h,
        files={"file": ("job_test.mp4", mp4_bytes, "video/mp4")},
        data={"camera_id": "CAM-01"},
    )
    vid_id = up.json()["id"]

    # Insert an active RUNNING job manually to test 409 duplicate guard
    active_job = ProcessingJob(
        video_id=vid_id,
        status="RUNNING",
        progress=40,
        current_stage="FFMPEG_NORMALIZING",
        idempotency_key="dup-test-1",
    )
    v2_db.add(active_job)
    v2_db.commit()

    dup_resp = v2_client.post(f"/api/v1/videos/{vid_id}/analyze", headers=op_h)
    assert dup_resp.status_code == 409

    # Mark failed and verify safe retry
    active_job.status = "FAILED"
    active_job.error_message = "Simulated FFmpeg timeout"
    v2_db.commit()

    retry_resp = v2_client.post(f"/api/v1/jobs/{active_job.id}/retry", headers=op_h)
    assert retry_resp.status_code == 200
    assert retry_resp.json()["retry_count"] == 1


def test_human_review_identity_and_ai_restriction(v2_client, v2_db):
    op_h = _login_headers(v2_client, "operator", "operator123")
    rev_h = _login_headers(v2_client, "reviewer", "reviewer123")

    demo = v2_client.post(
        "/api/v1/incidents/demo-event",
        headers=op_h,
        json={
            "event_category": "BLOCKED_WALKWAY",
            "camera_id": "CAM-01",
            "location": "Gate 4",
            "description": "Original AI description",
            "confidence": 0.77,
            "recommended_review_priority": "medium",
        },
    ).json()

    # System/AI cannot submit human review
    inc_obj = v2_db.query(Incident).filter_by(id=demo["id"]).first()
    with pytest.raises(HTTPException) as exc:
        incident_service.submit_human_review(
            db=v2_db,
            incident=inc_obj,
            decision="CONFIRM",
            notes="AI trying to confirm",
            reviewer_id=None,
            reviewer_username="system-ai",
            reviewer_name="AI",
            reviewer_role="SYSTEM",
        )
    assert exc.value.status_code == 403

    # Reviewer submits INCONCLUSIVE then CONFIRM; original AI fields preserved
    r1 = v2_client.post(
        f"/api/v1/incidents/{demo['id']}/review",
        headers=rev_h,
        json={"decision": "INCONCLUSIVE", "notes": "Need angle verification."},
    )
    assert r1.status_code == 200
    assert r1.json()["status"] == "INCONCLUSIVE"

    r2 = v2_client.post(
        f"/api/v1/incidents/{demo['id']}/review",
        headers=rev_h,
        json={"decision": "CONFIRM", "notes": "Confirmed walkway blockage after zoom."},
    )
    assert r2.status_code == 200
    data = r2.json()
    assert data["status"] == "CONFIRMED"
    assert data["confidence"] == 0.77
    assert len(data["reviews"]) == 2
    assert data["reviews"][0]["reviewer_username"] == "reviewer"
    assert data["reviews"][0]["reviewer_name"] == "Senior Incident Reviewer"


def test_n8n_dedup_approval_guard_and_failure_handling(v2_client):
    op_h = _login_headers(v2_client, "operator", "operator123")
    rev_h = _login_headers(v2_client, "reviewer", "reviewer123")

    inc = v2_client.post(
        "/api/v1/incidents/demo-event",
        headers=op_h,
        json={
            "event_category": "UNUSUAL_CROWD_CONGESTION",
            "camera_id": "CAM-01",
            "location": "Platform 2",
            "description": "Congestion test",
            "confidence": 0.81,
            "recommended_review_priority": "high",
        },
    ).json()

    # Workflow B blocked on unconfirmed incident
    wf_b_blocked = v2_client.post(
        "/api/v1/automation/test-workflow",
        headers=op_h,
        json={"workflow": "WORKFLOW_B_APPROVED_NOTIFICATION", "incident_id": inc["id"]},
    )
    assert wf_b_blocked.status_code == 400

    # Workflow A deduplicates repeat calls
    wf_a1 = v2_client.post(
        "/api/v1/automation/test-workflow",
        headers=op_h,
        json={"workflow": "WORKFLOW_A_CANDIDATE_NOTIFICATION", "incident_id": inc["id"]},
    )
    wf_a2 = v2_client.post(
        "/api/v1/automation/test-workflow",
        headers=op_h,
        json={"workflow": "WORKFLOW_A_CANDIDATE_NOTIFICATION", "incident_id": inc["id"]},
    )
    assert wf_a1.status_code == 200
    assert wf_a2.status_code == 200
    assert wf_a1.json()["id"] == wf_a2.json()["id"]

    # Confirm incident -> Workflow B now succeeds
    v2_client.post(
        f"/api/v1/incidents/{inc['id']}/review",
        headers=rev_h,
        json={"decision": "CONFIRM", "notes": "Confirmed crowd bottleneck."},
    )
    wf_b_ok = v2_client.post(
        "/api/v1/automation/test-workflow",
        headers=op_h,
        json={"workflow": "WORKFLOW_B_APPROVED_NOTIFICATION", "incident_id": inc["id"]},
    )
    assert wf_b_ok.status_code == 200
    assert wf_b_ok.json()["status"] == "SUCCESS"

    # Webhook callback HMAC signature validation
    cb_payload = json.dumps(
        {
            "execution_id": "exec-99",
            "workflow_name": "WORKFLOW_C_FAILURE_HANDLING",
            "incident_id": inc["id"],
            "status": "RETRYING",
            "attempt_count": 1,
            "error_message": "Timeout",
        }
    ).encode("utf-8")
    assert (
        v2_client.post(
            "/api/v1/automation/webhooks/callback",
            content=cb_payload,
            headers={"Content-Type": "application/json", "X-SafeGrid-Signature": "bad"},
        ).status_code
        == 401
    )
    good_cb = v2_client.post(
        "/api/v1/automation/webhooks/callback",
        content=cb_payload,
        headers={"Content-Type": "application/json", "X-SafeGrid-Signature": sign_webhook_payload(cb_payload)},
    )
    assert good_cb.status_code == 200


def test_analytics_export_and_job_websocket(v2_client):
    op_h = _login_headers(v2_client, "operator", "operator123")
    summary = v2_client.get("/api/v1/analytics/summary", headers=op_h)
    assert summary.status_code == 200
    assert "video_metrics" in summary.json()
    assert "reviewer_activity_metrics" in summary.json()

    export_csv = v2_client.get("/api/v1/analytics/export?format=csv", headers=op_h)
    assert export_csv.status_code == 200
    assert "incident_code" in export_csv.text

    with v2_client.websocket_connect("/ws/jobs/test-job-123") as ws:
        ws.send_text("ping")
        assert "pong" in ws.receive_text()


def test_pytorch_pipeline_and_evaluation(tmp_path):
    from ai.models.train import train_baseline_model
    from ai.evaluation.evaluator import evaluate_model
    from ai.inference.pipeline import SafeGridInferencePipeline

    weights_path = tmp_path / "weights.pt"
    report_path = tmp_path / "eval_report.json"

    train_info = train_baseline_model(weights_out_path=str(weights_path), epochs=6)
    assert weights_path.exists()
    assert train_info["training_samples"] > 0

    eval_report = evaluate_model(weights_path=str(weights_path), report_out_path=str(report_path))
    assert report_path.exists()
    assert 0.0 <= eval_report["metrics"]["roc_auc"] <= 1.0
    assert eval_report["is_synthetic_benchmark"] is True

    sample_mp4 = tmp_path / "motion.mp4"
    _make_sample_mp4(sample_mp4, num_frames=40, fps=10.0)
    pipeline = SafeGridInferencePipeline(weights_path=str(weights_path))
    output = pipeline.run(str(sample_mp4))
    assert output["model_version"] == "temporal-anomaly-v1"
    assert len(output["segment_scores"]) >= 1
    assert output["result"].overall_summary

