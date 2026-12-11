"""
Spatial-temporal feature extraction module for SafeGrid AI.

Extracts privacy-preserving, non-identifying motion & structural descriptors
from sampled video segments (no facial landmarks, no identity features).
"""

from __future__ import annotations

from typing import Dict, List, Tuple
import cv2
import numpy as np

from ai.preprocessing.video_decoder import SampledSegment

FEATURE_DIM = 32


class MotionAppearanceExtractor:
    """Computes a 32-dim deterministic visual motion & spatial density descriptor per segment."""

    def extract_segment_feature(self, frames: List[np.ndarray]) -> Tuple[np.ndarray, Dict[str, float]]:
        if not frames:
            return np.zeros(FEATURE_DIM, dtype=np.float32), {"motion_energy": 0.0, "edge_density": 0.0, "crowd_proxy": 0.0}

        grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0 for f in frames]

        # 1. Temporal motion energy (frame differences)
        diffs = [np.abs(grays[i] - grays[i - 1]) for i in range(1, len(grays))]
        if diffs:
            diff_stack = np.stack(diffs, axis=0)
            mean_motion = float(np.mean(diff_stack))
            max_motion = float(np.max(diff_stack))
            std_motion = float(np.std(diff_stack))
            active_ratio = float(np.mean(diff_stack > 0.08))
            # 4x4 spatial grid motion energy (16 dims)
            h, w = diff_stack.shape[1], diff_stack.shape[2]
            grid_motion = []
            gh, gw = max(1, h // 4), max(1, w // 4)
            for r in range(4):
                for c in range(4):
                    patch = diff_stack[:, r * gh : (r + 1) * gh, c * gw : (c + 1) * gw]
                    grid_motion.append(float(np.mean(patch)))
        else:
            mean_motion = max_motion = std_motion = active_ratio = 0.0
            grid_motion = [0.0] * 16

        # 2. Spatial edge density & luminance distribution (structural congestion / obstruction cues)
        mid_gray_u8 = (grays[len(grays) // 2] * 255.0).astype(np.uint8)
        edges = cv2.Canny(mid_gray_u8, 60, 150)
        edge_density = float(np.mean(edges > 0))

        # Background/foreground variance & crowd density proxy via Laplacian variance + active foreground
        lap_var = float(cv2.Laplacian(mid_gray_u8, cv2.CV_32F).var() / 5000.0)
        mean_luma = float(np.mean(grays[0]))
        std_luma = float(np.std(grays[0]))

        # 8-bin luminance histogram (8 dims)
        hist, _ = np.histogram(mid_gray_u8, bins=8, range=(0, 256), density=False)
        hist_norm = (hist.astype(np.float32) / max(1, mid_gray_u8.size)).tolist()

        # Motion concentration (center vs perimeter ratio for walkway/road conflict cues)
        h, w = grays[0].shape
        ch0, ch1 = h // 4, (3 * h) // 4
        cw0, cw1 = w // 4, (3 * w) // 4
        center_motion = float(np.mean(diff_stack[:, ch0:ch1, cw0:cw1])) if diffs else 0.0
        motion_spike = float(max(0.0, max_motion - mean_motion))

        vec = np.array(
            [
                mean_motion,
                max_motion,
                std_motion,
                active_ratio,
                edge_density,
                min(lap_var, 1.0),
                mean_luma,
                std_luma,
                *grid_motion,  # 16 dims -> total 24
                *hist_norm,    # 8 dims -> total 32
            ],
            dtype=np.float32,
        )
        # Ensure exact FEATURE_DIM
        vec = vec[:FEATURE_DIM]
        stats = {
            "motion_energy": round(mean_motion, 4),
            "motion_spike": round(motion_spike, 4),
            "active_ratio": round(active_ratio, 4),
            "edge_density": round(edge_density, 4),
            "center_motion": round(center_motion, 4),
            "crowd_proxy": round(min(1.0, edge_density * 2.5 + active_ratio), 4),
        }
        return vec, stats

    def extract_video_features(self, segments: List[SampledSegment]) -> Tuple[np.ndarray, List[Dict[str, float]]]:
        if not segments:
            return np.zeros((0, FEATURE_DIM), dtype=np.float32), []
        feats = []
        stats_list = []
        for seg in segments:
            vec, st = self.extract_segment_feature(seg.frames)
            feats.append(vec)
            stats_list.append(st)
        return np.stack(feats, axis=0), stats_list
