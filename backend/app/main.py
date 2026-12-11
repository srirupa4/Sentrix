import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from backend.app.api.v1 import (
    admin as v1_admin,
    analytics as v1_analytics,
    auth as v1_auth,
    automation as v1_automation,
    datasets as v1_datasets,
    incidents as v1_incidents,
    jobs as v1_jobs,
    videos as v1_videos,
    websockets as v1_websockets,
)
from backend.app.core.config import settings
from backend.app.database.session import Base, SessionLocal, engine
import backend.app.models  # noqa: F401
from backend.app.models.camera import Camera
from backend.app.models.model_version import ModelVersion
from backend.app.models.system_setting import SystemSetting
from backend.app.services.auth_service import init_default_users

# Legacy compatibility routers (for /api/* routes used by existing tests)
from backend.routers import (
    audit_router,
    auth_router,
    cameras_router,
    download_router,
    health_router,
    incidents_router,
    videos_router,
)

SAMPLE_CAMERAS = [
    {
        "id": "CAM-01",
        "name": "Central Concourse North",
        "location_label": "Station Concourse - Gate 4 (demo data)",
        "zone": "Transit Concourse",
        "latitude": 12.9716,
        "longitude": 77.5946,
        "status": "ONLINE",
        "is_demo": True,
    },
    {
        "id": "CAM-02",
        "name": "Transit Platform 2",
        "location_label": "Subway Platform 2 East (demo data)",
        "zone": "Platform East",
        "latitude": 12.9735,
        "longitude": 77.5960,
        "status": "ONLINE",
        "is_demo": True,
    },
    {
        "id": "CAM-03",
        "name": "Pedestrian Underpass",
        "location_label": "Terminal Pedestrian Tunnel (demo data)",
        "zone": "Pedestrian Corridor",
        "latitude": 12.9702,
        "longitude": 77.5925,
        "status": "ONLINE",
        "is_demo": True,
    },
    {
        "id": "CAM-04",
        "name": "West Gate Escalator",
        "location_label": "Corridor Escalator West (demo data)",
        "zone": "West Entrance",
        "latitude": 12.9722,
        "longitude": 77.5910,
        "status": "ONLINE",
        "is_demo": True,
    },
    {
        "id": "CAM-DEMO-01",
        "name": "Simulation Drill Node",
        "location_label": "Training & Drill Concourse (DEMO TEST EVENT)",
        "zone": "Simulation Zone",
        "latitude": 12.9720,
        "longitude": 77.5950,
        "status": "ONLINE",
        "is_demo": True,
    },
]


def seed_initial_data(db: Session) -> None:
    init_default_users(db)

    for c in SAMPLE_CAMERAS:
        if not db.query(Camera).filter_by(id=c["id"]).first():
            db.add(Camera(**c))

    if not db.query(ModelVersion).filter_by(version="temporal-anomaly-v1").first():
        db.add(
            ModelVersion(
                name="SafeGrid Temporal Anomaly Scorer",
                version="temporal-anomaly-v1",
                architecture="TemporalAnomalyNet (PyTorch 1D-Conv + MIL)",
                weights_path="./ai/models/weights/temporal_anomaly_v1.pt",
                dataset_name="UCF-Crime (Non-Violent Public-Safety Scope)",
                metrics_json={},
                notes="Initial PyTorch baseline; evaluate via Admin > Model Versions.",
                is_active=True,
                is_simulated_eval=False,
            )
        )

    defaults = {
        "retention_policy": {"retention_days": settings.RETENTION_DAYS, "auto_purge_enabled": False},
        "notification_policy": {
            "n8n_enabled": bool(settings.N8N_WEBHOOK_URL),
            "max_retries": settings.N8N_MAX_RETRIES,
            "simulated_only": True,
        },
        "ucf_crime_root_dir": {"root_dir": settings.UCF_CRIME_ROOT_DIR},
    }
    for k, val in defaults.items():
        if not db.query(SystemSetting).filter_by(key=k).first():
            db.add(SystemSetting(key=k, value_json=val, updated_by="system"))

    db.commit()


def ensure_sqlite_schema_upgraded(db_engine) -> None:
    """Safely adds new v2 columns to legacy SQLite databases without losing existing rows."""
    if not str(db_engine.url).startswith("sqlite"):
        return
    inspector = inspect(db_engine)
    migrations = {
        "users": [
            ("email", "VARCHAR(120)"),
            ("is_active", "BOOLEAN NOT NULL DEFAULT 1"),
        ],
        "cameras": [
            ("zone", "VARCHAR(100) NOT NULL DEFAULT 'General Concourse'"),
        ],
        "videos": [
            ("uploaded_by", "VARCHAR(36)"),
            ("checksum_sha256", "VARCHAR(64)"),
            ("fps", "FLOAT"),
            ("width", "INTEGER"),
            ("height", "INTEGER"),
            ("retention_expires_at", "DATETIME"),
        ],
        "incidents": [
            ("incident_code", "VARCHAR(32)"),
            ("model_version_id", "VARCHAR(36)"),
            ("model_version", "VARCHAR(60) NOT NULL DEFAULT 'baseline-v1'"),
        ],
        "audit_logs": [
            ("ip_address", "VARCHAR(64)"),
        ],
    }
    with db_engine.begin() as conn:
        for table_name, cols in migrations.items():
            if not inspector.has_table(table_name):
                continue
            existing_cols = {c["name"] for c in inspector.get_columns(table_name)}
            for col_name, col_def in cols:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_sqlite_schema_upgraded(engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="SafeGrid AI Platform",
    version=settings.APP_VERSION,
    description=(
        "SafeGrid AI — AI-Assisted CCTV Video Analysis & Human-Reviewed Incident Management Platform.\n\n"
        "CORE PRINCIPLE: AI identifies. Humans decide. SafeGrid records the evidence and decision."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Versioned REST & WebSocket APIs (/api/v1/*)
app.include_router(v1_auth.router)
app.include_router(v1_videos.router)
app.include_router(v1_jobs.router)
app.include_router(v1_incidents.router)
app.include_router(v1_analytics.router)
app.include_router(v1_admin.router)
app.include_router(v1_datasets.router)
app.include_router(v1_automation.router)
app.include_router(v1_websockets.router)

# Legacy /api/* & download routes preserved for backward compatibility
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(videos_router)
app.include_router(incidents_router)
app.include_router(cameras_router)
app.include_router(audit_router)
app.include_router(download_router)

# Serve built SPA if present (frontend/dist or dist/)
_dist_dir = "frontend/dist" if os.path.exists("frontend/dist/index.html") else ("dist" if os.path.exists("dist/index.html") else None)
if _dist_dir:
    _assets = os.path.join(_dist_dir, "assets")
    if os.path.exists(_assets):
        app.mount("/assets", StaticFiles(directory=_assets), name="assets")


@app.get("/")
def root(request: Request):
    accept = request.headers.get("accept", "")
    if _dist_dir and "text/html" in accept:
        return FileResponse(os.path.join(_dist_dir, "index.html"))
    return {
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "notice": settings.CORE_LIMITATION_NOTICE,
        "evidence_disclaimer": settings.AI_EVIDENCE_DISCLAIMER,
        "health_check": "/api/health",
        "api_docs": "/docs",
    }
