import asyncio
import time
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from backend.app.database.session import SessionLocal
from backend.app.integrations.n8n_client import n8n_service
from backend.app.models.audit import AuditLog
from backend.app.models.processing_job import ProcessingJob
from backend.app.models.video import Video
from backend.app.services.ai_engine_service import ai_engine_service
from backend.app.services.incident_service import incident_service
from backend.app.services.notification_service import notification_manager
from backend.app.services.storage_service import storage_service
from backend.app.services.video_service import video_service
from backend.app.workers.celery_app import celery_app


def utcnow():
    return datetime.now(timezone.utc)


def _run_async(coro):
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None
    if loop and loop.is_running():
        # Schedule fire-and-forget on active loop when invoked inside FastAPI async context
        return asyncio.ensure_future(coro)
    return asyncio.run(coro)


async def execute_video_analysis_pipeline(job_id: str, video_id: str, db_factory=SessionLocal) -> None:
    db: Session = db_factory()
    t_start = time.perf_counter()
    try:
        video = db.query(Video).filter_by(id=video_id).first()
        job = db.query(ProcessingJob).filter_by(id=job_id).first()
        if not video or not job:
            return

        job.status = "RUNNING"
        job.started_at = utcnow()
        job.progress = 15
        job.current_stage = "FFMPEG_NORMALIZING"
        video.analysis_status = "PROCESSING"
        db.commit()

        await notification_manager.notify_analysis_progress(
            video_id=video_id,
            job_id=job_id,
            status="RUNNING",
            progress=25,
            message="Normalizing video stream via FFmpeg faststart...",
        )

        normalized_filename = f"{video.id}_normalized.mp4"
        normalized_path = str((storage_service.videos_dir / normalized_filename).resolve())
        norm_ok = video_service.normalize_video(video.stored_path, normalized_path)
        if norm_ok:
            video.normalized_path = normalized_path
            _, meta = video_service.validate_readability(normalized_path)
            if meta.get("duration", 0) > 0:
                video.duration_seconds = meta["duration"]
                video.fps = meta["fps"]
                video.width = meta["width"]
                video.height = meta["height"]
            db.commit()

        job.progress = 55
        job.current_stage = "PYTORCH_INFERENCE"
        video.analysis_status = "ANALYSING"
        db.commit()

        await notification_manager.notify_analysis_progress(
            video_id=video_id,
            job_id=job_id,
            status="RUNNING",
            progress=60,
            message="Sampling frames and running PyTorch temporal anomaly detection...",
        )

        analysis_result, model_version = ai_engine_service.analyze_video(
            video_path=video.normalized_path or video.stored_path,
            duration_seconds=video.duration_seconds or 20.0,
        )

        job.progress = 85
        job.current_stage = "CANDIDATE_STORAGE"
        video.overall_summary = analysis_result.overall_summary
        video.limitations = analysis_result.limitations
        video.analysis_status = "COMPLETED"
        db.commit()

        incidents = incident_service.create_incidents_from_analysis(
            db=db,
            video=video,
            analysis=analysis_result,
            model_version=model_version,
        )

        elapsed_ms = round((time.perf_counter() - t_start) * 1000.0, 2)
        job.status = "COMPLETED"
        job.progress = 100
        job.current_stage = "COMPLETED"
        job.latency_ms = elapsed_ms
        job.completed_at = utcnow()
        db.add(
            AuditLog(
                user_id="system-worker",
                user_role="SYSTEM",
                action="PROCESSING_JOB_COMPLETED",
                entity_type="processing_job",
                entity_id=job_id,
                outcome="SUCCESS",
                details={
                    "video_id": video_id,
                    "candidates_generated": len(incidents),
                    "latency_ms": elapsed_ms,
                },
            )
        )
        db.commit()

        await notification_manager.notify_analysis_progress(
            video_id=video_id,
            job_id=job_id,
            status="COMPLETED",
            progress=100,
            message=f"Processing complete. {len(incidents)} candidate incident(s) generated for human review.",
        )

        for inc in incidents:
            await notification_manager.notify_new_incident(
                {
                    "id": inc.id,
                    "incident_code": inc.incident_code,
                    "event_category": inc.event_category,
                    "confidence": inc.confidence,
                    "camera_id": inc.camera_id,
                    "status": inc.status,
                    "description": inc.description,
                    "priority": inc.recommended_review_priority,
                    "model_version": inc.model_version,
                }
            )
            await n8n_service.trigger_candidate_notification(db, inc)

    except Exception as exc:
        db.rollback()
        video = db.query(Video).filter_by(id=video_id).first()
        job = db.query(ProcessingJob).filter_by(id=job_id).first()
        if video:
            video.analysis_status = "FAILED"
            video.error_message = str(exc)
        if job:
            job.status = "FAILED"
            job.current_stage = "FAILED"
            job.error_message = str(exc)
            job.completed_at = utcnow()
        db.add(
            AuditLog(
                user_id="system-worker",
                user_role="SYSTEM",
                action="PROCESSING_JOB_FAILED",
                entity_type="processing_job",
                entity_id=job_id,
                outcome="FAILED",
                details={"video_id": video_id, "error": str(exc)},
            )
        )
        db.commit()
        await notification_manager.notify_analysis_progress(
            video_id=video_id,
            job_id=job_id,
            status="FAILED",
            progress=100,
            message=f"Processing failed: {str(exc)}",
        )
    finally:
        db.close()


@celery_app.task(name="safegrid.analyze_video_task", bind=True)
def analyze_video_task(self, job_id: str, video_id: str):
    """Celery task entrypoint executed by worker processes."""
    asyncio.run(execute_video_analysis_pipeline(job_id=job_id, video_id=video_id))
    return {"job_id": job_id, "video_id": video_id, "status": "DONE"}
