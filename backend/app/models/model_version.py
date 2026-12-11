import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, JSON, String, Text
from sqlalchemy.orm import relationship
from backend.app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), nullable=False)
    version = Column(String(50), unique=True, nullable=False, index=True)
    architecture = Column(String(120), nullable=False, default="TemporalAnomalyNet-PyTorch")
    weights_path = Column(String(512), nullable=True)
    dataset_name = Column(String(100), nullable=False, default="UCF-Crime (Non-Violent Baseline)")
    metrics_json = Column(JSON, nullable=True, default=dict)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, nullable=False, default=False)
    is_simulated_eval = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    incidents = relationship("Incident", back_populates="model_version_ref")
