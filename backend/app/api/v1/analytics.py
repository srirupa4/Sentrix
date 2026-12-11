import csv
import io
import json
from datetime import datetime
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_user_strict
from backend.app.database.session import get_db
from backend.app.models.incident import Incident
from backend.app.models.model_version import ModelVersion
from backend.app.models.processing_job import ProcessingJob
from backend.app.models.review import Review
from backend.app.models.video import Video

router = APIRouter(prefix="/api/v1/analytics", tags=["Analytics v1"])


@router.get("/summary")
def get_analytics_summary(
    camera_id: Optional[str] = Query(None),
    model_version: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    v_query = db.query(Video)
    j_query = db.query(ProcessingJob)
    i_query = db.query(Incident)

    if camera_id:
        v_query = v_query.filter(Video.camera_id == camera_id)
        i_query = i_query.filter(Incident.camera_id == camera_id)
    if model_version:
        i_query = i_query.filter(Incident.model_version == model_version)
    if status:
        i_query = i_query.filter(Incident.status == status)
    if category:
        i_query = i_query.filter(Incident.event_category == category)
    if date_from:
        try:
            dt = datetime.fromisoformat(date_from)
            v_query = v_query.filter(Video.created_at >= dt)
            i_query = i_query.filter(Incident.created_at >= dt)
        except ValueError:
            pass
    if date_to:
        try:
            dt = datetime.fromisoformat(date_to)
            v_query = v_query.filter(Video.created_at <= dt)
            i_query = i_query.filter(Incident.created_at <= dt)
        except ValueError:
            pass

    videos = v_query.all()
    jobs = j_query.all()
    incidents = i_query.all()

    total_videos = len(videos)
    processed_videos = sum(1 for v in videos if v.analysis_status == "COMPLETED")
    active_jobs = sum(1 for j in jobs if j.status in {"QUEUED", "RUNNING"})
    failed_jobs = sum(1 for j in jobs if j.status == "FAILED")
    latencies = [j.latency_ms for j in jobs if j.latency_ms is not None]
    avg_processing_ms = round(sum(latencies) / len(latencies), 2) if latencies else 0.0

    confirmed = sum(1 for i in incidents if i.status in {"CONFIRMED", "VERIFIED"})
    dismissed = sum(1 for i in incidents if i.status == "DISMISSED")
    inconclusive = sum(1 for i in incidents if i.status == "INCONCLUSIVE")
    pending = sum(1 for i in incidents if i.status == "PENDING_REVIEW")

    by_category = {}
    by_camera = {}
    for inc in incidents:
        by_category[inc.event_category] = by_category.get(inc.event_category, 0) + 1
        by_camera[inc.camera_id] = by_camera.get(inc.camera_id, 0) + 1

    reviews = db.query(Review).order_by(Review.created_at.desc()).limit(200).all()
    reviewer_activity = {}
    for r in reviews:
        reviewer_activity[r.reviewer_username] = reviewer_activity.get(r.reviewer_username, 0) + 1

    return {
        "video_metrics": {
            "total_uploaded_videos": total_videos,
            "total_processed_videos": processed_videos,
            "active_processing_jobs": active_jobs,
            "processing_failures": failed_jobs,
            "average_processing_time_ms": avg_processing_ms,
        },
        "reviewer_activity_metrics": {
            "total_candidate_incidents": len(incidents),
            "pending_review": pending,
            "confirmed_candidates": confirmed,
            "dismissed_candidates": dismissed,
            "inconclusive_candidates": inconclusive,
            "reviews_recorded": len(reviews),
            "reviews_by_user": [{"reviewer": k, "count": v} for k, v in reviewer_activity.items()],
        },
        "breakdowns": {
            "by_category": [{"category": k, "count": v} for k, v in by_category.items()],
            "by_camera": [{"camera_id": k, "count": v} for k, v in by_camera.items()],
            "by_status": [
                {"status": "PENDING_REVIEW", "count": pending},
                {"status": "CONFIRMED", "count": confirmed},
                {"status": "DISMISSED", "count": dismissed},
                {"status": "INCONCLUSIVE", "count": inconclusive},
            ],
        },
        "note": "Reviewer activity metrics are kept strictly separate from AI model evaluation benchmarks.",
    }


@router.get("/model-performance")
def get_model_performance(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    versions = db.query(ModelVersion).order_by(ModelVersion.created_at.desc()).all()
    eval_file = Path("./ai/experiments/evaluation_report.json")
    latest_eval = None
    if eval_file.exists():
        try:
            with open(eval_file, "r", encoding="utf-8") as f:
                latest_eval = json.load(f)
        except Exception:
            latest_eval = None

    return {
        "model_versions": [
            {
                "id": m.id,
                "name": m.name,
                "version": m.version,
                "architecture": m.architecture,
                "dataset_name": m.dataset_name,
                "metrics": m.metrics_json,
                "is_active": m.is_active,
                "is_simulated_eval": m.is_simulated_eval,
                "created_at": m.created_at.isoformat(),
            }
            for m in versions
        ],
        "latest_evaluation_report": latest_eval,
        "disclaimer": (
            "Model evaluation metrics are measured strictly on held-out test benchmarks "
            "and never fabricated or merged with operational review counts."
        ),
    }


@router.get("/export")
def export_review_summary(
    format: str = Query("csv"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).all()
    rows = []
    for inc in incidents:
        latest_rev = inc.reviews[0] if inc.reviews else None
        rows.append(
            {
                "incident_code": inc.incident_code or inc.id[:8],
                "incident_id": inc.id,
                "camera_id": inc.camera_id,
                "event_category": inc.event_category,
                "start_seconds": inc.start_seconds,
                "end_seconds": inc.end_seconds,
                "model_version": inc.model_version,
                "ai_score": inc.confidence,
                "status": inc.status,
                "latest_reviewer": latest_rev.reviewer_name if latest_rev else "",
                "latest_decision": latest_rev.decision if latest_rev else "",
                "latest_notes": latest_rev.notes if latest_rev else "",
                "created_at": inc.created_at.isoformat(),
            }
        )

    if format.lower() == "json":
        return JSONResponse(content={"exported_at": datetime.utcnow().isoformat(), "records": rows})

    output = io.StringIO()
    fieldnames = list(rows[0].keys()) if rows else [
        "incident_code", "incident_id", "camera_id", "event_category", "status"
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for r in rows:
        writer.writerow(r)
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=safegrid_review_summary.csv"},
    )
