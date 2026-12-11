"""
Modular 8-stage AI Inference Pipeline for SafeGrid AI:
  1. Video Decoder
  2. Frame Sampler
  3. Preprocessing Service
  4. Feature Extraction Module
  5. PyTorch Anomaly-Scoring Model
  6. Temporal Candidate Grouping
  7. Candidate-Output Validator
  8. Incident Storage-Ready Structured Output
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional
import numpy as np
import torch

from ai.feature_extraction.motion_appearance import FEATURE_DIM, MotionAppearanceExtractor
from ai.models.anomaly_scorer import TemporalAnomalyNet
from ai.models.train import train_baseline_model
from ai.preprocessing.video_decoder import SampledSegment, VideoDecoder
from backend.app.schemas.gemini import FlaggedEvent, GeminiAnalysisResult

PERMITTED_CATEGORIES = {
    "GENERAL_VIDEO_ANOMALY",
    "UNUSUAL_CROWD_CONGESTION",
    "POSSIBLE_FALL_OR_DISTRESS",
    "BLOCKED_WALKWAY",
    "ROAD_SAFETY_CONFLICT",
    "ENVIRONMENTAL_ANOMALY",
    "NO_EVENT_DETECTED",
}


class TemporalCandidateGrouper:
    def __init__(self, score_threshold: float = 0.52, merge_gap_seconds: float = 3.0):
        self.score_threshold = score_threshold
        self.merge_gap_seconds = merge_gap_seconds

    @staticmethod
    def _classify_non_violent_category(stats_slice: List[Dict[str, float]]) -> str:
        avg_motion = float(np.mean([s.get("motion_energy", 0.0) for s in stats_slice]))
        avg_crowd = float(np.mean([s.get("crowd_proxy", 0.0) for s in stats_slice]))
        max_spike = float(np.max([s.get("motion_spike", 0.0) for s in stats_slice]))
        avg_edge = float(np.mean([s.get("edge_density", 0.0) for s in stats_slice]))

        if avg_crowd >= 0.45 and avg_motion < 0.08:
            return "UNUSUAL_CROWD_CONGESTION"
        if max_spike >= 0.16 and avg_motion >= 0.06:
            return "POSSIBLE_FALL_OR_DISTRESS"
        if avg_edge >= 0.18 and avg_motion < 0.04:
            return "BLOCKED_WALKWAY"
        if avg_motion >= 0.12:
            return "ROAD_SAFETY_CONFLICT"
        return "GENERAL_VIDEO_ANOMALY"

    def group(
        self,
        segments: List[SampledSegment],
        scores: List[float],
        stats: List[Dict[str, float]],
    ) -> List[Dict[str, Any]]:
        if not segments or not scores:
            return []

        active_indices = [i for i, sc in enumerate(scores) if sc >= self.score_threshold]
        # If no segment clears threshold, emit top segment as low-confidence candidate ONLY if meaningfully elevated above baseline
        if not active_indices:
            peak_idx = int(np.argmax(scores))
            if scores[peak_idx] >= 0.35:
                active_indices = [peak_idx]
            else:
                return []

        groups: List[List[int]] = []
        for idx in active_indices:
            if not groups:
                groups.append([idx])
                continue
            prev_idx = groups[-1][-1]
            if segments[idx].start_seconds <= segments[prev_idx].end_seconds + self.merge_gap_seconds:
                groups[-1].append(idx)
            else:
                groups.append([idx])

        candidates: List[Dict[str, Any]] = []
        for grp in groups:
            s_seg = segments[grp[0]]
            e_seg = segments[grp[-1]]
            grp_scores = [scores[i] for i in grp]
            grp_stats = [stats[i] for i in grp]
            peak_score = float(max(grp_scores))
            category = self._classify_non_violent_category(grp_stats)
            priority = "high" if peak_score >= 0.8 else ("medium" if peak_score >= 0.6 else "low")
            candidates.append(
                {
                    "start_time_seconds": round(s_seg.start_seconds, 2),
                    "end_time_seconds": round(e_seg.end_seconds, 2),
                    "event_category": category,
                    "confidence": round(min(0.99, max(0.05, peak_score)), 4),
                    "recommended_review_priority": priority,
                    "stats": {
                        "mean_motion": round(float(np.mean([x["motion_energy"] for x in grp_stats])), 4),
                        "crowd_proxy": round(float(np.mean([x["crowd_proxy"] for x in grp_stats])), 4),
                    },
                }
            )
        return candidates


class CandidateOutputValidator:
    @staticmethod
    def validate(candidates: List[Dict[str, Any]], overall_summary: str, limitations: str) -> GeminiAnalysisResult:
        flagged: List[FlaggedEvent] = []
        for c in candidates:
            cat = c.get("event_category", "GENERAL_VIDEO_ANOMALY")
            if cat not in PERMITTED_CATEGORIES:
                cat = "GENERAL_VIDEO_ANOMALY"
            start_s = max(0.0, float(c.get("start_time_seconds", 0.0)))
            end_s = max(start_s + 0.5, float(c.get("end_time_seconds", start_s + 1.0)))
            conf = min(1.0, max(0.0, float(c.get("confidence", 0.5))))
            prio = c.get("recommended_review_priority", "medium")
            if prio not in {"low", "medium", "high"}:
                prio = "medium"

            flagged.append(
                FlaggedEvent(
                    start_seconds=start_s,
                    end_seconds=end_s,
                    category=cat,  # type: ignore[arg-type]
                    observable_description=c.get(
                        "description",
                        f"Observable {cat.lower().replace('_', ' ')} candidate flagged by temporal PyTorch anomaly scorer for human review.",
                    ),
                    people_involved_count=int(c.get("people_involved_count", 1)),
                    visible_distress_cues=list(c.get("cues", ["temporal motion/density shift"])),
                    confidence=conf,
                    uncertainty_notes=c.get(
                        "uncertainty_notes",
                        "Model anomaly score reflects visual motion/density deviation only and is not proof of an incident.",
                    ),
                    recommended_review_priority=prio,  # type: ignore[arg-type]
                )
            )
        return GeminiAnalysisResult(
            events=flagged,
            overall_summary=overall_summary,
            limitations=limitations,
        )


class SafeGridInferencePipeline:
    MODEL_VERSION = "temporal-anomaly-v1"

    def __init__(self, weights_path: str = "./ai/models/weights/temporal_anomaly_v1.pt"):
        self.weights_path = Path(weights_path)
        self.decoder = VideoDecoder()
        self.extractor = MotionAppearanceExtractor()
        self.grouper = TemporalCandidateGrouper()
        self.model: Optional[TemporalAnomalyNet] = None

    def _ensure_model(self) -> TemporalAnomalyNet:
        if self.model is not None:
            return self.model
        if not self.weights_path.exists():
            train_baseline_model(weights_out_path=str(self.weights_path))
        ckpt = torch.load(self.weights_path, map_location="cpu", weights_only=True)
        model = TemporalAnomalyNet(input_dim=ckpt.get("input_dim", FEATURE_DIM), hidden_dim=ckpt.get("hidden_dim", 64))
        model.load_state_dict(ckpt["model_state_dict"])
        model.eval()
        self.model = model
        return model

    def run(self, video_path: str) -> Dict[str, Any]:
        segments, meta = self.decoder.decode_and_sample(video_path)
        if not segments:
            validated = CandidateOutputValidator.validate(
                [],
                overall_summary="No decodable video frames found in footage.",
                limitations="Video stream yielded 0 sampled segments.",
            )
            return {
                "model_version": self.MODEL_VERSION,
                "meta": meta,
                "segment_scores": [],
                "result": validated,
            }

        features, stats = self.extractor.extract_video_features(segments)
        model = self._ensure_model()

        with torch.no_grad():
            tensor = torch.from_numpy(features.astype(np.float32))
            raw_scores = model(tensor).cpu().numpy().tolist()

        # Combine learned neural score with normalized segment motion z-score for robust candidate localization
        motions = np.array([s["motion_energy"] for s in stats], dtype=np.float32)
        if len(motions) > 1 and float(np.std(motions)) > 1e-5:
            z = np.clip((motions - np.mean(motions)) / (np.std(motions) + 1e-5), 0.0, 3.0) / 3.0
        else:
            z = np.zeros_like(motions)
        combined_scores = [round(float(0.65 * ns + 0.35 * zv), 4) for ns, zv in zip(raw_scores, z)]

        candidates = self.grouper.group(segments, combined_scores, stats)
        for c in candidates:
            st = c["stats"]
            c["description"] = (
                f"Observable {c['event_category'].lower().replace('_', ' ')} detected between "
                f"{c['start_time_seconds']:.1f}s and {c['end_time_seconds']:.1f}s "
                f"(motion energy={st['mean_motion']:.3f}, crowd density proxy={st['crowd_proxy']:.2f}). Flagged for human review."
            )
            c["cues"] = [
                f"motion_energy:{st['mean_motion']:.3f}",
                f"crowd_proxy:{st['crowd_proxy']:.2f}",
            ]

        summary = (
            f"PyTorch {self.MODEL_VERSION} analysed {len(segments)} temporal segments "
            f"across {meta['duration_seconds']:.1f}s and flagged {len(candidates)} candidate interval(s) for human review."
        )
        limitations = (
            "Temporal anomaly scores measure visual motion/density deviations without facial recognition or intent inference. "
            "Model confidence is not proof; human reviewer verification is mandatory."
        )

        validated = CandidateOutputValidator.validate(candidates, summary, limitations)
        return {
            "model_version": self.MODEL_VERSION,
            "meta": meta,
            "segment_scores": combined_scores,
            "result": validated,
        }
