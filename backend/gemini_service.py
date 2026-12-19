import base64
import io
import os
from typing import Literal

import cv2
import numpy as np
from google import genai
from google.genai import types
from PIL import Image, ImageOps, UnidentifiedImageError

from backend.schemas import GeminiAnalysisResult


class ApiKeyMissingError(Exception):
    """Raised when GEMINI_API_KEY is not configured."""


class InvalidImageError(Exception):
    """Raised when the uploaded file is not a valid image."""


_FACE_CASCADE_PATH = os.path.join(
    cv2.data.haarcascades, "haarcascade_frontalface_default.xml"
)
_FACE_CASCADE = cv2.CascadeClassifier(_FACE_CASCADE_PATH)


ANALYSIS_PROMPT_TEMPLATE = """You are an urban accessibility auditor and public safety evaluator for AccessAble.
Analyze the uploaded photograph of a public place taken during the **{time_of_day}** ({place_name}).

Return strictly factual, visual observations — do NOT assign numeric scores:

1. `available`: 3 to 6 concise bullet points describing verified physical accessibility and personal safety features clearly visible in the photo.
   - Look for: ramps, step-free paths, curb cuts, wide doorways, lifts, tactile paving, accessible washrooms, streetlamps/lighting, clear sightlines, CCTV, help points, and active pedestrian footfall.
2. `missing`: 2 to 6 concise bullet points describing missing features, barriers, or safety risks clearly observed or absent.
   - Look for: steps without ramps, broken/absent tactile paving, narrow/blocked paths, uneven surfaces, poor lighting (especially critical at Night), blind spots, isolation, or missing CCTV/help points.
3. `summary`: One plain-English sentence summarizing the accessibility and safety of this location for the selected time of day ({time_of_day}).

Be concise, direct, and grounded strictly in what is visible in the image.
"""


