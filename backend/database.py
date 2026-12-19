import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal, Optional

from backend.schemas import PlaceOut, TimeOfDayReport

DEFAULT_DB_PATH = Path(os.environ.get("ACCESSABLE_DB_PATH", "data/accessable.db"))


SEED_PLACES = [
    {
        "id": "seed-shivajinagar-metro",
        "name": "Shivajinagar Metro Entrance",
        "lat": 18.5314,
        "lng": 73.8478,
        "time_of_day": "Day",
        "day_report": {
            "available": [
                "Step-free concourse approach with smooth granite paving",
                "Low-gradient ramp with dual handrails and street-level lift",
                "Continuous yellow tactile paving from drop-off to ticket gates",
                "Bright overhead canopy LEDs illuminating the forecourt",
                "Visible dome CCTV cameras and staffed security desk",
            ],
            "missing": [
                "Accessible washroom is inside the paid concourse, not street-side",
                "Limited shaded seating near the outer bus bay",
            ],
            "summary": "Step-free transit entrance with continuous tactile paving, clear sightlines, and active security presence during the day.",
        },
        "night_report": {
            "available": [
                "Bright overhead canopy LEDs keep the forecourt evenly lit after dark",
                "Step-free ramp and street-level lift remain operational until last train",
                "Staffed security desk and active CCTV cover the entry plaza",
                "Continuous yellow tactile paving remains clearly visible under LEDs",
            ],
            "missing": [
                "Outer feeder lane lighting drops off past the drop-off bay",
                "Street-side accessible washroom unavailable after concourse closes",
                "Lower pedestrian footfall around the outer bus bay late at night",
            ],
            "summary": "Well-lit, guarded metro entrance with reliable step-free access at night, though lighting tapers off along the outer feeder road.",
        },
        "confirm_count": 19,
        "dispute_count": 1,
        "created_at": "2026-12-15T09:15:00Z",
        "images": [],
    },
    {
        "id": "seed-fc-road-sidewalk",
        "name": "FC Road Sidewalk",
        "lat": 18.5229,
        "lng": 73.8415,
        "time_of_day": "Day",
        "day_report": {
            "available": [
                "Wide commercial footpath along main storefront stretch",
                "Streetlamps and shopfront lighting keep the corridor well-lit",
                "Steady student and pedestrian footfall with clear road sightlines",
                "Wide level doorways at most ground-floor shops",
            ],
            "missing": [
                "Curb ramps have steep lips exceeding 3 cm at crossings",
                "Tactile paving is broken or obstructed by street signage",
                "Parked two-wheelers narrow usable footpath width",
                "No dedicated emergency help point on this block",
            ],
            "summary": "Busy, well-lit commercial sidewalk with strong natural visibility, though broken tactile strips and steep curb lips hinder wheeled access.",
        },
        "night_report": {
            "available": [
                "Shopfront signage and overhead streetlamps illuminate the main footpath",
                "Active evening cafe and student foot traffic until late evening",
                "Unobstructed sightlines toward traffic junctions",
            ],
            "missing": [
                "Uneven utility covers and steep curb lips are harder to spot in shadows",
                "Broken tactile paving leaves minimal low-vision guidance after dark",
                "Side-alley connections off the main road are dimly lit",
                "No emergency call box on this stretch",
            ],
            "summary": "Lively, illuminated commercial corridor in the evening, but uneven curb lips and obstructed tactile strips require extra caution at night.",
        },
        "confirm_count": 14,
        "dispute_count": 3,
        "created_at": "2026-12-16T14:40:00Z",
        "images": [],
    },
    {
        "id": "seed-kp-lane-7",
        "name": "Koregaon Park Lane 7",
        "lat": 18.5362,
        "lng": 73.8939,
        "time_of_day": "Night",
        "day_report": {
            "available": [
                "Smooth, resurfaced step-free pedestrian verge",
                "Low-slope entry ramps at adjacent cafes and commercial plots",
                "Wide double-leaf entrances along main properties",
                "Shaded tree canopy keeps daytime walking comfortable",
            ],
            "missing": [
                "No tactile paving along the mid-block residential stretch",
                "High compound walls limit street-level sightlines between gates",
                "No public CCTV cameras facing the footpath",
            ],
            "summary": "Smooth, ramp-accessible lane with wide commercial entrances and good daytime visibility, though tactile paving is absent.",
        },
        "night_report": {
            "available": [
                "Smooth, resurfaced step-free pedestrian verge",
                "Low-slope entry ramps at adjacent cafes and commercial plots",
                "Wide double-leaf entrances along main properties",
                "Regular evening foot traffic and ride-share pickups near the junction",
            ],
            "missing": [
                "Dense tree canopy blocks overhead streetlamps, leaving dark patches",
                "No tactile paving along the mid-block residential stretch",
                "High compound walls reduce sightlines between storefronts",
                "No public CCTV facing the footpath",
            ],
            "summary": "Smooth, ramp-accessible lane with good entry widths, but heavy foliage dims street lighting along mid-block stretches at night.",
        },
        "confirm_count": 11,
        "dispute_count": 2,
        "created_at": "2026-12-17T20:25:00Z",
        "images": [],
    },
    {
        "id": "seed-shaniwar-wada-gate",
        "name": "Shaniwar Wada Main Gate",
        "lat": 18.5196,
        "lng": 73.8553,
        "time_of_day": "Night",
        "day_report": {
            "available": [
                "Wide open plaza directly facing the main heritage archway",
                "High daytime visitor footfall and visible security staff at ticket gate",
                "Clear sightlines across the main road and forecourt",
            ],
            "missing": [
                "High stone thresholds and uneven cobblestones block wheeled access",
                "No permanent ramp over primary entrance steps",
                "No tactile surface indicators near the gate or road crossing",
                "Nearest public washroom has stepped, narrow entry",
            ],
            "summary": "Busy, well-watched heritage entrance during the day, but high stone thresholds and missing ramps prevent independent wheelchair entry.",
        },
        "night_report": {
            "available": [
                "Wide open plaza directly facing the main heritage archway",
                "Roadside traffic remains visible along the northern approach",
            ],
            "missing": [
                "High stone thresholds and uneven cobblestones block wheeled access",
                "No permanent ramp over primary entrance steps",
                "No tactile surface indicators near the gate or crossing",
                "Dim outer perimeter lighting after monument floodlights switch off",
                "Unmanned security booth and sparse pedestrian presence after 9 PM",
            ],
            "summary": "Historic stone steps prevent independent step-free entry and the outer perimeter walkway becomes dimly lit and quiet at night.",
        },
        "confirm_count": 16,
        "dispute_count": 2,
        "created_at": "2026-12-18T21:10:00Z",
        "images": [],
    },
]


