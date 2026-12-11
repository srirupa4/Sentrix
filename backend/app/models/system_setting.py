from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, JSON, String, Text
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key = Column(String(100), primary_key=True)
    value_json = Column(JSON, nullable=False, default=dict)
    description = Column(Text, nullable=True)
    updated_by = Column(String(100), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
