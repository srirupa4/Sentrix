"""
UCF-Crime Dataset Manager for SafeGrid AI.

Reference:
  "Real-World Anomaly Detection in Surveillance Videos"
  Waqas Sultani, Chen Chen, Mubarak Shah (CVPR 2018)
  https://www.crcv.ucf.edu/research/real-world-anomaly-detection-in-surveillance-videos/

Safety & Scope Policy:
  UCF-Crime contains 13 anomaly categories plus Normal videos. Several categories
  involve weapons or violent attacks. SafeGrid AI NEVER implements weapon detection,
  attack detection, or violent-act classification. Excluded categories are tracked
  strictly for dataset-manifest auditing and are excluded from application inference
  and UI demonstrations.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


# Categories excluded from application features and demonstrations per safety policy
EXCLUDED_VIOLENT_OR_WEAPON_CATEGORIES = {
    "Abuse",
    "Arson",
    "Assault",
    "Explosion",
    "Fighting",
    "Robbery",
    "Shooting",
}

# Categories permitted only for general non-violent anomaly research baseline
PERMITTED_BASELINE_MAPPING = {
    "Normal": "NO_EVENT_DETECTED",
    "Training_Normal_Videos_Anomaly": "NO_EVENT_DETECTED",
    "Testing_Normal_Videos_Anomaly": "NO_EVENT_DETECTED",
    "RoadAccidents": "ROAD_SAFETY_CONFLICT",
    "Burglary": "GENERAL_VIDEO_ANOMALY",
    "Shoplifting": "GENERAL_VIDEO_ANOMALY",
    "Stealing": "GENERAL_VIDEO_ANOMALY",
    "Vandalism": "ENVIRONMENTAL_ANOMALY",
    "Arrest": "UNUSUAL_CROWD_CONGESTION",
}

# Known corrupted/mismatched entries documented in the original UCF-Crime Anomaly_Train.txt
# where corrected author-provided split files should be preferred if present.
KNOWN_CORRUPTED_TRAIN_PREFIXES = ("#corrupted", "nan", "null")


class UCFCrimeDatasetManager:
    DATASET_NAME = "UCF-Crime (Sultani et al., CVPR 2018)"

    def __init__(self, root_dir: str, manifest_path: str = "./ai/datasets/manifests/ucf_crime_manifest.json"):
        self.root_dir = Path(root_dir)
        self.manifest_path = Path(manifest_path)

    def _find_split_files(self) -> Dict[str, Optional[Path]]:
        candidates = {
            "train_corrected": [
                self.root_dir / "Anomaly_Train_Corrected.txt",
                self.root_dir / "Anomaly_Train_Fixed.txt",
                self.root_dir / "splits" / "Anomaly_Train_Fixed.txt",
                self.root_dir / "Anomaly_Detection_splits" / "Anomaly_Train.txt",
                self.root_dir / "Anomaly_Train.txt",
            ],
            "test": [
                self.root_dir / "Anomaly_Test.txt",
                self.root_dir / "splits" / "Anomaly_Test.txt",
                self.root_dir / "Anomaly_Detection_splits" / "Anomaly_Test.txt",
            ],
            "temporal_annotations": [
                self.root_dir / "Temporal_Anomaly_Annotation_for_Testing_Videos.txt",
                self.root_dir / "annotations" / "Temporal_Anomaly_Annotation_for_Testing_Videos.txt",
            ],
        }
        resolved: Dict[str, Optional[Path]] = {}
        for key, paths in candidates.items():
            resolved[key] = next((p for p in paths if p.exists() and p.is_file()), None)
        return resolved

    def _resolve_video_path(self, rel_entry: str) -> Tuple[Path, str]:
        cleaned = rel_entry.strip().lstrip("/\\")
        # Extract raw folder category if present (e.g. "RoadAccidents/RoadAccidents001_x264.mp4")
        parts = cleaned.replace("\\", "/").split("/")
        raw_category = parts[0] if len(parts) > 1 else "Normal"
        if "Normal" in cleaned:
            raw_category = "Normal"
        direct = self.root_dir / cleaned
        if direct.exists():
            return direct, raw_category
        # Also search inside Anomaly_Videos or Videos subfolders
        for sub in ("Videos", "Anomaly-Videos", "UCF_Crimes/Videos"):
            alt = self.root_dir / sub / cleaned
            if alt.exists():
                return alt, raw_category
        return direct, raw_category

    def _parse_split_file(self, split_path: Path, split_name: str) -> Tuple[List[Dict[str, Any]], List[str]]:
        entries: List[Dict[str, Any]] = []
        malformed: List[str] = []
        seen_paths = set()

        with open(split_path, "r", encoding="utf-8", errors="replace") as f:
            for line_no, raw_line in enumerate(f, start=1):
                line = raw_line.strip()
                if not line:
                    continue
                if any(line.lower().startswith(p) for p in KNOWN_CORRUPTED_TRAIN_PREFIXES):
                    malformed.append(f"{split_path.name}:{line_no} -> corrupted entry '{line}'")
                    continue
                if line.startswith("#"):
                    continue
                # Take first token if space/tab-separated
                token = line.split()[0]
                if not token.lower().endswith((".mp4", ".avi", ".mkv", ".mov")):
                    malformed.append(f"{split_path.name}:{line_no} -> invalid video reference '{line}'")
                    continue
                if token in seen_paths:
                    # Deduplicate repeated lines common in corrupted Anomaly_Train.txt
                    continue
                seen_paths.add(token)

                resolved_path, raw_cat = self._resolve_video_path(token)
                is_excluded = raw_cat in EXCLUDED_VIOLENT_OR_WEAPON_CATEGORIES
                mapped_cat = None if is_excluded else PERMITTED_BASELINE_MAPPING.get(raw_cat, "GENERAL_VIDEO_ANOMALY")
                label = 0 if raw_cat.startswith("Normal") or "Normal" in token else 1

                entries.append(
                    {
                        "relative_path": token,
                        "resolved_path": str(resolved_path),
                        "exists": resolved_path.exists(),
                        "split": split_name,
                        "raw_category": raw_cat,
                        "excluded_for_safety": is_excluded,
                        "mapped_safe_category": mapped_cat,
                        "video_level_label": label,
                    }
                )
        return entries, malformed

    def _parse_temporal_annotations(self, ann_path: Path) -> Tuple[Dict[str, List[Tuple[float, float]]], List[str]]:
        annotations: Dict[str, List[Tuple[float, float]]] = {}
        malformed: List[str] = []
        with open(ann_path, "r", encoding="utf-8", errors="replace") as f:
            for line_no, raw_line in enumerate(f, start=1):
                line = raw_line.strip()
                if not line:
                    continue
                parts = line.split()
                if len(parts) < 6:
                    malformed.append(f"{ann_path.name}:{line_no} -> expected >=6 columns, got '{line}'")
                    continue
                video_name = parts[0]
                try:
                    s1, e1, s2, e2 = int(parts[2]), int(parts[3]), int(parts[4]), int(parts[5])
                except ValueError:
                    malformed.append(f"{ann_path.name}:{line_no} -> non-integer frame bounds in '{line}'")
                    continue
                intervals: List[Tuple[float, float]] = []
                if s1 >= 0 and e1 > s1:
                    intervals.append((float(s1), float(e1)))
                if s2 >= 0 and e2 > s2:
                    intervals.append((float(s2), float(e2)))
                annotations[video_name] = intervals
        return annotations, malformed

    def validate_and_generate_manifest(self) -> Dict[str, Any]:
        root_exists = self.root_dir.exists() and self.root_dir.is_dir()
        split_files = self._find_split_files() if root_exists else {}

        all_entries: List[Dict[str, Any]] = []
        malformed_entries: List[str] = []
        annotations_map: Dict[str, List[Tuple[float, float]]] = {}

        if root_exists and split_files.get("train_corrected"):
            train_entries, train_bad = self._parse_split_file(split_files["train_corrected"], "train")
            all_entries.extend(train_entries)
            malformed_entries.extend(train_bad)

        if root_exists and split_files.get("test"):
            test_entries, test_bad = self._parse_split_file(split_files["test"], "test")
            all_entries.extend(test_entries)
            malformed_entries.extend(test_bad)

        if root_exists and split_files.get("temporal_annotations"):
            annotations_map, ann_bad = self._parse_temporal_annotations(split_files["temporal_annotations"])
            malformed_entries.extend(ann_bad)

        # Attach temporal frame intervals to matching test entries
        for entry in all_entries:
            fname = os.path.basename(entry["relative_path"])
            if fname in annotations_map:
                entry["temporal_frame_intervals"] = annotations_map[fname]

        found = [e for e in all_entries if e["exists"]]
        missing = [e for e in all_entries if not e["exists"]]
        train_count = sum(1 for e in all_entries if e["split"] == "train" and e["exists"])
        test_count = sum(1 for e in all_entries if e["split"] == "test" and e["exists"])
        excluded_count = sum(1 for e in all_entries if e["excluded_for_safety"])

        if not root_exists:
            status = "NOT_CONFIGURED_OR_MISSING_ROOT"
            proc_status = "Awaiting locally extracted UCF-Crime directory"
        elif not split_files.get("train_corrected") and not split_files.get("test"):
            status = "MISSING_SPLIT_FILES"
            proc_status = "Root directory found, but official train/test split files are missing"
        elif len(missing) > 0 or len(malformed_entries) > 0:
            status = "PARTIAL_OR_WARNINGS"
            proc_status = f"Validated with {len(missing)} missing file(s) and {len(malformed_entries)} malformed entry(s)"
        else:
            status = "VALIDATED"
            proc_status = "Ready for PyTorch research baseline training & evaluation"

        manifest = {
            "dataset_name": self.DATASET_NAME,
            "root_dir": str(self.root_dir),
            "root_exists": root_exists,
            "validation_status": status,
            "processing_status": proc_status,
            "videos_found": len(found),
            "videos_missing": len(missing),
            "training_video_count": train_count,
            "testing_video_count": test_count,
            "malformed_entries_count": len(malformed_entries),
            "excluded_categories_count": excluded_count,
            "excluded_categories": sorted(EXCLUDED_VIOLENT_OR_WEAPON_CATEGORIES),
            "missing_examples": [m["relative_path"] for m in missing[:15]],
            "malformed_examples": malformed_entries[:15],
            "split_files_detected": {k: str(v) if v else None for k, v in split_files.items()},
            "last_validated_at": datetime.now(timezone.utc).isoformat(),
            "entries": all_entries,
        }

        self.manifest_path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)

        return manifest

    def load_cached_status(self) -> Dict[str, Any]:
        if self.manifest_path.exists():
            try:
                with open(self.manifest_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                data.pop("entries", None)
                data["manifest_path"] = str(self.manifest_path)
                return data
            except Exception:
                pass
        status = self.validate_and_generate_manifest()
        status.pop("entries", None)
        status["manifest_path"] = str(self.manifest_path)
        return status