def _get_connection() -> sqlite3.Connection:
    DEFAULT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DEFAULT_DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _get_connection() as conn:
        existing_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(places)").fetchall()
        }
        if existing_cols and "available" not in existing_cols:
            conn.execute("DROP TABLE places")
            existing_cols = set()

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS places (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                time_of_day TEXT NOT NULL,
                available TEXT NOT NULL,
                missing TEXT NOT NULL,
                summary TEXT NOT NULL,
                day_report TEXT,
                night_report TEXT,
                confirm_count INTEGER NOT NULL DEFAULT 0,
                dispute_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                image_preview TEXT,
                images TEXT NOT NULL DEFAULT '[]',
                maps_metadata TEXT
            )
            """
        )

        # Seamless column additions for existing v2 SQLite files
        current_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(places)").fetchall()
        }
        if "day_report" not in current_cols:
            conn.execute("ALTER TABLE places ADD COLUMN day_report TEXT")
        if "night_report" not in current_cols:
            conn.execute("ALTER TABLE places ADD COLUMN night_report TEXT")
        if "images" not in current_cols:
            conn.execute("ALTER TABLE places ADD COLUMN images TEXT NOT NULL DEFAULT '[]'")
        if "maps_metadata" not in current_cols:
            conn.execute("ALTER TABLE places ADD COLUMN maps_metadata TEXT")

        row = conn.execute("SELECT COUNT(*) AS cnt FROM places").fetchone()
        if row["cnt"] == 0:
            for item in SEED_PLACES:
                primary = (
                    item["day_report"]
                    if item["time_of_day"] == "Day"
                    else item["night_report"]
                )
                images = item.get("images") or []
                conn.execute(
                    """
                    INSERT INTO places (
                        id, name, lat, lng, time_of_day,
                        available, missing, summary,
                        day_report, night_report,
                        confirm_count, dispute_count,
                        created_at, image_preview, images, maps_metadata
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["id"],
                        item["name"],
                        item["lat"],
                        item["lng"],
                        item["time_of_day"],
                        json.dumps(primary["available"]),
                        json.dumps(primary["missing"]),
                        primary["summary"],
                        json.dumps(item["day_report"]),
                        json.dumps(item["night_report"]),
                        item["confirm_count"],
                        item["dispute_count"],
                        item["created_at"],
                        images[0] if images else None,
                        json.dumps(images),
                        None,
                    ),
                )
        conn.commit()