def _blur_detected_faces(pil_image: Image.Image) -> Image.Image:
    """Best-effort face blurring using OpenCV Haar cascade before storage."""
    if _FACE_CASCADE.empty():
        return pil_image

    rgb = np.array(pil_image)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    faces = _FACE_CASCADE.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=4,
        minSize=(24, 24),
    )

    if len(faces) == 0:
        return pil_image

    height, width = rgb.shape[:2]
    blurred = rgb.copy()
    for (x, y, w, h) in faces:
        pad_x = int(w * 0.15)
        pad_y = int(h * 0.15)
        x1 = max(0, x - pad_x)
        y1 = max(0, y - pad_y)
        x2 = min(width, x + w + pad_x)
        y2 = min(height, y + h + pad_y)

        roi = blurred[y1:y2, x1:x2]
        if roi.size == 0:
            continue
        ksize = max(21, ((min(roi.shape[0], roi.shape[1]) // 3) | 1))
        blurred[y1:y2, x1:x2] = cv2.GaussianBlur(roi, (ksize, ksize), 0)

    return Image.fromarray(blurred)


def prepare_image_for_analysis(raw_bytes: bytes) -> tuple[bytes, str, str]:
    """Validate image, strip EXIF metadata, blur detected faces, and return (clean_jpeg_bytes, mime_type, preview_data_url)."""
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode != "RGB":
                img = img.convert("RGB")

            # Resize before face detection & encoding for predictable Cloud Run latency
            working = img.copy()
            working.thumbnail((1280, 1280), Image.Resampling.LANCZOS)

            # Best-effort face blurring on the working copy
            sanitized = _blur_detected_faces(working)

            # Re-encode without EXIF metadata for analysis
            analysis_buf = io.BytesIO()
            sanitized.save(analysis_buf, format="JPEG", quality=85, optimize=True)
            clean_bytes = analysis_buf.getvalue()

            # Lightweight EXIF-free, face-blurred thumbnail for storage/display
            preview_img = sanitized.copy()
            preview_img.thumbnail((560, 560), Image.Resampling.LANCZOS)
            preview_buf = io.BytesIO()
            preview_img.save(preview_buf, format="JPEG", quality=76, optimize=True)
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
        model="gemini-3.5-flash-lite",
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


MAPS_ANALYSIS_PROMPT_TEMPLATE = """You are an urban accessibility auditor and public safety evaluator for AccessAble.
Analyze the following public place during the **{time_of_day}** using the Google Maps metadata, user reviews, and attached place photo (if provided).

Place Name: {place_name}
Address: {formatted_address}
Time of Day: {time_of_day}

Google Maps Accessibility Options:
{accessibility_block}

Recent Visitor Review Excerpts:
{reviews_block}

Return strictly factual observations — do NOT assign numeric scores:

1. `available`: 3 to 6 concise bullet points describing verified physical accessibility and personal safety features supported by the metadata, reviews, or photo (e.g., wheelchair-accessible entrance/parking/restroom/seating, lighting, security, active footfall, smooth paths).
2. `missing`: 2 to 6 concise bullet points describing missing accessibility features, unverified/absent accommodations, barriers, or safety considerations for {time_of_day} (e.g., no wheelchair-accessible restroom reported, no tactile paving noted, limited night lighting or visibility).
3. `summary`: One plain-English sentence summarizing accessibility and safety at this location for {time_of_day}.

Be direct, concise, and grounded strictly in the provided data and photo.
"""


def analyze_place_from_maps(
    *,
    place_name: str,
    formatted_address: str,
    time_of_day: Literal["Day", "Night"],
    accessibility_options: dict,
    review_snippets: list[str],
    image_bytes: bytes | None = None,
    mime_type: str = "image/jpeg",
) -> GeminiAnalysisResult:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ApiKeyMissingError("GEMINI_API_KEY is not configured.")

    if accessibility_options:
        accessibility_block = "\n".join(
            f"- {k}: {'Yes' if v else 'No'}"
            for k, v in accessibility_options.items()
        )
    else:
        accessibility_block = "- Not reported on Google Maps"

    if review_snippets:
        reviews_block = "\n".join(f"- \"{snippet}\"" for snippet in review_snippets)
    else:
        reviews_block = "- No review snippets available"

    prompt = MAPS_ANALYSIS_PROMPT_TEMPLATE.format(
        time_of_day=time_of_day,
        place_name=place_name,
        formatted_address=formatted_address or "Pune, India",
        accessibility_block=accessibility_block,
        reviews_block=reviews_block,
    )

    contents: list = []
    if image_bytes:
        contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))
    contents.append(prompt)

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=contents,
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

    return GeminiAnalysisResult.model_validate_json(response.text)


def decode_data_url_image(data_url: str) -> tuple[bytes, str] | None:
    """Decode a stored data:image/...;base64,... string back to (bytes, mime_type)."""
    if not data_url.startswith("data:") or ";base64," not in data_url:
        return None
    header, b64_payload = data_url.split(";base64,", 1)
    mime_type = header[5:] or "image/jpeg"
    try:
        return base64.b64decode(b64_payload), mime_type
    except Exception:
        return None


def analyze_time_of_day_variant(
    *,
    place_name: str,
    formatted_address: str,
    target_time_of_day: Literal["Day", "Night"],
    accessibility_options: dict,
    review_snippets: list[str],
    stored_images: list[str],
    existing_summary: str = "",
) -> GeminiAnalysisResult:
    """Fast on-demand Day/Night report generation using gemini-3.5-flash-lite."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ApiKeyMissingError("GEMINI_API_KEY is not configured.")

    if accessibility_options:
        accessibility_block = "\n".join(
            f"- {k}: {'Yes' if v else 'No'}"
            for k, v in accessibility_options.items()
        )
    else:
        accessibility_block = "- Not reported on Google Maps"

    if review_snippets:
        reviews_block = "\n".join(f'- "{snippet}"' for snippet in review_snippets)
    else:
        reviews_block = "- No review snippets available"

    prompt = (
        MAPS_ANALYSIS_PROMPT_TEMPLATE.format(
            time_of_day=target_time_of_day,
            place_name=place_name,
            formatted_address=formatted_address or "Pune, India",
            accessibility_block=accessibility_block,
            reviews_block=reviews_block,
        )
        + (
            f"\nContext from the other time-of-day check: {existing_summary}\n"
            f"Tailor your observations specifically to **{target_time_of_day}** conditions "
            f"(lighting, visibility, footfall, open facilities, and step-free access)."
            if existing_summary
            else ""
        )
    )

    contents: list = []
    for data_url in stored_images[:2]:
        decoded = decode_data_url_image(data_url)
        if decoded:
            raw_img, mime = decoded
            contents.append(types.Part.from_bytes(data=raw_img, mime_type=mime))
    contents.append(prompt)

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=contents,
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
