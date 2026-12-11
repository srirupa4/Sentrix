import pytest
from pydantic import ValidationError
from backend.schemas.gemini import GeminiAnalysisResult


def test_valid_gemini_schema():
    data = {
        "events": [
            {
                "start_seconds": 10.5,
                "end_seconds": 15.0,
                "category": "UNUSUAL_CROWD_CONGESTION",
                "observable_description": "Dense pedestrian bottleneck observed near north concourse stairwell.",
                "people_involved_count": 8,
                "visible_distress_cues": ["stalled movement", "high crowd density"],
                "confidence": 0.89,
                "uncertainty_notes": "Optical glare on camera dome at top-left.",
                "recommended_review_priority": "high",
            }
        ],
        "overall_summary": "Observable crowd congestion near concourse egress.",
        "limitations": "Wide-angle lens distortion at outer perimeter.",
    }
    result = GeminiAnalysisResult.model_validate(data)
    assert len(result.events) == 1
    assert result.events[0].category == "UNUSUAL_CROWD_CONGESTION"
    assert result.events[0].confidence == 0.89


def test_invalid_category_rejected():
    for prohibited in ["CRIMINAL_SUSPICIOUS_INTENT", "WEAPON_DETECTED", "VIOLENT_ATTACK"]:
        data = {
            "events": [
                {
                    "start_seconds": 5.0,
                    "end_seconds": 8.0,
                    "category": prohibited,
                    "observable_description": "Prohibited inference",
                    "confidence": 0.9,
                    "uncertainty_notes": "None",
                    "recommended_review_priority": "high",
                }
            ],
            "overall_summary": "Summary",
            "limitations": "None",
        }
        with pytest.raises(ValidationError):
            GeminiAnalysisResult.model_validate(data)


def test_malformed_confidence_range_rejected():
    data = {
        "events": [
            {
                "start_seconds": 2.0,
                "end_seconds": 4.0,
                "category": "BLOCKED_WALKWAY",
                "observable_description": "Obstruction observed",
                "confidence": 1.5,
                "uncertainty_notes": "None",
                "recommended_review_priority": "medium",
            }
        ],
        "overall_summary": "Summary",
        "limitations": "None",
    }
    with pytest.raises(ValidationError):
        GeminiAnalysisResult.model_validate(data)
