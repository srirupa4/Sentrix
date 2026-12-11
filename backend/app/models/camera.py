from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, String
from sqlalchemy.orm import relationship
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class Camera(Base):
    __tablename__ = "cameras"

    id = Column(String(50), primary_key=True)
    name = Column(String(100), nullable=False)
    location_label = Column(String(255), nullable=False)
    zone = Column(String(100), nullable=False, default="General Concourse")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    status = Column(String(30), nullable=False, default="ONLINE", index=True)
    is_demo = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    videos = relationship("Video", back_populates="camera", lazy="select")
    incidents = relationship("Incident", back_populates="camera", lazy="select")
