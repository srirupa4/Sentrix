from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class VideoResponse(BaseModel):
    id: str
    uploaded_by: Optional[str] = None
    original_filename: str
    stored_path: str
    normalized_path: Optional[str] = None
    signed_stream_url: Optional[str] = None
    checksum_sha256: Optional[str] = None
    duration_seconds: Optional[float] = None
    fps: Optional[float] = None
    width: Optional[int] = None
    height: Optional[int] = None
    file_size_bytes: int
    camera_id: str
    camera_location: str
    latitude: float
    longitude: float
    face_blur_requested: bool
    analysis_status: str
    overall_summary: Optional[str] = None
    limitations: Optional[str] = None
    error_message: Optional[str] = None
    retention_expires_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProcessingJobResponse(BaseModel):
    id: str
    video_id: str
    celery_task_id: Optional[str] = None
    status: str
    progress: int
    current_stage: str
    error_message: Optional[str] = None
    retry_count: int
    idempotency_key: Optional[str] = None
    latency_ms: Optional[float] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
