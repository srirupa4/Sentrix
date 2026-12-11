from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    status: str
    backend: str
    database: str
    redis: str
    gemini_configured: bool
    gemini_model: str
    pytorch_ready: bool
    active_model_version: str
    storage: str
    camera_mode: str
    limitations_notice: str
    evidence_disclaimer: str
    alarm_notice: str
    timestamp: datetime


class CameraBase(BaseModel):
    id: str
    name: str
    location_label: str
    zone: str = "General Concourse"
    latitude: float
    longitude: float
    status: str = "ONLINE"
    is_demo: bool = True


class CameraResponse(CameraBase):
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class DatasetConfigRequest(BaseModel):
    root_dir: str


class DatasetStatusResponse(BaseModel):
    dataset_name: str
    root_dir: str
    root_exists: bool
    validation_status: str
    videos_found: int
    videos_missing: int
    training_video_count: int
    testing_video_count: int
    malformed_entries_count: int
    excluded_categories_count: int
    processing_status: str
    manifest_path: Optional[str] = None
    missing_examples: List[str] = []
    malformed_examples: List[str] = []
    excluded_categories: List[str] = []
    last_validated_at: Optional[str] = None


class WorkflowCallbackPayload(BaseModel):
    execution_id: str
    workflow_name: str
    incident_id: Optional[str] = None
    notification_id: Optional[str] = None
    idempotency_key: Optional[str] = None
    status: str  # SUCCESS, FAILED, RETRYING
    attempt_count: int = 1
    error_message: Optional[str] = None
    response_payload: Optional[Dict[str, Any]] = None


class WorkflowExecutionResponse(BaseModel):
    id: str
    workflow_name: str
    incident_id: Optional[str] = None
    notification_id: Optional[str] = None
    execution_id: Optional[str] = None
    status: str
    attempt_count: int
    request_payload: Optional[Dict[str, Any]] = None
    response_payload: Optional[Dict[str, Any]] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationResponse(BaseModel):
    id: str
    incident_id: Optional[str] = None
    channel: str
    recipient_role: str
    status: str
    idempotency_key: str
    payload: Optional[Dict[str, Any]] = None
    error_message: Optional[str] = None
    retry_count: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
