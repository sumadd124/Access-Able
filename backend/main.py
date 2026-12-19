import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.database import (
    create_place,
    get_place_record,
    init_db,
    list_places,
    save_time_of_day_report,
    verify_place,
)
from backend.gemini_service import (
    ApiKeyMissingError,
    InvalidImageError,
    analyze_place_from_maps,
    analyze_place_photo,
    analyze_time_of_day_variant,
    prepare_image_for_analysis,
)
from backend.maps_service import (
    MapsKeyMissingError,
    PlaceNotFoundError,
    lookup_place_details,
    reverse_geocode_coords,
)
from backend.schemas import (
    AnalyzePlaceRequest,
    AnalyzeTimeOfDayRequest,
    PlaceOut,
    ReverseGeocodeResponse,
    TimeOfDayReport,
    VerifyRequest,
)

# Load .env for local development without overriding existing environment variables
load_dotenv(override=False)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

# Resolve built frontend dist directory (works in Docker /app/dist or local frontend/dist)
BASE_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = (
    BASE_DIR / "dist"
    if (BASE_DIR / "dist").exists()
    else BASE_DIR / "frontend" / "dist"
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AccessAble API",
    description="Accessibility and safety map of public places powered by Gemini photo analysis.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/places", response_model=list[PlaceOut])
def get_places() -> list[PlaceOut]:
    return list_places()


@app.get("/api/reverse-geocode", response_model=ReverseGeocodeResponse)
def reverse_geocode_endpoint(lat: float, lng: float) -> ReverseGeocodeResponse:
    if not (-90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0):
        raise HTTPException(
            status_code=400, detail="Coordinates are out of valid range."
        )
    name, formatted_address = reverse_geocode_coords(lat, lng)
    return ReverseGeocodeResponse(
        name=name,
        formatted_address=formatted_address,
        lat=lat,
        lng=lng,
    )


