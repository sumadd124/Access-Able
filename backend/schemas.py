from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class TimeOfDayReport(BaseModel):
    available: list[str]
    missing: list[str]
    summary: str


class GeminiAnalysisResult(BaseModel):
    available: list[str] = Field(
        description=(
            "3 to 6 concise, factual bullet points of accessibility and safety features "
            "clearly visible in the photo (e.g., 'Step-free curb ramp at main entrance', "
            "'Bright overhead streetlamps', 'Active pedestrian footfall')."
        )
    )
    missing: list[str] = Field(
        description=(
            "2 to 6 concise, factual bullet points of missing features, barriers, or "
            "safety risks observed or absent (e.g., 'No tactile paving', "
            "'No CCTV or help point visible', 'Poor lighting on side lane')."
        )
    )
    summary: str = Field(
        description="One plain-English sentence summarizing accessibility and safety for this time of day."
    )

    @field_validator("available", "missing", mode="before")
    @classmethod
    def clean_bullets(cls, items: list[str]) -> list[str]:
        if not isinstance(items, list):
            return []
        cleaned = [
            str(item).strip().lstrip("-•* ") for item in items if str(item).strip()
        ]
        return cleaned[:8]


class PlaceOut(BaseModel):
    id: str
    name: str
    lat: float
    lng: float
    time_of_day: Literal["Day", "Night"]
    available: list[str]
    missing: list[str]
    summary: str
    day_report: Optional[TimeOfDayReport] = None
    night_report: Optional[TimeOfDayReport] = None
    confirm_count: int
    dispute_count: int
    created_at: str
    image_preview: Optional[str] = None
    images: list[str] = Field(default_factory=list)


class AnalyzePlaceRequest(BaseModel):
    place_name: str = Field(min_length=1, max_length=200)
    time_of_day: Literal["Day", "Night"] = "Day"
    lat: Optional[float] = None
    lng: Optional[float] = None


class ReverseGeocodeResponse(BaseModel):
    name: str
    formatted_address: str = ""
    lat: float
    lng: float


class AnalyzeTimeOfDayRequest(BaseModel):
    time_of_day: Literal["Day", "Night"]


class VerifyRequest(BaseModel):
    action: Literal["confirm", "dispute"]
