from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class AccessibilityFlag(BaseModel):
    label: str = Field(
        description="Short feature name, e.g., 'Ramp', 'Step-Free Path', 'Door Width', 'Lift', 'Tactile Paving', 'Accessible Washroom'"
    )
    status: Literal["good", "warning", "barrier"] = Field(
        description="Assessment status for physical accessibility"
    )
    detail: str = Field(
        description="Concise 1-sentence observation from the photo"
    )


class SafetyFlag(BaseModel):
    label: str = Field(
        description="Short safety factor, e.g., 'Lighting', 'Sightlines', 'Isolation', 'CCTV', 'Help Points', 'Women\\'s Washroom', 'People Around'"
    )
    status: Literal["good", "warning", "risk"] = Field(
        description="Assessment status for personal safety"
    )
    detail: str = Field(
        description="Concise 1-sentence observation from the photo"
    )


class GeminiAnalysisResult(BaseModel):
    access_score: int = Field(
        description="Overall physical accessibility score from 0 (inaccessible) to 100 (fully accessible)"
    )
    safety_score: int = Field(
        description="Overall personal safety and visibility score from 0 (unsafe) to 100 (very safe)"
    )
    accessibility_flags: list[AccessibilityFlag] = Field(
        description="3 to 6 structured observations covering ramps, step-free paths, door width, lifts, tactile paving, and accessible washrooms as visible or relevant"
    )
    safety_flags: list[SafetyFlag] = Field(
        description="3 to 6 structured observations covering lighting, sightlines, isolation, CCTV, help points, women's washrooms, and people around as visible or relevant"
    )
    summary: str = Field(
        description="A single plain-English sentence summarizing accessibility and safety at this spot"
    )

    @field_validator("access_score", "safety_score", mode="before")
    @classmethod
    def clamp_score(cls, value: int) -> int:
        try:
            score = int(round(float(value)))
        except (TypeError, ValueError):
            return 50
        return max(0, min(100, score))


class PlaceOut(BaseModel):
    id: str
    name: str
    lat: float
    lng: float
    time_of_day: Literal["Day", "Night"]
    access_score: int
    safety_score: int
    accessibility_flags: list[AccessibilityFlag]
    safety_flags: list[SafetyFlag]
    summary: str
    confirm_count: int
    dispute_count: int
    created_at: str
    image_preview: Optional[str] = None


class VerifyRequest(BaseModel):
    action: Literal["confirm", "dispute"]
