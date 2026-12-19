import base64
import io
import os
from typing import Literal

from google import genai
from google.genai import types
from PIL import Image, ImageOps, UnidentifiedImageError

from backend.schemas import GeminiAnalysisResult


class ApiKeyMissingError(Exception):
    """Raised when GEMINI_API_KEY is not configured."""


class InvalidImageError(Exception):
    """Raised when the uploaded file is not a valid image."""


ANALYSIS_PROMPT_TEMPLATE = """You are an expert urban accessibility auditor and public safety evaluator for AccessAble.
Analyze the uploaded photograph of a public place taken during the **{time_of_day}** ({place_name}).

Evaluate two dimensions strictly based on visual evidence in the photo and the time-of-day context:

1. **Physical Accessibility (`access_score`, 0-100)** and `accessibility_flags`:
   - Inspect for ramps, step-free paths, curb cuts, door widths, lifts/elevators, tactile paving, surface evenness, obstacles, and accessible washroom signage if present.
   - Use status `"good"` for compliant/helpful features, `"warning"` for partial/suboptimal features or unverified items, and `"barrier"` for steps, narrow/blocked paths, or missing ramps.

2. **Personal Safety (`safety_score`, 0-100)** and `safety_flags`:
   - Inspect for lighting quality (especially critical if Time of Day is Night), clear sightlines, isolation vs. natural surveillance, CCTV cameras, emergency help points, women's washroom visibility/access if relevant, and people around.
   - Use status `"good"` for safe conditions, `"warning"` for moderate/mixed factors, and `"risk"` for poor lighting, blind spots, or unsafe isolation.

Provide 3 to 5 concise, grounded flags for each dimension and a crisp 1-sentence plain-English `summary`.
Be realistic and objective; do not inflate scores if barriers or dark areas are visible.
"""


def prepare_image_for_analysis(raw_bytes: bytes) -> tuple[bytes, str, str]:
    """Validate image, strip EXIF metadata, normalize orientation, and return (clean_jpeg_bytes, mime_type, preview_data_url)."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode not in ("RGB", "L"):
                img = img.convert("RGB")
            elif img.mode == "L":
                img = img.convert("RGB")

            # Resize analysis image to reasonable dimensions (max 1280px) while stripping EXIF
            analysis_img = img.copy()
            analysis_img.thumbnail((1280, 1280), Image.Resampling.LANCZOS)
            analysis_buf = io.BytesIO()
            analysis_img.save(analysis_buf, format="JPEG", quality=85, optimize=True)
            clean_bytes = analysis_buf.getvalue()

            # Create lightweight thumbnail preview (max 480px)
            preview_img = img.copy()
            preview_img.thumbnail((480, 480), Image.Resampling.LANCZOS)
            preview_buf = io.BytesIO()
            preview_img.save(preview_buf, format="JPEG", quality=75, optimize=True)
            preview_b64 = base64.b64encode(preview_buf.getvalue()).decode("ascii")
            preview_data_url = f"data:image/jpeg;base64,{preview_b64}"

            return clean_bytes, "image/jpeg", preview_data_url
    except (UnidentifiedImageError, OSError) as exc:
        raise InvalidImageError("Uploaded file is not a valid image.") from exc


def analyze_place_photo(
    *,
    image_bytes: bytes,
    mime_type: str,
    time_of_day: Literal["Day", "Night"],
    place_name: str,
) -> GeminiAnalysisResult:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ApiKeyMissingError("GEMINI_API_KEY is not configured.")

    client = genai.Client(api_key=api_key)
    prompt = ANALYSIS_PROMPT_TEMPLATE.format(
        time_of_day=time_of_day,
        place_name=place_name or "Unnamed public place",
    )

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt,
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=GeminiAnalysisResult,
            temperature=0.2,
        ),
    )

    if response.parsed is not None:
        if isinstance(response.parsed, GeminiAnalysisResult):
            return response.parsed
        return GeminiAnalysisResult.model_validate(response.parsed)

    if not response.text:
        raise RuntimeError("Gemini returned an empty response.")

    return GeminiAnalysisResult.model_validate_json(response.text)
