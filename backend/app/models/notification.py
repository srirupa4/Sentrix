import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    incident_id = Column(String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=True, index=True)
    channel = Column(String(40), nullable=False, default="N8N_SIMULATED")
    recipient_role = Column(String(30), nullable=False, default="REVIEWER")
    status = Column(String(20), nullable=False, default="PENDING", index=True)  # PENDING, SENT, FAILED, RETRYING
    idempotency_key = Column(String(128), unique=True, nullable=False, index=True)
    payload = Column(JSON, nullable=True, default=dict)
    error_message = Column(Text, nullable=True)
    retry_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    incident = relationship("Incident", back_populates="notifications")
    workflow_executions = relationship("WorkflowExecution", back_populates="notification")

    __table_args__ = (
        Index("ix_notifications_status_created", "status", "created_at"),
    )
