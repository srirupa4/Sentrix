import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.security import get_current_user_strict, hash_password, normalize_role, require_roles
from backend.app.database.session import get_db
from backend.app.models.audit import AuditLog
from backend.app.models.camera import Camera
from backend.app.models.model_version import ModelVersion
from backend.app.models.system_setting import SystemSetting
from backend.app.models.user import User
from backend.app.models.video import Video
from backend.app.schemas.auth import AuditLogResponse, UserCreate, UserResponse, UserUpdate
from backend.app.schemas.system import CameraBase, CameraResponse, HealthResponse
from backend.app.services.storage_service import storage_service
from backend.app.workers.celery_app import is_redis_available

router = APIRouter(prefix="/api/v1", tags=["Admin & System v1"])


class SettingsUpdatePayload(BaseModel):
    settings: Dict[str, Any]


@router.get("/cameras", response_model=List[CameraResponse])
def list_cameras(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    return db.query(Camera).order_by(Camera.id.asc()).all()


@router.get("/admin/users", response_model=List[UserResponse])
def admin_list_users(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    return db.query(User).order_by(User.created_at.asc()).all()


@router.post("/admin/users", response_model=UserResponse)
def admin_create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    if db.query(User).filter_by(username=payload.username).first():
        raise HTTPException(status_code=409, detail="Username already exists.")
    user = User(
        username=payload.username,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role=normalize_role(payload.role),
        display_name=payload.display_name,
        is_active=True,
    )
    db.add(user)
    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role="ADMIN",
            action="USER_CREATED",
            entity_type="user",
            entity_id=payload.username,
            outcome="SUCCESS",
            details={"role": user.role},
        )
    )
    db.commit()
    db.refresh(user)
    return user


@router.patch("/admin/users/{user_id}", response_model=UserResponse)
def admin_update_user(
    user_id: str,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    user = db.query(User).filter_by(id=user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if payload.role is not None:
        user.role = normalize_role(payload.role)
    if payload.display_name is not None:
        user.display_name = payload.display_name
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.password:
        user.hashed_password = hash_password(payload.password)

    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role="ADMIN",
            action="USER_UPDATED",
            entity_type="user",
            entity_id=user.id,
            outcome="SUCCESS",
            details={"role": user.role, "is_active": user.is_active},
        )
    )
    db.commit()
    db.refresh(user)
    return user


@router.get("/admin/cameras", response_model=List[CameraResponse])
def admin_list_cameras(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    return db.query(Camera).order_by(Camera.id.asc()).all()


@router.post("/admin/cameras", response_model=CameraResponse)
def admin_create_camera(
    payload: CameraBase,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    if db.query(Camera).filter_by(id=payload.id).first():
        raise HTTPException(status_code=409, detail="Camera ID already exists.")
    cam = Camera(**payload.model_dump())
    db.add(cam)
    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role="ADMIN",
            action="CAMERA_CREATED",
            entity_type="camera",
            entity_id=cam.id,
            outcome="SUCCESS",
            details={"name": cam.name, "zone": cam.zone},
        )
    )
    db.commit()
    db.refresh(cam)
    return cam


