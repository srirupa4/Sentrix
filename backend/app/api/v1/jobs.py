import uuid
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import get_current_user_strict, require_roles
from backend.app.database import session as db_session_module
from backend.app.database.session import get_db
from backend.app.models.audit import AuditLog
from backend.app.models.processing_job import ProcessingJob
from backend.app.models.video import Video
from backend.app.schemas.video import ProcessingJobResponse
from backend.app.workers.celery_app import is_redis_available
from backend.app.workers.tasks import analyze_video_task, execute_video_analysis_pipeline

router = APIRouter(prefix="/api/v1/jobs", tags=["Jobs v1"])


@router.get("", response_model=List[ProcessingJobResponse])
def list_jobs(
    status: Optional[str] = Query(None),
    video_id: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    query = db.query(ProcessingJob)
    if status:
        query = query.filter(ProcessingJob.status == status)
    if video_id:
        query = query.filter(ProcessingJob.video_id == video_id)
    return query.order_by(ProcessingJob.created_at.desc()).offset(offset).limit(limit).all()


@router.get("/{job_id}", response_model=ProcessingJobResponse)
def get_job(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    job = db.query(ProcessingJob).filter_by(id=job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Processing job not found.")
    return job


@router.post("/{job_id}/retry", response_model=ProcessingJobResponse)
async def retry_job(
    job_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["OPERATOR", "ADMIN"])),
):
    job = db.query(ProcessingJob).filter_by(id=job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Processing job not found.")
    if job.status != "FAILED":
        raise HTTPException(status_code=400, detail=f"Only FAILED jobs can be retried (current status: {job.status}).")

    # Prevent duplicate active job on same video
    active = (
        db.query(ProcessingJob)
        .filter(ProcessingJob.video_id == job.video_id, ProcessingJob.status.in_(["QUEUED", "RUNNING"]))
        .first()
    )
    if active:
        raise HTTPException(status_code=409, detail="Another active job is already running for this video.")

    video = db.query(Video).filter_by(id=job.video_id).first()
    if video:
        video.analysis_status = "QUEUED"
        video.error_message = None

    job.status = "QUEUED"
    job.progress = 5
    job.current_stage = "RETRY_QUEUED"
    job.error_message = None
    job.retry_count += 1
    job.idempotency_key = f"{job.video_id}:retry:{job.retry_count}:{uuid.uuid4().hex[:8]}"

    db.add(
        AuditLog(
            user_id=current_user.get("username", "operator"),
            user_role=current_user.get("role", "OPERATOR"),
            action="PROCESSING_JOB_RETRIED",
            entity_type="processing_job",
            entity_id=job.id,
            outcome="SUCCESS",
            details={"retry_count": job.retry_count, "video_id": job.video_id},
        )
    )
    db.commit()
    db.refresh(job)

    if is_redis_available() and not settings.CELERY_ALWAYS_EAGER:
        task = analyze_video_task.delay(job.id, job.video_id)
        job.celery_task_id = task.id
        db.commit()
        db.refresh(job)
    else:
        background_tasks.add_task(execute_video_analysis_pipeline, job.id, job.video_id, db_session_module.SessionLocal)

    return job
