"""
Dataset loading and PyTorch MIL baseline training for SafeGrid AI.

Uses video-level training labels appropriately via MIL bags (normal vs anomalous bags)
and NEVER fabricates frame-level training timestamps.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import numpy as np
import torch
from torch.utils.data import Dataset, DataLoader

from ai.feature_extraction.motion_appearance import FEATURE_DIM, MotionAppearanceExtractor
from ai.models.anomaly_scorer import TemporalAnomalyNet, mil_ranking_loss
from ai.preprocessing.video_decoder import VideoDecoder


class VideoBagDataset(Dataset):
    """Loads fixed-length segment feature bags [T, D] with video-level binary label."""

    def __init__(self, samples: List[Tuple[np.ndarray, int]], num_segments: int = 32):
        self.samples = samples
        self.num_segments = num_segments

    def __len__(self) -> int:
        return len(self.samples)

    def _pad_or_pool(self, feats: np.ndarray) -> np.ndarray:
        if len(feats) == 0:
            return np.zeros((self.num_segments, FEATURE_DIM), dtype=np.float32)
        if len(feats) == self.num_segments:
            return feats.astype(np.float32)
        indices = np.linspace(0, len(feats) - 1, self.num_segments).astype(int)
        return feats[indices].astype(np.float32)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor]:
        feats, label = self.samples[idx]
        bag = self._pad_or_pool(feats)
        return torch.from_numpy(bag), torch.tensor(label, dtype=torch.float32)


def generate_synthetic_benchmark_bags(
    num_normal: int = 24,
    num_anomalous: int = 24,
    num_segments: int = 32,
    seed: int = 42,
) -> Tuple[List[Tuple[np.ndarray, int]], List[Tuple[np.ndarray, int, List[Tuple[int, int]]]]]:
    """
    Generates deterministic synthetic feature bags for offline baseline verification
    when raw UCF-Crime videos are not locally mounted. Always flagged as synthetic.
    """
    rng = np.random.default_rng(seed)
    train_samples: List[Tuple[np.ndarray, int]] = []
    test_samples: List[Tuple[np.ndarray, int, List[Tuple[int, int]]]] = []

    def make_bag(is_anom: bool) -> Tuple[np.ndarray, List[Tuple[int, int]]]:
        base = rng.normal(loc=0.08, scale=0.025, size=(num_segments, FEATURE_DIM)).astype(np.float32)
        base = np.clip(base, 0.0, 1.0)
        intervals: List[Tuple[int, int]] = []
        if is_anom:
            start = int(rng.integers(4, num_segments // 2))
            length = int(rng.integers(4, 9))
            end = min(num_segments, start + length)
            # Elevate motion energy, spatial grid variance & edge density in anomalous window
            base[start:end, 0:6] += rng.uniform(0.28, 0.55, size=(end - start, 6)).astype(np.float32)
            base[start:end, 8:24] += rng.uniform(0.18, 0.40, size=(end - start, 16)).astype(np.float32)
            base = np.clip(base, 0.0, 1.0)
            intervals.append((start, end))
        return base, intervals

    for i in range(num_normal + num_anomalous):
        is_anom = i >= num_normal
        bag, _ = make_bag(is_anom)
        train_samples.append((bag, 1 if is_anom else 0))

    for i in range((num_normal + num_anomalous) // 2):
        is_anom = i >= (num_normal // 2)
        bag, intervals = make_bag(is_anom)
        test_samples.append((bag, 1 if is_anom else 0, intervals))

    return train_samples, test_samples


def load_ucf_manifest_bags(manifest_path: str, split: str = "train", max_videos: int = 100) -> List[Tuple[np.ndarray, int, List[Tuple[int, int]]]]:
    path = Path(manifest_path)
    if not path.exists():
        return []
    with open(path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    decoder = VideoDecoder()
    extractor = MotionAppearanceExtractor()
    bags: List[Tuple[np.ndarray, int, List[Tuple[int, int]]]] = []

    for entry in manifest.get("entries", []):
        if entry.get("split") != split or not entry.get("exists") or entry.get("excluded_for_safety"):
            continue
        try:
            segs, meta = decoder.decode_and_sample(entry["resolved_path"], max_segments=48)
            feats, _ = extractor.extract_video_features(segs)
            if len(feats) == 0:
                continue
            fps = meta.get("native_fps", 25.0) or 25.0
            intervals_seg: List[Tuple[int, int]] = []
            for f_start, f_end in entry.get("temporal_frame_intervals", []):
                t_start, t_end = f_start / fps, f_end / fps
                s_idx = next((s.segment_index for s in segs if s.end_seconds >= t_start), 0)
                e_idx = next((s.segment_index for s in reversed(segs) if s.start_seconds <= t_end), len(segs) - 1)
                intervals_seg.append((s_idx, max(s_idx + 1, e_idx + 1)))
            bags.append((feats, int(entry.get("video_level_label", 0)), intervals_seg))
            if len(bags) >= max_videos:
                break
        except Exception:
            continue
    return bags


def train_baseline_model(
    weights_out_path: str = "./ai/models/weights/temporal_anomaly_v1.pt",
    manifest_path: Optional[str] = None,
    epochs: int = 25,
    lr: float = 1e-3,
) -> Dict[str, object]:
    """
    Train TemporalAnomalyNet using MIL ranking loss on UCF-Crime manifest bags if available,
    or synthetic validation bags (explicitly marked as synthetic).
    """
    torch.manual_seed(42)
    is_synthetic = True
    train_bags: List[Tuple[np.ndarray, int]] = []

    if manifest_path:
        real_bags = load_ucf_manifest_bags(manifest_path, split="train", max_videos=80)
        if any(b[1] == 1 for b in real_bags) and any(b[1] == 0 for b in real_bags):
            train_bags = [(f, lbl) for f, lbl, _ in real_bags]
            is_synthetic = False

    if not train_bags:
        train_bags, _ = generate_synthetic_benchmark_bags()
        is_synthetic = True

    anom_ds = VideoBagDataset([b for b in train_bags if b[1] == 1])
    norm_ds = VideoBagDataset([b for b in train_bags if b[1] == 0])
    anom_loader = DataLoader(anom_ds, batch_size=min(8, len(anom_ds)), shuffle=True)
    norm_loader = DataLoader(norm_ds, batch_size=min(8, len(norm_ds)), shuffle=True)

    model = TemporalAnomalyNet(input_dim=FEATURE_DIM, hidden_dim=64, dropout=0.15)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)

    losses: List[float] = []
    model.train()
    for _ in range(epochs):
        epoch_loss = 0.0
        steps = 0
        for (x_anom, _), (x_norm, _) in zip(anom_loader, norm_loader):
            optimizer.zero_grad()
            s_anom = model(x_anom)
            s_norm = model(x_norm)
            loss = mil_ranking_loss(s_anom, s_norm)
            loss.backward()
            optimizer.step()
            epoch_loss += float(loss.item())
            steps += 1
        losses.append(round(epoch_loss / max(1, steps), 5))

    out_path = Path(weights_out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "model_state_dict": model.state_dict(),
            "input_dim": FEATURE_DIM,
            "hidden_dim": 64,
            "is_synthetic_training": is_synthetic,
            "epochs": epochs,
            "final_loss": losses[-1] if losses else 0.0,
        },
        out_path,
    )

    return {
        "weights_path": str(out_path),
        "is_synthetic_training": is_synthetic,
        "epochs": epochs,
        "final_loss": losses[-1] if losses else 0.0,
        "training_samples": len(train_bags),
    }


if __name__ == "__main__":
    summary = train_baseline_model()
    print(json.dumps(summary, indent=2))
