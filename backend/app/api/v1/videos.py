import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from fastapi.security import HTTPAuthorizationCredentials
from backend.app.core.security import (
    create_signed_media_token,
    decode_jwt_token,
    get_current_user_strict,
    require_roles,
    security,
    verify_signed_media_token,
)
from backend.app.database import session as db_session_module
from backend.app.database.session import get_db
from backend.app.models.audit import AuditLog
from backend.app.models.camera import Camera
from backend.app.models.incident import Incident
from backend.app.models.processing_job import ProcessingJob
from backend.app.models.video import Video
from backend.app.schemas.video import ProcessingJobResponse, VideoResponse
from backend.app.services.storage_service import storage_service
from backend.app.services.video_service import video_service
from backend.app.workers.celery_app import is_redis_available
from backend.app.workers.tasks import analyze_video_task, execute_video_analysis_pipeline

router = APIRouter(prefix="/api/v1/videos", tags=["Videos v1"])


def _enrich_video_response(video: Video) -> VideoResponse:
    data = VideoResponse.model_validate(video)
    token = create_signed_media_token("video", video.id)
    data.signed_stream_url = f"/api/v1/videos/{video.id}/stream?token={token}"
    return data


@router.post("/upload", response_model=VideoResponse)
async def upload_video(
    file: UploadFile = File(...),
    camera_id: str = Form("CAM-01"),
    camera_location: str = Form("Station Concourse - Gate 4 (demo data)"),
    face_blur_requested: bool = Form(False),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["OPERATOR", "ADMIN"])),
):
    safe_filename = storage_service.validate_upload(file)
    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"Uploaded file exceeds maximum allowed limit of {settings.MAX_UPLOAD_SIZE_MB}MB.",
        )

    checksum = storage_service.compute_sha256(content)
    video_id = str(uuid.uuid4())
    ext = safe_filename.split(".")[-1].lower()
    stored_path = storage_service.save_upload(content, f"{video_id}.{ext}")

    # Validate readability & duration
    readable, meta = video_service.validate_readability(stored_path)
    duration = float(meta["duration"])
    if duration > settings.MAX_DURATION_SECONDS:
        storage_service.delete_video_and_evidence(stored_path, [], [])
        raise HTTPException(
            status_code=400,
            detail=f"Video duration {duration:.1f}s exceeds limit of {settings.MAX_DURATION_SECONDS}s.",
        )

    cam = db.query(Camera).filter_by(id=camera_id).first()
    resolved_location = cam.location_label if cam else camera_location
    lat = cam.latitude if cam else 12.9716
    lng = cam.longitude if cam else 77.5946

    video = Video(
        id=video_id,
        uploaded_by=current_user.get("uid") or None,
        original_filename=safe_filename,
        stored_path=stored_path,
        checksum_sha256=checksum,
        duration_seconds=duration,
        fps=meta["fps"],
        width=meta["width"],
        height=meta["height"],
        file_size_bytes=len(content),
        camera_id=camera_id,
        camera_location=resolved_location,
        latitude=lat,
        longitude=lng,
        face_blur_requested=face_blur_requested,
        analysis_status="UPLOADED",
        retention_expires_at=datetime.now(timezone.utc) + timedelta(days=settings.RETENTION_DAYS),
    )
    db.add(video)
    db.add(
        AuditLog(
            user_id=current_user.get("username", "operator"),
            user_role=current_user.get("role", "OPERATOR"),
            action="VIDEO_UPLOADED",
            entity_type="video",
            entity_id=video_id,
            outcome="SUCCESS",
            details={
                "filename": safe_filename,
                "size_bytes": len(content),
                "checksum_sha256": checksum,
                "camera_id": camera_id,
                "readable": readable,
            },
        )
    )
    db.commit()
    db.refresh(video)
    return _enrich_video_response(video)


