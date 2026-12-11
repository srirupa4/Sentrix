from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ai.datasets.ucf_crime import UCFCrimeDatasetManager
from backend.app.core.config import settings
from backend.app.core.security import get_current_user_strict, require_roles
from backend.app.database.session import get_db
from backend.app.models.audit import AuditLog
from backend.app.models.system_setting import SystemSetting
from backend.app.schemas.system import DatasetConfigRequest, DatasetStatusResponse

router = APIRouter(prefix="/api/v1/datasets", tags=["Datasets v1"])


def _get_configured_root(db: Session) -> str:
    rec = db.query(SystemSetting).filter_by(key="ucf_crime_root_dir").first()
    if rec and isinstance(rec.value_json, dict) and rec.value_json.get("root_dir"):
        return str(rec.value_json["root_dir"])
    return settings.UCF_CRIME_ROOT_DIR


@router.get("/status", response_model=DatasetStatusResponse)
def get_dataset_status(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user_strict),
):
    root_dir = _get_configured_root(db)
    mgr = UCFCrimeDatasetManager(root_dir=root_dir, manifest_path=settings.UCF_CRIME_MANIFEST_PATH)
    status = mgr.load_cached_status()
    return DatasetStatusResponse(**status)


@router.post("/validate", response_model=DatasetStatusResponse)
def validate_dataset(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN", "OPERATOR"])),
):
    root_dir = _get_configured_root(db)
    mgr = UCFCrimeDatasetManager(root_dir=root_dir, manifest_path=settings.UCF_CRIME_MANIFEST_PATH)
    manifest = mgr.validate_and_generate_manifest()
    manifest.pop("entries", None)
    manifest["manifest_path"] = settings.UCF_CRIME_MANIFEST_PATH

    db.add(
        AuditLog(
            user_id=current_user.get("username", "admin"),
            user_role=current_user.get("role", "ADMIN"),
            action="DATASET_VALIDATED",
            entity_type="dataset",
            entity_id="ucf-crime",
            outcome="SUCCESS",
            details={
                "root_dir": root_dir,
                "validation_status": manifest["validation_status"],
                "videos_found": manifest["videos_found"],
                "videos_missing": manifest["videos_missing"],
            },
        )
    )
    db.commit()
    return DatasetStatusResponse(**manifest)


@router.post("/config", response_model=DatasetStatusResponse)
def configure_dataset_root(
    payload: DatasetConfigRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_roles(["ADMIN"])),
):
    rec = db.query(SystemSetting).filter_by(key="ucf_crime_root_dir").first()
    if not rec:
        rec = SystemSetting(
            key="ucf_crime_root_dir",
            value_json={"root_dir": payload.root_dir},
            description="Locally extracted UCF-Crime dataset root directory",
            updated_by=current_user.get("username", "admin"),
        )
        db.add(rec)
    else:
        rec.value_json = {"root_dir": payload.root_dir}
        rec.updated_by = current_user.get("username", "admin")
    db.commit()

    mgr = UCFCrimeDatasetManager(root_dir=payload.root_dir, manifest_path=settings.UCF_CRIME_MANIFEST_PATH)
    manifest = mgr.validate_and_generate_manifest()
    manifest.pop("entries", None)
    manifest["manifest_path"] = settings.UCF_CRIME_MANIFEST_PATH
    return DatasetStatusResponse(**manifest)
