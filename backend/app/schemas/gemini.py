from typing import List, Literal
from pydantic import BaseModel, Field

EventCategoryLiteral = Literal[
    "GENERAL_VIDEO_ANOMALY",
    "UNUSUAL_CROWD_CONGESTION",
    "POSSIBLE_FALL_OR_DISTRESS",
    "BLOCKED_WALKWAY",
    "ROAD_SAFETY_CONFLICT",
    "ENVIRONMENTAL_ANOMALY",
    "NO_EVENT_DETECTED",
]

ReviewPriorityLiteral = Literal["low", "medium", "high"]


class FlaggedEvent(BaseModel):
    start_seconds: float = Field(..., ge=0, description="Start timestamp of the event in seconds")
    end_seconds: float = Field(..., ge=0, description="End timestamp of the event in seconds")
    category: EventCategoryLiteral = Field(..., description="Permitted non-violent public-safety category")
    observable_description: str = Field(..., description="Objective description of observable scene/movement only")
    people_involved_count: int = Field(default=1, ge=0, description="Approximate count of visible persons in region")
    visible_distress_cues: List[str] = Field(default_factory=list, description="Observable scene cues")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Anomaly score/confidence from 0.0 to 1.0 (not proof)")
    uncertainty_notes: str = Field(..., description="Explicit notes on occlusion, lighting, or uncertainty")
    recommended_review_priority: ReviewPriorityLiteral = Field(..., description="Recommended human review urgency")


class GeminiAnalysisResult(BaseModel):
    events: List[FlaggedEvent] = Field(default_factory=list, description="List of candidate anomalous intervals")
    overall_summary: str = Field(..., description="High level summary of observable scene activity")
    limitations: str = Field(..., description="Explicit visual and environmental limitations")
