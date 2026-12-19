import os
from dataclasses import dataclass, field
from typing import Any

import httpx

PUNE_CENTER_LAT = 18.5204
PUNE_CENTER_LNG = 73.8567
PUNE_BIAS_RADIUS_METERS = 35000.0
MAX_PLACES_PHOTOS = 5

PLACES_TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
PLACES_FIELD_MASK = (
    "places.displayName,"
    "places.formattedAddress,"
    "places.location,"
    "places.accessibilityOptions,"
    "places.reviews,"
    "places.photos"
)


class MapsKeyMissingError(Exception):
    """Raised when GOOGLE_MAPS_API_KEY is not configured."""


class PlaceNotFoundError(Exception):
    """Raised when Google Places API returns no matching location."""


@dataclass
class PlaceLookupResult:
    display_name: str
    formatted_address: str
    lat: float
    lng: float
    accessibility_options: dict[str, Any]
    review_snippets: list[str]
    photo_bytes_list: list[bytes] = field(default_factory=list)


def lookup_place_details(place_name: str) -> PlaceLookupResult:
    """Query Google Places API (New) Text Search biased toward Pune, India and fetch up to 5 photos."""
    api_key = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
    if not api_key:
        raise MapsKeyMissingError(
            "GOOGLE_MAPS_API_KEY is not configured — upload a photo instead."
        )

    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": PLACES_FIELD_MASK,
    }
    payload = {
        "textQuery": place_name,
        "pageSize": 1,
        "locationBias": {
            "circle": {
                "center": {
                    "latitude": PUNE_CENTER_LAT,
                    "longitude": PUNE_CENTER_LNG,
                },
                "radius": PUNE_BIAS_RADIUS_METERS,
            }
        },
    }

    with httpx.Client(timeout=15.0) as client:
        resp = client.post(PLACES_TEXT_SEARCH_URL, headers=headers, json=payload)
        if resp.status_code >= 400:
            detail = resp.text[:300]
            raise RuntimeError(
                f"Google Places lookup failed ({resp.status_code}): {detail}"
            )

        data = resp.json()
        places = data.get("places") or []
        if not places:
            raise PlaceNotFoundError(
                f"Could not find '{place_name}' on Google Maps. Try a more specific name or upload a photo."
            )

        place = places[0]
        location = place.get("location") or {}
        lat = float(location.get("latitude", PUNE_CENTER_LAT))
        lng = float(location.get("longitude", PUNE_CENTER_LNG))
        display_name = (place.get("displayName") or {}).get("text") or place_name
        formatted_address = place.get("formattedAddress") or ""
        accessibility_options = place.get("accessibilityOptions") or {}

        review_snippets: list[str] = []
        for rev in (place.get("reviews") or [])[:5]:
            text_obj = rev.get("text") or rev.get("originalText") or {}
            text = (text_obj.get("text") or "").strip()
            if text:
                review_snippets.append(text[:300])

        photo_bytes_list: list[bytes] = []
        photos = (place.get("photos") or [])[:MAX_PLACES_PHOTOS]
        for photo_meta in photos:
            photo_resource = photo_meta.get("name")
            if not photo_resource:
                continue
            photo_url = f"https://places.googleapis.com/v1/{photo_resource}/media"
            try:
                photo_resp = client.get(
                    photo_url,
                    params={"maxWidthPx": 1024},
                    headers={"X-Goog-Api-Key": api_key},
                    follow_redirects=True,
                    timeout=12.0,
                )
                if photo_resp.status_code == 200 and photo_resp.content:
                    photo_bytes_list.append(photo_resp.content)
            except httpx.HTTPError:
                continue

    return PlaceLookupResult(
        display_name=display_name,
        formatted_address=formatted_address,
        lat=lat,
        lng=lng,
        accessibility_options=accessibility_options,
        review_snippets=review_snippets,
        photo_bytes_list=photo_bytes_list,
    )