@app.post("/api/analyze", response_model=PlaceOut, status_code=201)
async def analyze_photo(
    file: UploadFile = File(...),
    time_of_day: Literal["Day", "Night"] = Form("Day"),
    name: str = Form(...),
    lat: float = Form(...),
    lng: float = Form(...),
) -> PlaceOut:
    if not os.environ.get("GEMINI_API_KEY", "").strip():
        return JSONResponse(
            status_code=503,
            content={"detail": "GEMINI_API_KEY is not configured."},
        )

    cleaned_name = name.strip()
    if not cleaned_name:
        raise HTTPException(status_code=400, detail="Place name is required.")

    if not (-90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0):
        raise HTTPException(
            status_code=400, detail="Coordinates are out of valid range."
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded photo is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Photo exceeds 10 MB limit.")

    try:
        clean_bytes, mime_type, preview_data_url = prepare_image_for_analysis(raw_bytes)
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        result = analyze_place_photo(
            image_bytes=clean_bytes,
            mime_type=mime_type,
            time_of_day=time_of_day,
            place_name=cleaned_name,
        )
    except ApiKeyMissingError:
        return JSONResponse(
            status_code=503,
            content={"detail": "GEMINI_API_KEY is not configured."},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini analysis failed: {exc}",
        ) from exc

    saved = create_place(
        name=cleaned_name,
        lat=lat,
        lng=lng,
        time_of_day=time_of_day,
        available=result.available,
        missing=result.missing,
        summary=result.summary,
        images=[preview_data_url],
    )
    return saved


@app.post("/api/analyze-place", response_model=PlaceOut, status_code=201)
def analyze_place_by_name(payload: AnalyzePlaceRequest) -> PlaceOut:
    cleaned_name = payload.place_name.strip()
    if not cleaned_name:
        raise HTTPException(status_code=400, detail="Place name is required.")

    has_pinned_coords = payload.lat is not None and payload.lng is not None
    if has_pinned_coords:
        assert payload.lat is not None and payload.lng is not None
        if not (-90.0 <= payload.lat <= 90.0 and -180.0 <= payload.lng <= 180.0):
            raise HTTPException(
                status_code=400, detail="Coordinates are out of valid range."
            )

    maps_key_configured = bool(os.environ.get("GOOGLE_MAPS_API_KEY", "").strip())
    if not maps_key_configured and not has_pinned_coords:
        return JSONResponse(
            status_code=503,
            content={
                "detail": "GOOGLE_MAPS_API_KEY is not configured — upload a photo instead."
            },
        )

    if not os.environ.get("GEMINI_API_KEY", "").strip():
        return JSONResponse(
            status_code=503,
            content={"detail": "GEMINI_API_KEY is not configured."},
        )

    display_name = cleaned_name
    formatted_address = ""
    resolved_lat = payload.lat
    resolved_lng = payload.lng
    accessibility_options: dict = {}
    review_snippets: list[str] = []
    photo_bytes_list: list[bytes] = []

    if maps_key_configured:
        try:
            place_info = lookup_place_details(
                cleaned_name,
                bias_lat=payload.lat,
                bias_lng=payload.lng,
            )
            display_name = place_info.display_name
            formatted_address = place_info.formatted_address
            accessibility_options = place_info.accessibility_options
            review_snippets = place_info.review_snippets
            photo_bytes_list = place_info.photo_bytes_list
            if not has_pinned_coords:
                resolved_lat = place_info.lat
                resolved_lng = place_info.lng
        except MapsKeyMissingError as exc:
            if not has_pinned_coords:
                return JSONResponse(status_code=503, content={"detail": str(exc)})
        except PlaceNotFoundError as exc:
            if not has_pinned_coords:
                raise HTTPException(status_code=404, detail=str(exc)) from exc
        except Exception as exc:
            if not has_pinned_coords:
                raise HTTPException(
                    status_code=502,
                    detail=f"Google Places lookup failed: {exc}",
                ) from exc

    assert resolved_lat is not None and resolved_lng is not None

    clean_first_bytes = None
    first_mime_type = "image/jpeg"
    sanitized_previews: list[str] = []

    for idx, raw_photo in enumerate(photo_bytes_list):
        try:
            clean_b, mime_t, preview_url = prepare_image_for_analysis(raw_photo)
            sanitized_previews.append(preview_url)
            if idx == 0:
                clean_first_bytes = clean_b
                first_mime_type = mime_t
        except InvalidImageError:
            continue

    try:
        result = analyze_place_from_maps(
            place_name=display_name,
            formatted_address=formatted_address or f"{resolved_lat:.4f}, {resolved_lng:.4f}",
            time_of_day=payload.time_of_day,
            accessibility_options=accessibility_options,
            review_snippets=review_snippets,
            image_bytes=clean_first_bytes,
            mime_type=first_mime_type,
        )
    except ApiKeyMissingError:
        return JSONResponse(
            status_code=503,
            content={"detail": "GEMINI_API_KEY is not configured."},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini analysis failed: {exc}",
        ) from exc

    saved = create_place(
        name=display_name,
        lat=resolved_lat,
        lng=resolved_lng,
        time_of_day=payload.time_of_day,
        available=result.available,
        missing=result.missing,
        summary=result.summary,
        images=sanitized_previews,
        maps_metadata={
            "formatted_address": formatted_address,
            "accessibility_options": accessibility_options,
            "review_snippets": review_snippets,
        },
    )
    return saved


@app.post("/api/places/{place_id}/analyze-time-of-day", response_model=PlaceOut)
def analyze_place_time_of_day(
    place_id: str, payload: AnalyzeTimeOfDayRequest
) -> PlaceOut:
    record = get_place_record(place_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Place not found.")

    place, metadata = record

    # Return immediately if this time-of-day report is already cached
    if payload.time_of_day == "Day" and place.day_report is not None:
        return place
    if payload.time_of_day == "Night" and place.night_report is not None:
        return place

    if not os.environ.get("GEMINI_API_KEY", "").strip():
        return JSONResponse(
            status_code=503,
            content={"detail": "GEMINI_API_KEY is not configured."},
        )

    existing_summary = (
        place.day_report.summary
        if place.day_report
        else place.night_report.summary
        if place.night_report
        else place.summary
    )

    try:
        result = analyze_time_of_day_variant(
            place_name=place.name,
            formatted_address=metadata.get("formatted_address", ""),
            target_time_of_day=payload.time_of_day,
            accessibility_options=metadata.get("accessibility_options") or {},
            review_snippets=metadata.get("review_snippets") or [],
            stored_images=place.images,
            existing_summary=existing_summary,
        )
    except ApiKeyMissingError:
        return JSONResponse(
            status_code=503,
            content={"detail": "GEMINI_API_KEY is not configured."},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini analysis failed: {exc}",
        ) from exc

    report = TimeOfDayReport(
        available=result.available,
        missing=result.missing,
        summary=result.summary,
    )
    updated = save_time_of_day_report(place_id, payload.time_of_day, report)
    if updated is None:
        raise HTTPException(status_code=404, detail="Place not found.")
    return updated


@app.post("/api/places/{place_id}/verify", response_model=PlaceOut)
def verify_place_endpoint(place_id: str, payload: VerifyRequest) -> PlaceOut:
    updated = verify_place(place_id, payload.action)
    if updated is None:
        raise HTTPException(status_code=404, detail="Place not found.")
    return updated


# Serve built React static files when dist/ exists
if DIST_DIR.exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found.")
        candidate = DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        index_file = DIST_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Frontend build not found.")