@router.post("/{video_id}/analyze", response_model=ProcessingJobResponse)
async def analyze_video(
    video_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["OPERATOR", "ADMIN"])),
):
    video = db.query(Video).filter_by(id=video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found.")

    # Duplicate processing job prevention
    active_job = (
        db.query(ProcessingJob)
        .filter(ProcessingJob.video_id == video_id, ProcessingJob.status.in_(["QUEUED", "RUNNING"]))
        .first()
    )
    if active_job:
        raise HTTPException(
            status_code=409,
            detail=f"A processing job ({active_job.id}) is already {active_job.status} for this video.",
        )

    job_id = str(uuid.uuid4())
    job = ProcessingJob(
        id=job_id,
        video_id=video_id,
        status="QUEUED",
        progress=5,
        current_stage="QUEUED",
        idempotency_key=f"{video_id}:{uuid.uuid4().hex[:12]}",
    )
    video.analysis_status = "QUEUED"
    db.add(job)
    db.add(
        AuditLog(
            user_id=current_user.get("username", "operator"),
            user_role=current_user.get("role", "OPERATOR"),
            action="PROCESSING_JOB_CREATED",
            entity_type="processing_job",
            entity_id=job_id,
            outcome="SUCCESS",
            details={"video_id": video_id},
        )
    )
    db.commit()
    db.refresh(job)

    if is_redis_available() and not settings.CELERY_ALWAYS_EAGER:
        task = analyze_video_task.delay(job_id, video_id)
        job.celery_task_id = task.id
        db.commit()
        db.refresh(job)
    else:
        background_tasks.add_task(execute_video_analysis_pipeline, job_id, video_id, db_session_module.SessionLocal)

    return job


@router.get("", response_model=List[VideoResponse])
def list_videos(
    camera_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    query = db.query(Video)
    if camera_id:
        query = query.filter(Video.camera_id == camera_id)
    if status:
        query = query.filter(Video.analysis_status == status)
    if search:
        query = query.filter(Video.original_filename.ilike(f"%{search}%"))
    if date_from:
        try:
            dt = datetime.fromisoformat(date_from)
            query = query.filter(Video.created_at >= dt)
        except ValueError:
            pass
    if date_to:
        try:
            dt = datetime.fromisoformat(date_to)
            query = query.filter(Video.created_at <= dt)
        except ValueError:
            pass

    rows = query.order_by(Video.created_at.desc()).offset(offset).limit(limit).all()
    return [_enrich_video_response(v) for v in rows]


@router.get("/{video_id}", response_model=VideoResponse)
def get_video(
    video_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    video = db.query(Video).filter_by(id=video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found.")
    return _enrich_video_response(video)


@router.get("/{video_id}/stream")
async def stream_video(
    video_id: str,
    token: Optional[str] = Query(None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
):
    authorized = False
    if token and verify_signed_media_token(token, "video", video_id):
        authorized = True
    elif credentials and decode_jwt_token(credentials.credentials):
        authorized = True
    if not authorized:
        raise HTTPException(status_code=401, detail="Valid authentication or short-lived video token required.")

    video = db.query(Video).filter_by(id=video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found.")
    target = video.normalized_path or video.stored_path
    resolved = storage_service.resolve_safe_path(target)
    if not resolved:
        raise HTTPException(status_code=404, detail="Video file not found in private storage.")
    return FileResponse(path=str(resolved), media_type="video/mp4", filename=video.original_filename)


@router.delete("/{video_id}")
def delete_video(
    video_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["OPERATOR", "ADMIN"])),
):
    video = db.query(Video).filter_by(id=video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video not found.")

    incidents = db.query(Incident).filter_by(video_id=video_id).all()
    evidence_paths = [inc.evidence_clip_path for inc in incidents if inc.evidence_clip_path]
    thumbnail_paths: list[str] = []
    for inc in incidents:
        if inc.thumbnail_paths:
            thumbnail_paths.extend(inc.thumbnail_paths)

    storage_service.delete_video_and_evidence(
        video_path=video.stored_path,
        normalized_path=video.normalized_path,
        evidence_paths=evidence_paths,
        thumbnail_paths=thumbnail_paths,
    )

    db.delete(video)
    db.add(
        AuditLog(
            user_id=current_user.get("username", "operator"),
            user_role=current_user.get("role", "OPERATOR"),
            action="VIDEO_AND_EVIDENCE_DELETED",
            entity_type="video",
            entity_id=video_id,
            outcome="SUCCESS",
            details={"deleted_incidents_count": len(incidents)},
        )
    )
    db.commit()
    return {"status": "success", "message": f"Video {video_id} and associated evidence purged."}
