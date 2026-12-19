import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from backend.schemas import AccessibilityFlag, PlaceOut, SafetyFlag

DEFAULT_DB_PATH = Path(os.environ.get("ACCESSABLE_DB_PATH", "data/accessable.db"))


SEED_PLACES = [
    {
        "id": "seed-shivajinagar-metro",
        "name": "Shivajinagar Metro Entrance",
        "lat": 18.5314,
        "lng": 73.8478,
        "time_of_day": "Day",
        "access_score": 88,
        "safety_score": 84,
        "accessibility_flags": [
            {
                "label": "Step-Free Path",
                "status": "good",
                "detail": "Wide level concourse approach with smooth granite paving from the curb.",
            },
            {
                "label": "Ramp & Lift",
                "status": "good",
                "detail": "Gentle-gradient ramp with dual handrails plus operational street-level lift.",
            },
            {
                "label": "Tactile Paving",
                "status": "good",
                "detail": "Continuous yellow tactile guiding tiles run from the drop-off zone to ticket gates.",
            },
            {
                "label": "Accessible Washroom",
                "status": "warning",
                "detail": "Accessible washroom is inside the paid concourse area rather than street side.",
            },
        ],
        "safety_flags": [
            {
                "label": "Lighting",
                "status": "good",
                "detail": "Bright overhead canopy LEDs illuminate the entire entrance forecourt.",
            },
            {
                "label": "CCTV & Security",
                "status": "good",
                "detail": "Visible dome cameras and staffed security desk directly facing the entry.",
            },
            {
                "label": "Sightlines",
                "status": "good",
                "detail": "Open glass facade with clear visibility from the main road and bus bay.",
            },
            {
                "label": "People Around",
                "status": "good",
                "detail": "Steady commuter foot traffic throughout operating hours.",
            },
        ],
        "summary": "Modern step-free transit entrance with reliable tactile guidance, strong lighting, and active security presence.",
        "confirm_count": 19,
        "dispute_count": 1,
        "created_at": "2026-12-15T09:15:00Z",
        "image_preview": None,
    },
    {
        "id": "seed-fc-road-sidewalk",
        "name": "FC Road Sidewalk",
        "lat": 18.5229,
        "lng": 73.8415,
        "time_of_day": "Day",
        "access_score": 58,
        "safety_score": 76,
        "accessibility_flags": [
            {
                "label": "Step-Free Path",
                "status": "warning",
                "detail": "Paved footpath is wide in stretches but interrupted by uneven utility covers and parked scooters.",
            },
            {
                "label": "Curb Ramps",
                "status": "warning",
                "detail": "Dropped curbs exist near major crossings but have steep lips over 3 cm.",
            },
            {
                "label": "Tactile Paving",
                "status": "barrier",
                "detail": "Tactile blocks are partially broken or blocked by street-side signage.",
            },
            {
                "label": "Door Width",
                "status": "good",
                "detail": "Most adjacent ground-floor cafes and bookshops have wide entryways.",
            },
        ],
        "safety_flags": [
            {
                "label": "People Around",
                "status": "good",
                "detail": "High student and shopper footfall creates active natural surveillance.",
            },
            {
                "label": "Lighting",
                "status": "good",
                "detail": "Streetlights and storefront illumination keep the corridor well-lit.",
            },
            {
                "label": "Sightlines",
                "status": "good",
                "detail": "Straight commercial stretch with unobstructed views to traffic junctions.",
            },
            {
                "label": "Help Points",
                "status": "warning",
                "detail": "No dedicated emergency call box, though police chowki is 250 m south.",
            },
        ],
        "summary": "Lively, well-watched commercial sidewalk that feels safe, though broken tactile strips and curb lips impede wheelchair travel.",
        "confirm_count": 14,
        "dispute_count": 3,
        "created_at": "2026-12-16T14:40:00Z",
        "image_preview": None,
    },
    {
        "id": "seed-kp-lane-7",
        "name": "Koregaon Park Lane 7",
        "lat": 18.5362,
        "lng": 73.8939,
        "time_of_day": "Night",
        "access_score": 78,
        "safety_score": 62,
        "accessibility_flags": [
            {
                "label": "Step-Free Path",
                "status": "good",
                "detail": "Smooth, newly resurfaced pedestrian verge with minimal level changes.",
            },
            {
                "label": "Ramps",
                "status": "good",
                "detail": "Several adjacent restaurants provide low-slope entry ramps.",
            },
            {
                "label": "Door Width",
                "status": "good",
                "detail": "Wide double-leaf gates along commercial plots allow easy wheelchair clearance.",
            },
            {
                "label": "Tactile Paving",
                "status": "warning",
                "detail": "Tactile guidance is absent along the residential mid-block section.",
            },
        ],
        "safety_flags": [
            {
                "label": "Lighting",
                "status": "warning",
                "detail": "Dense tree canopy blocks overhead streetlamps, leaving patchy shadows at night.",
            },
            {
                "label": "Sightlines",
                "status": "warning",
                "detail": "High compound walls and foliage reduce visibility between cafe clusters.",
            },
            {
                "label": "People Around",
                "status": "good",
                "detail": "Regular diners and ride-share pickups near the eastern end of the lane.",
            },
            {
                "label": "CCTV",
                "status": "warning",
                "detail": "Private cameras face building gates rather than the public footpath.",
            },
        ],
        "summary": "Smooth, accessible pedestrian stretch with good entry ramps, but heavy tree cover dims street lighting after dark.",
        "confirm_count": 11,
        "dispute_count": 2,
        "created_at": "2026-12-17T20:25:00Z",
        "image_preview": None,
    },
    {
        "id": "seed-shaniwar-wada-gate",
        "name": "Shaniwar Wada Main Gate",
        "lat": 18.5196,
        "lng": 73.8553,
        "time_of_day": "Night",
        "access_score": 34,
        "safety_score": 42,
        "accessibility_flags": [
            {
                "label": "Step-Free Path",
                "status": "barrier",
                "detail": "High stone thresholds and uneven heritage cobblestones block wheeled access.",
            },
            {
                "label": "Ramps",
                "status": "barrier",
                "detail": "No permanent ramp over the primary entrance steps.",
            },
            {
                "label": "Tactile Paving",
                "status": "barrier",
                "detail": "No tactile surface indicators near the gate or road crossing.",
            },
            {
                "label": "Accessible Washroom",
                "status": "barrier",
                "detail": "Nearest public washroom has narrow stepped entry and is closed at night.",
            },
        ],
        "safety_flags": [
            {
                "label": "Lighting",
                "status": "risk",
                "detail": "Outer perimeter walkway is dimly lit once monument floodlights switch off.",
            },
            {
                "label": "Isolation",
                "status": "risk",
                "detail": "Sparse pedestrian presence along the fort wall after 9 PM.",
            },
            {
                "label": "Sightlines",
                "status": "warning",
                "detail": "Deep alcoves and parked vehicles create blind spots along the approach.",
            },
            {
                "label": "Help Points",
                "status": "warning",
                "detail": "Security booth is unmanned outside visiting hours.",
            },
        ],
        "summary": "Historic stone steps prevent independent wheelchair entry and the outer perimeter becomes dimly lit and quiet at night.",
        "confirm_count": 16,
        "dispute_count": 2,
        "created_at": "2026-12-18T21:10:00Z",
        "image_preview": None,
    },
]


