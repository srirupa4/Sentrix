from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

IncidentStatus = Literal[
    "PENDING_REVIEW",
    "CONFIRMED",
    "DISMISSED",
    "INCONCLUSIVE",
]

ReviewDecision = Literal["CONFIRM", "DISMISS", "INCONCLUSIVE"]


class EvidenceResponse(BaseModel):
    id: str
    incident_id: str
    evidence_type: str
    file_path: str
    signed_url: Optional[str] = None
    start_seconds: Optional[float] = None
    end_seconds: Optional[float] = None
    face_blurred: bool = False
    checksum_sha256: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReviewCreate(BaseModel):
    decision: ReviewDecision
    notes: Optional[str] = Field(None, description="Reviewer explanation notes (required for DISMISS)")


class ReviewResponse(BaseModel):
    id: str
    incident_id: str
    reviewer_id: Optional[str] = None
    reviewer_username: str
    reviewer_name: str
    decision: str
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class IncidentResponse(BaseModel):
    id: str
    incident_code: Optional[str] = None
    source: str
    video_id: Optional[str] = None
    camera_id: str
    model_version: str
    registered_camera_location: str
    latitude: float
    longitude: float
    event_category: str
    start_seconds: float
    end_seconds: float
    description: str
    people_involved_count: int = 1
    visible_distress_cues: List[str] = Field(default_factory=list)
    confidence: float
    uncertainty_notes: str
    recommended_review_priority: str
    evidence_clip_path: Optional[str] = None
    signed_clip_url: Optional[str] = None
    thumbnail_paths: List[str] = Field(default_factory=list)
    signed_thumbnail_urls: List[str] = Field(default_factory=list)
    face_blur_applied: bool = False
    status: str
    dismiss_reason: Optional[str] = None
    escalation_notes: Optional[str] = None
    alarm_approved: bool = False
    alarm_approved_at: Optional[datetime] = None
    alarm_approved_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    reviews: List[ReviewResponse] = Field(default_factory=list)
    evidence_items: List[EvidenceResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ManualDemoEventCreate(BaseModel):
    event_category: str = "UNUSUAL_CROWD_CONGESTION"
    camera_id: str = "CAM-DEMO-01"
    location: str = "Platform 2 North (DEMO TEST EVENT)"
    latitude: float = 12.9720
    longitude: float = 77.5950
    start_seconds: float = 5.0
    end_seconds: float = 12.0
    description: str = "Simulated drill scenario: unusual crowd congestion near escalator landing."
    confidence: float = 0.85
    uncertainty_notes: str = "Demo script simulated observation; model confidence is not proof."
    recommended_review_priority: str = "high"


class LegacyIncidentReviewAction(BaseModel):
    action: Literal["VERIFY", "DISMISS", "ESCALATE", "CLOSE", "APPROVE_ALARM", "CONFIRM", "INCONCLUSIVE"]
    reason_or_notes: Optional[str] = None