@router.patch("/admin/cameras/{camera_id}", response_model=CameraResponse)
def admin_update_camera(
    camera_id: str,
    payload: CameraBase,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    cam = db.query(Camera).filter_by(id=camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found.")
    cam.name = payload.name
    cam.location_label = payload.location_label
    cam.zone = payload.zone
    cam.latitude = payload.latitude
    cam.longitude = payload.longitude
    cam.status = payload.status
    cam.is_demo = payload.is_demo
    db.commit()
    db.refresh(cam)
    return cam


@router.get("/admin/system-health", response_model=HealthResponse)
def admin_system_health(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN", "OPERATOR", "REVIEWER"])),
):
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = f"unhealthy: {exc}"

    storage_status = "ready" if os.path.exists(settings.STORAGE_DIR) and os.access(settings.STORAGE_DIR, os.W_OK) else "unwritable"
    redis_status = "connected" if is_redis_available() else "offline (local fallback active)"
    gemini_configured = bool(settings.GEMINI_API_KEY and len(settings.GEMINI_API_KEY.strip()) > 10)
    try:
        import torch  # noqa: F401
        pytorch_ready = True
    except Exception:
        pytorch_ready = False

    active_mv = db.query(ModelVersion).filter_by(is_active=True).first()
    return HealthResponse(
        status="ok" if db_status == "connected" else "degraded",
        backend="online",
        database=db_status,
        redis=redis_status,
        gemini_configured=gemini_configured,
        gemini_model=settings.GEMINI_MODEL,
        pytorch_ready=pytorch_ready,
        active_model_version=active_mv.version if active_mv else "temporal-anomaly-v1",
        storage=storage_status,
        camera_mode=settings.CAMERA_STREAM_NOTICE,
        limitations_notice=settings.CORE_LIMITATION_NOTICE,
        evidence_disclaimer=settings.AI_EVIDENCE_DISCLAIMER,
        alarm_notice=settings.ALARM_SIMULATION_NOTICE,
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/admin/models")
def admin_list_models(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN", "REVIEWER", "OPERATOR"])),
):
    models = db.query(ModelVersion).order_by(ModelVersion.created_at.desc()).all()
    return [
        {
            "id": m.id,
            "name": m.name,
            "version": m.version,
            "architecture": m.architecture,
            "weights_path": m.weights_path,
            "dataset_name": m.dataset_name,
            "metrics_json": m.metrics_json,
            "notes": m.notes,
            "is_active": m.is_active,
            "is_simulated_eval": m.is_simulated_eval,
            "created_at": m.created_at.isoformat(),
        }
        for m in models
    ]


@router.post("/admin/models/evaluate")
def admin_run_model_evaluation(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    from ai.evaluation.evaluator import evaluate_model

    manifest_path = settings.UCF_CRIME_MANIFEST_PATH if os.path.exists(settings.UCF_CRIME_MANIFEST_PATH) else None
    report = evaluate_model(manifest_path=manifest_path)

    mv = db.query(ModelVersion).filter_by(version=report["model_version"]).first()
    if mv:
        mv.metrics_json = report["metrics"]
        mv.is_simulated_eval = report["is_synthetic_benchmark"]
        mv.dataset_name = report["dataset_evaluated"]
        db.commit()

    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role="ADMIN",
            action="MODEL_EVALUATION_EXECUTED",
            entity_type="model_version",
            entity_id=report["model_version"],
            outcome="SUCCESS",
            details={"is_synthetic": report["is_synthetic_benchmark"], "metrics": report["metrics"]},
        )
    )
    db.commit()
    return report


@router.get("/admin/settings")
def admin_get_settings(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    rows = db.query(SystemSetting).all()
    return {r.key: r.value_json for r in rows}


@router.put("/admin/settings")
def admin_update_settings(
    payload: SettingsUpdatePayload,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    for k, v in payload.settings.items():
        rec = db.query(SystemSetting).filter_by(key=k).first()
        if not rec:
            rec = SystemSetting(key=k, value_json=v if isinstance(v, dict) else {"value": v})
            db.add(rec)
        else:
            rec.value_json = v if isinstance(v, dict) else {"value": v}
        rec.updated_by = current_user.get("username", "admin")

    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role="ADMIN",
            action="SYSTEM_SETTINGS_UPDATED",
            entity_type="system_settings",
            entity_id="global",
            outcome="SUCCESS",
            details={"keys": list(payload.settings.keys())},
        )
    )
    db.commit()
    return {"status": "updated", "keys": list(payload.settings.keys())}


@router.post("/admin/retention/purge")
def admin_purge_expired_videos(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    now = datetime.now(timezone.utc)
    expired = db.query(Video).filter(Video.retention_expires_at.isnot(None), Video.retention_expires_at < now).all()
    purged_count = 0
    for v in expired:
        evidence_paths = [inc.evidence_clip_path for inc in v.incidents if inc.evidence_clip_path]
        thumb_paths: list[str] = []
        for inc in v.incidents:
            if inc.thumbnail_paths:
                thumb_paths.extend(inc.thumbnail_paths)
        storage_service.delete_video_and_evidence(v.stored_path, evidence_paths, thumb_paths, v.normalized_path)
        db.delete(v)
        purged_count += 1

    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role="ADMIN",
            action="RETENTION_PURGE_EXECUTED",
            entity_type="video",
            entity_id="retention-policy",
            outcome="SUCCESS",
            details={"purged_videos": purged_count},
        )
    )
    db.commit()
    return {"purged_videos": purged_count}


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    action: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN", "REVIEWER", "OPERATOR"])),
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type)
    return query.order_by(AuditLog.created_at.desc()).offset(offset).limit(limit).all()