def _get_connection() -> sqlite3.Connection:
    DEFAULT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DEFAULT_DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS places (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                time_of_day TEXT NOT NULL,
                access_score INTEGER NOT NULL,
                safety_score INTEGER NOT NULL,
                accessibility_flags TEXT NOT NULL,
                safety_flags TEXT NOT NULL,
                summary TEXT NOT NULL,
                confirm_count INTEGER NOT NULL DEFAULT 0,
                dispute_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                image_preview TEXT
            )
            """
        )
        row = conn.execute("SELECT COUNT(*) AS cnt FROM places").fetchone()
        if row["cnt"] == 0:
            for item in SEED_PLACES:
                conn.execute(
                    """
                    INSERT INTO places (
                        id, name, lat, lng, time_of_day,
                        access_score, safety_score,
                        accessibility_flags, safety_flags,
                        summary, confirm_count, dispute_count,
                        created_at, image_preview
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["id"],
                        item["name"],
                        item["lat"],
                        item["lng"],
                        item["time_of_day"],
                        item["access_score"],
                        item["safety_score"],
                        json.dumps(item["accessibility_flags"]),
                        json.dumps(item["safety_flags"]),
                        item["summary"],
                        item["confirm_count"],
                        item["dispute_count"],
                        item["created_at"],
                        item["image_preview"],
                    ),
                )
        conn.commit()


def _row_to_place(row: sqlite3.Row) -> PlaceOut:
    return PlaceOut(
        id=row["id"],
        name=row["name"],
        lat=row["lat"],
        lng=row["lng"],
        time_of_day=row["time_of_day"],
        access_score=row["access_score"],
        safety_score=row["safety_score"],
        accessibility_flags=[
            AccessibilityFlag(**flag) for flag in json.loads(row["accessibility_flags"])
        ],
        safety_flags=[SafetyFlag(**flag) for flag in json.loads(row["safety_flags"])],
        summary=row["summary"],
        confirm_count=row["confirm_count"],
        dispute_count=row["dispute_count"],
        created_at=row["created_at"],
        image_preview=row["image_preview"],
    )


def list_places() -> list[PlaceOut]:
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM places ORDER BY created_at DESC"
        ).fetchall()
    return [_row_to_place(row) for row in rows]


def create_place(
    *,
    name: str,
    lat: float,
    lng: float,
    time_of_day: str,
    access_score: int,
    safety_score: int,
    accessibility_flags: list[AccessibilityFlag],
    safety_flags: list[SafetyFlag],
    summary: str,
    image_preview: Optional[str] = None,
) -> PlaceOut:
    place_id = f"pin-{uuid.uuid4().hex[:10]}"
    created_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO places (
                id, name, lat, lng, time_of_day,
                access_score, safety_score,
                accessibility_flags, safety_flags,
                summary, confirm_count, dispute_count,
                created_at, image_preview
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
            """,
            (
                place_id,
                name,
                lat,
                lng,
                time_of_day,
                access_score,
                safety_score,
                json.dumps([f.model_dump() for f in accessibility_flags]),
                json.dumps([f.model_dump() for f in safety_flags]),
                summary,
                created_at,
                image_preview,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM places WHERE id = ?", (place_id,)).fetchone()

    return _row_to_place(row)


def verify_place(place_id: str, action: str) -> Optional[PlaceOut]:
    column = "confirm_count" if action == "confirm" else "dispute_count"
    with _get_connection() as conn:
        cursor = conn.execute(
            f"UPDATE places SET {column} = {column} + 1 WHERE id = ?",
            (place_id,),
        )
        if cursor.rowcount == 0:
            return None
        conn.commit()
        row = conn.execute("SELECT * FROM places WHERE id = ?", (place_id,)).fetchone()
    return _row_to_place(row)
