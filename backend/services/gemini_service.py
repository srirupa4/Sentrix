import logging
from typing import Protocol
from backend.app.core.config import settings
from backend.app.schemas.gemini import FlaggedEvent, GeminiAnalysisResult

logger = logging.getLogger(__name__)


class GeminiClientProtocol(Protocol):
    def analyze_video(self, video_path: str, duration_seconds: float) -> GeminiAnalysisResult:
        ...


class MockGeminiService:
    """Deterministic fallback service for offline tests."""

    def __init__(self, model_name: str = "mock-safegrid"):
        self.model_name = model_name

    def analyze_video(self, video_path: str, duration_seconds: float) -> GeminiAnalysisResult:
        dur = max(duration_seconds, 15.0)
        events = [
            FlaggedEvent(
                start_seconds=round(dur * 0.20, 1),
                end_seconds=round(dur * 0.38, 1),
                category="BLOCKED_WALKWAY",
                observable_description="Pedestrian corridor shows stationary obstruction near exit landing.",
                people_involved_count=2,
                visible_distress_cues=["pedestrian_detour"],
                confidence=0.81,
                uncertainty_notes="Elevated camera angle; human review required.",
                recommended_review_priority="medium",
            ),
            FlaggedEvent(
                start_seconds=round(dur * 0.45, 1),
                end_seconds=round(dur * 0.65, 1),
                category="UNUSUAL_CROWD_CONGESTION",
                observable_description="Elevated pedestrian density observed at concourse bottleneck.",
                people_involved_count=6,
                visible_distress_cues=["stalled_crowd_flow"],
                confidence=0.86,
                uncertainty_notes="Model confidence is not proof; verify in Review Centre.",
                recommended_review_priority="high",
            ),
        ]
        return GeminiAnalysisResult(
            events=events,
            overall_summary="Observable walkway obstruction and crowd density elevation flagged for human review.",
            limitations="Single-camera perspective; no facial recognition or identity tracking performed.",
        )


def get_gemini_service() -> GeminiClientProtocol:
    return MockGeminiService()