def _parse_report(raw: Optional[str]) -> Optional[TimeOfDayReport]:
    if not raw:
        return None
    data = json.loads(raw)
    return TimeOfDayReport(**data)


def _row_to_place(row: sqlite3.Row) -> PlaceOut:
    available = json.loads(row["available"])
    missing = json.loads(row["missing"])
    summary = row["summary"]
    time_of_day: Literal["Day", "Night"] = row["time_of_day"]

    day_report = _parse_report(row["day_report"])
    night_report = _parse_report(row["night_report"])

    # Backfill primary report if migrating an older row
    if day_report is None and time_of_day == "Day":
        day_report = TimeOfDayReport(
            available=available, missing=missing, summary=summary
        )
    if night_report is None and time_of_day == "Night":
        night_report = TimeOfDayReport(
            available=available, missing=missing, summary=summary
        )

    raw_images = row["images"]
    images: list[str] = json.loads(raw_images) if raw_images else []
    image_preview = row["image_preview"]
    if not images and image_preview:
        images = [image_preview]
    if not image_preview and images:
        image_preview = images[0]

    return PlaceOut(
        id=row["id"],
        name=row["name"],
        lat=row["lat"],
        lng=row["lng"],
        time_of_day=time_of_day,
        available=available,
        missing=missing,
        summary=summary,
        day_report=day_report,
        night_report=night_report,
        confirm_count=row["confirm_count"],
        dispute_count=row["dispute_count"],
        created_at=row["created_at"],
        image_preview=image_preview,
        images=images,
    )


def list_places() -> list[PlaceOut]:
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM places ORDER BY created_at DESC"
        ).fetchall()
    return [_row_to_place(row) for row in rows]


def get_place_record(place_id: str) -> Optional[tuple[PlaceOut, dict[str, Any]]]:
    with _get_connection() as conn:
        row = conn.execute("SELECT * FROM places WHERE id = ?", (place_id,)).fetchone()
    if row is None:
        return None
    metadata = json.loads(row["maps_metadata"]) if row["maps_metadata"] else {}
    return _row_to_place(row), metadata


def create_place(
    *,
    name: str,
    lat: float,
    lng: float,
    time_of_day: Literal["Day", "Night"],
    available: list[str],
    missing: list[str],
    summary: str,
    images: Optional[list[str]] = None,
    maps_metadata: Optional[dict[str, Any]] = None,
) -> PlaceOut:
    place_id = f"pin-{uuid.uuid4().hex[:10]}"
    created_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    report_json = json.dumps(
        {"available": available, "missing": missing, "summary": summary}
    )
    day_report_json = report_json if time_of_day == "Day" else None
    night_report_json = report_json if time_of_day == "Night" else None
    image_list = images or []
    preview = image_list[0] if image_list else None

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO places (
                id, name, lat, lng, time_of_day,
                available, missing, summary,
                day_report, night_report,
                confirm_count, dispute_count,
                created_at, image_preview, images, maps_metadata
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)
            """,
            (
                place_id,
                name,
                lat,
                lng,
                time_of_day,
                json.dumps(available),
                json.dumps(missing),
                summary,
                day_report_json,
                night_report_json,
                created_at,
                preview,
                json.dumps(image_list),
                json.dumps(maps_metadata) if maps_metadata else None,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM places WHERE id = ?", (place_id,)).fetchone()

    return _row_to_place(row)


def save_time_of_day_report(
    place_id: str,
    time_of_day: Literal["Day", "Night"],
    report: TimeOfDayReport,
) -> Optional[PlaceOut]:
    column = "day_report" if time_of_day == "Day" else "night_report"
    report_json = json.dumps(report.model_dump())
    with _get_connection() as conn:
        cursor = conn.execute(
            f"UPDATE places SET {column} = ? WHERE id = ?",
            (report_json, place_id),
        )
        if cursor.rowcount == 0:
            return None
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
