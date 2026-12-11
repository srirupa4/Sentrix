import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    incident_code = Column(String(32), unique=True, index=True, nullable=True)

    # Source separation: UPLOADED_VIDEO_AI_ANALYSIS vs MANUAL_DEMO_EVENT
    source = Column(String(50), nullable=False, default="UPLOADED_VIDEO_AI_ANALYSIS", index=True)

    video_id = Column(String(36), ForeignKey("videos.id", ondelete="CASCADE"), nullable=True, index=True)
    camera_id = Column(String(50), ForeignKey("cameras.id", ondelete="SET NULL"), nullable=False, default="CAM-01", index=True)
    model_version_id = Column(String(36), ForeignKey("model_versions.id", ondelete="SET NULL"), nullable=True)
    model_version = Column(String(60), nullable=False, default="baseline-v1")

    registered_camera_location = Column(String(255), nullable=False, default="Main Concourse - Gate 4 (demo data)")
    latitude = Column(Float, nullable=False, default=12.9716)
    longitude = Column(Float, nullable=False, default=77.5946)

    # Original AI prediction fields (kept immutable relative to human reviews)
    event_category = Column(String(60), nullable=False, index=True)
    start_seconds = Column(Float, nullable=False, default=0.0, index=True)
    end_seconds = Column(Float, nullable=False, default=0.0)
    description = Column(Text, nullable=False)
    people_involved_count = Column(Integer, nullable=False, default=1)
    visible_distress_cues = Column(JSON, nullable=True, default=list)
    confidence = Column(Float, nullable=False, default=0.5)
    uncertainty_notes = Column(Text, nullable=False, default="Model confidence is not proof; human review required.")
    recommended_review_priority = Column(String(20), nullable=False, default="medium")

    # Legacy inline asset refs retained for compatibility alongside normalized evidence table
    evidence_clip_path = Column(String(512), nullable=True)
    thumbnail_paths = Column(JSON, nullable=True, default=list)
    face_blur_applied = Column(Boolean, default=False, nullable=False)

    # Incident lifecycle: PENDING_REVIEW -> CONFIRMED / DISMISSED / INCONCLUSIVE (plus VERIFIED/ESCALATED/CLOSED compat)
    status = Column(String(30), nullable=False, default="PENDING_REVIEW", index=True)
    dismiss_reason = Column(Text, nullable=True)
    escalation_notes = Column(Text, nullable=True)

    # Simulated alarm metadata
    alarm_approved = Column(Boolean, default=False, nullable=False)
    alarm_approved_at = Column(DateTime(timezone=True), nullable=True)
    alarm_approved_by = Column(String(100), nullable=True)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    video = relationship("Video", back_populates="incidents")
    camera = relationship("Camera", back_populates="incidents")
    model_version_ref = relationship("ModelVersion", back_populates="incidents")
    evidence_items = relationship("Evidence", back_populates="incident", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="incident", cascade="all, delete-orphan", order_by="Review.created_at.desc()")
    notifications = relationship("Notification", back_populates="incident", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_incidents_status_category", "status", "event_category"),
        Index("ix_incidents_video_start", "video_id", "start_seconds"),
    )
