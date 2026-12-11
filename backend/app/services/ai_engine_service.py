import logging
from typing import Optional
from backend.app.core.config import settings
from backend.app.schemas.gemini import FlaggedEvent, GeminiAnalysisResult

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """You are SafeGrid AI, an objective visual public-safety assistant.
Describe only observable non-violent public-safety conditions matching:
- GENERAL_VIDEO_ANOMALY
- UNUSUAL_CROWD_CONGESTION
- POSSIBLE_FALL_OR_DISTRESS
- BLOCKED_WALKWAY
- ROAD_SAFETY_CONFLICT
- ENVIRONMENTAL_ANOMALY
- NO_EVENT_DETECTED

STRICT PROHIBITIONS:
- NO facial recognition, identity profiling, or demographic/appearance assumptions.
- NO weapon detection, violent-attack classification, or criminal-intent prediction.
- Never confirm incidents or override the human reviewer. Descriptions are purely assistive context.
"""


class AIEngineService:
    """
    Runs the modular PyTorch anomaly detection pipeline (TemporalAnomalyNet) on CCTV video,
    and optionally enriches flagged segment descriptions using Google Gemini API when configured.
    """

    def __init__(self):
        self.model_version = "temporal-anomaly-v1"

    def _enrich_with_gemini_optional(
        self, video_path: str, result: GeminiAnalysisResult
    ) -> GeminiAnalysisResult:
        if not settings.GEMINI_API_KEY or len(settings.GEMINI_API_KEY.strip()) <= 10:
            return result
        if not result.events:
            return result

        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            uploaded = client.files.upload(file=video_path)
            segment_summary = ", ".join(
                f"[{e.start_seconds:.1f}s-{e.end_seconds:.1f}s: {e.category}]" for e in result.events[:5]
            )
            prompt = (
                f"For these PyTorch-flagged intervals ({segment_summary}), provide concise, "
                "objective, non-identifying scene descriptions without confirming wrongdoing."
            )
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=[uploaded, prompt],
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    response_schema=GeminiAnalysisResult,
                ),
            )
            if response.text:
                parsed = GeminiAnalysisResult.model_validate_json(response.text)
                if parsed.events:
                    # Preserve PyTorch timestamps & scores while using Gemini concise descriptions where aligned
                    for idx, ev in enumerate(result.events):
                        if idx < len(parsed.events):
                            ev.observable_description = parsed.events[idx].observable_description
        except Exception as exc:
            logger.warning("Optional Gemini description enrichment skipped: %s", exc)
        return result

    def analyze_video(self, video_path: str, duration_seconds: float = 20.0) -> tuple[GeminiAnalysisResult, str]:
        try:
            from ai.inference.pipeline import SafeGridInferencePipeline

            pipeline = SafeGridInferencePipeline()
            output = pipeline.run(video_path)
            result: GeminiAnalysisResult = output["result"]
            model_version: str = output.get("model_version", self.model_version)
            result = self._enrich_with_gemini_optional(video_path, result)
            return result, model_version
        except Exception as exc:
            logger.warning("PyTorch video decode fallback triggered for %s: %s", video_path, exc)
            # Graceful fallback for unreadable synthetic test bytes
            dur = max(duration_seconds or 15.0, 10.0)
            fallback = GeminiAnalysisResult(
                events=[
                    FlaggedEvent(
                        start_seconds=round(dur * 0.25, 1),
                        end_seconds=round(dur * 0.50, 1),
                        category="GENERAL_VIDEO_ANOMALY",
                        observable_description=(
                            "Video stream could not be decoded into multi-frame tensors; "
                            "flagged as low-confidence fallback candidate for manual inspection."
                        ),
                        people_involved_count=0,
                        visible_distress_cues=["fallback_unverified_stream"],
                        confidence=0.42,
                        uncertainty_notes="Frame decoding fell back due to minimal/synthetic container stream.",
                        recommended_review_priority="low",
                    )
                ],
                overall_summary="Minimal/fallback video inspection completed; human review required.",
                limitations="Stream lacked multi-frame decoded imagery for full PyTorch temporal scoring.",
            )
            return fallback, self.model_version


ai_engine_service = AIEngineService()
