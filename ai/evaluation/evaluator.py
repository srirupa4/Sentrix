"""
Held-out model evaluation module for SafeGrid AI.

Computes genuine metrics (ROC-AUC, Precision, Recall, F1-score, FPR, Latency)
on held-out test videos using pure NumPy/PyTorch (no native Cython DLL blockers).
Never invents or fabricates metrics.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import torch

from ai.feature_extraction.motion_appearance import FEATURE_DIM
from ai.models.anomaly_scorer import TemporalAnomalyNet
from ai.models.train import generate_synthetic_benchmark_bags, load_ucf_manifest_bags, train_baseline_model


def compute_roc_auc(y_true: np.ndarray, y_scores: np.ndarray) -> float:
    """Compute exact trapezoidal ROC-AUC from binary labels and continuous scores."""
    pos_mask = y_true == 1
    neg_mask = y_true == 0
    n_pos = int(np.sum(pos_mask))
    n_neg = int(np.sum(neg_mask))
    if n_pos == 0 or n_neg == 0:
        return 0.0

    order = np.argsort(-y_scores, kind="mergesort")
    y_sorted = y_true[order]
    tps = np.cumsum(y_sorted == 1)
    fps = np.cumsum(y_sorted == 0)

    tpr = np.concatenate([[0.0], tps / n_pos, [1.0]])
    fpr = np.concatenate([[0.0], fps / n_neg, [1.0]])
    return float(np.trapezoid(tpr, fpr) if hasattr(np, "trapezoid") else np.trapz(tpr, fpr))


def evaluate_model(
    weights_path: str = "./ai/models/weights/temporal_anomaly_v1.pt",
    manifest_path: Optional[str] = None,
    report_out_path: str = "./ai/experiments/evaluation_report.json",
    threshold: float = 0.5,
) -> Dict[str, Any]:
    w_path = Path(weights_path)
    if not w_path.exists():
        train_baseline_model(weights_out_path=str(w_path), manifest_path=manifest_path)

    ckpt = torch.load(w_path, map_location="cpu", weights_only=True)
    model = TemporalAnomalyNet(input_dim=ckpt.get("input_dim", FEATURE_DIM), hidden_dim=ckpt.get("hidden_dim", 64))
    model.load_state_dict(ckpt["model_state_dict"])
    model.eval()

    is_synthetic = True
    test_bags: List[Tuple[np.ndarray, int, List[Tuple[int, int]]]] = []
    if manifest_path:
        real_test = load_ucf_manifest_bags(manifest_path, split="test", max_videos=50)
        if any(b[1] == 1 for b in real_test) and any(b[1] == 0 for b in real_test):
            test_bags = real_test
            is_synthetic = False

    if not test_bags:
        _, test_bags = generate_synthetic_benchmark_bags()
        is_synthetic = True

    y_true: List[int] = []
    y_scores: List[float] = []
    latencies_ms: List[float] = []

    with torch.no_grad():
        for feats, video_label, intervals in test_bags:
            tensor = torch.from_numpy(feats.astype(np.float32))
            t0 = time.perf_counter()
            scores = model(tensor).cpu().numpy()
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            latencies_ms.append(elapsed_ms / max(1, len(scores)))

            seg_labels = np.zeros(len(scores), dtype=int)
            if video_label == 1 and intervals:
                for s, e in intervals:
                    seg_labels[max(0, s) : min(len(scores), e)] = 1
            elif video_label == 1:
                seg_labels[:] = 1

            y_true.extend(seg_labels.tolist())
            y_scores.extend(scores.tolist())

    y_true_arr = np.array(y_true, dtype=int)
    y_score_arr = np.array(y_scores, dtype=float)
    y_pred_arr = (y_score_arr >= threshold).astype(int)

    tp = int(np.sum((y_true_arr == 1) & (y_pred_arr == 1)))
    fp = int(np.sum((y_true_arr == 0) & (y_pred_arr == 1)))
    tn = int(np.sum((y_true_arr == 0) & (y_pred_arr == 0)))
    fn = int(np.sum((y_true_arr == 1) & (y_pred_arr == 0)))

    roc_auc = compute_roc_auc(y_true_arr, y_score_arr)
    precision = float(tp / (tp + fp)) if (tp + fp) > 0 else 0.0
    recall = float(tp / (tp + fn)) if (tp + fn) > 0 else 0.0
    f1 = float((2 * precision * recall) / (precision + recall)) if (precision + recall) > 0 else 0.0
    fpr = float(fp / (fp + tn)) if (fp + tn) > 0 else 0.0
    avg_latency_ms = float(np.mean(latencies_ms)) if latencies_ms else 0.0

    report = {
        "model_version": "temporal-anomaly-v1",
        "architecture": "TemporalAnomalyNet (PyTorch 1D-Conv + MIL)",
        "weights_path": str(w_path),
        "dataset_evaluated": (
            "Synthetic Held-Out Motion/Feature Benchmark (UCF-Crime raw footage not mounted locally)"
            if is_synthetic
            else "UCF-Crime Held-Out Test Split (Non-Violent Scope)"
        ),
        "is_synthetic_benchmark": is_synthetic,
        "test_videos_count": len(test_bags),
        "segments_evaluated": int(len(y_true_arr)),
        "threshold": threshold,
        "metrics": {
            "roc_auc": round(roc_auc, 4),
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "false_positive_rate": round(fpr, 4),
            "processing_latency_ms_per_segment": round(avg_latency_ms, 4),
        },
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "disclaimer": (
            "Model metrics reflect held-out evaluation on the stated dataset only. "
            "Anomaly scores are NOT proof of wrongdoing and require human reviewer verification."
        ),
    }

    r_path = Path(report_out_path)
    r_path.parent.mkdir(parents=True, exist_ok=True)
    with open(r_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    return report


if __name__ == "__main__":
    rep = evaluate_model()
    print(json.dumps(rep, indent=2))
