import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Index, JSON, String
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(100), nullable=False, default="system", index=True)
    user_role = Column(String(50), nullable=False, default="SYSTEM")

    action = Column(String(100), nullable=False, index=True)
    entity_type = Column(String(50), nullable=False, index=True)
    entity_id = Column(String(100), nullable=False, index=True)
    outcome = Column(String(50), nullable=False, default="SUCCESS")

    details = Column(JSON, nullable=True, default=dict)
    ip_address = Column(String(64), nullable=True)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    __table_args__ = (
        Index("ix_audit_entity", "entity_type", "entity_id"),
    )
