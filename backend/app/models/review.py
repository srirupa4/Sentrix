import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import relationship
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class Review(Base):
    __tablename__ = "reviews"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    incident_id = Column(String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    reviewer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    reviewer_username = Column(String(50), nullable=False)
    reviewer_name = Column(String(100), nullable=False)
    # CONFIRM, DISMISS, INCONCLUSIVE (and legacy VERIFY/ESCALATE/CLOSE/APPROVE_ALARM mapped cleanly)
    decision = Column(String(30), nullable=False, index=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    incident = relationship("Incident", back_populates="reviews")
    reviewer = relationship("User", back_populates="reviews")

    __table_args__ = (
        Index("ix_reviews_incident_created", "incident_id", "created_at"),
    )
