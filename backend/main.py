import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.database import create_place, init_db, list_places, verify_place
from backend.gemini_service import (
    ApiKeyMissingError,
    InvalidImageError,
    analyze_place_photo,
    prepare_image_for_analysis,
)
from backend.schemas import PlaceOut, VerifyRequest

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
        raise HTTPException(status_code=400, detail="Coordinates are out of valid range.")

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
        access_score=result.access_score,
        safety_score=result.safety_score,
        accessibility_flags=result.accessibility_flags,
        safety_flags=result.safety_flags,
        summary=result.summary,
        image_preview=preview_data_url,
    )
    return saved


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
