import hashlib
import os
import re
from pathlib import Path
from typing import Optional
from fastapi import HTTPException, UploadFile
from backend.app.core.config import settings


class StorageService:
    def __init__(self, base_dir: str = settings.STORAGE_DIR):
        self.base_dir = Path(base_dir).resolve()
        self.videos_dir = Path(settings.VIDEO_STORAGE_PATH).resolve()
        self.evidence_dir = Path(settings.EVIDENCE_STORAGE_PATH).resolve()
        self.thumbnails_dir = (self.base_dir / "thumbnails").resolve()

        self.videos_dir.mkdir(parents=True, exist_ok=True)
        self.evidence_dir.mkdir(parents=True, exist_ok=True)
        self.thumbnails_dir.mkdir(parents=True, exist_ok=True)

    def sanitize_filename(self, filename: str) -> str:
        clean_name = os.path.basename(filename or "upload.mp4")
        clean_name = re.sub(r"[^a-zA-Z0-9_.-]", "_", clean_name)
        if not clean_name or clean_name.startswith("."):
            clean_name = "upload.mp4"
        return clean_name

    def validate_upload(self, file: UploadFile) -> str:
        safe_name = self.sanitize_filename(file.filename or "video.mp4")
        ext = safe_name.split(".")[-1].lower() if "." in safe_name else ""
        if ext not in settings.ALLOWED_VIDEO_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Unsupported file format '.{ext}'. "
                    f"Allowed types: {', '.join(settings.ALLOWED_VIDEO_EXTENSIONS)}"
                ),
            )
        return safe_name

    @staticmethod
    def compute_sha256(content: bytes) -> str:
        return hashlib.sha256(content).hexdigest()

    @staticmethod
    def compute_file_sha256(file_path: str) -> Optional[str]:
        if not file_path or not os.path.exists(file_path):
            return None
        h = hashlib.sha256()
        with open(file_path, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
        return h.hexdigest()

    def save_upload(self, file_content: bytes, destination_filename: str) -> str:
        dest_path = (self.videos_dir / destination_filename).resolve()
        if not str(dest_path).startswith(str(self.videos_dir)):
            raise HTTPException(status_code=400, detail="Path traversal attempt detected.")
        with open(dest_path, "wb") as f:
            f.write(file_content)
        return str(dest_path)

    def resolve_safe_path(self, path_str: str) -> Optional[Path]:
        if not path_str:
            return None
        candidate = Path(path_str)
        if not candidate.is_absolute():
            candidate = (self.base_dir.parent / candidate).resolve()
        else:
            candidate = candidate.resolve()
        if str(candidate).startswith(str(self.base_dir)) and candidate.exists():
            return candidate
        # Also allow legacy /storage/... virtual paths
        if path_str.startswith("/storage/"):
            rel = path_str[len("/storage/"):]
            mapped = (self.base_dir / rel).resolve()
            if str(mapped).startswith(str(self.base_dir)) and mapped.exists():
                return mapped
        return None

    def get_public_url(self, file_path: str) -> str:
        if not file_path:
            return ""
        try:
            rel = Path(file_path).resolve().relative_to(self.base_dir)
            return f"/storage/{rel.as_posix()}"
        except Exception:
            return file_path

    def delete_video_and_evidence(
        self,
        video_path: Optional[str],
        evidence_paths: list[str],
        thumbnail_paths: list[str],
        normalized_path: Optional[str] = None,
    ) -> bool:
        all_paths = [video_path, normalized_path, *evidence_paths, *thumbnail_paths]
        for p in all_paths:
            if not p:
                continue
            resolved = self.resolve_safe_path(p)
            target = str(resolved) if resolved else p
            if target and os.path.exists(target):
                try:
                    os.remove(target)
                except Exception:
                    pass
        return True


storage_service = StorageService()
