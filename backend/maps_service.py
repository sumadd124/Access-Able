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


def lookup_place_details(
    place_name: str,
    bias_lat: float | None = None,
    bias_lng: float | None = None,
) -> PlaceLookupResult:
    """Query Google Places API (New) Text Search biased toward given coordinates or Pune, India."""
    api_key = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
    if not api_key:
        raise MapsKeyMissingError(
            "GOOGLE_MAPS_API_KEY is not configured — upload a photo instead."
        )

    center_lat = bias_lat if bias_lat is not None else PUNE_CENTER_LAT
    center_lng = bias_lng if bias_lng is not None else PUNE_CENTER_LNG
    bias_radius = 2500.0 if (bias_lat is not None and bias_lng is not None) else PUNE_BIAS_RADIUS_METERS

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
                    "latitude": center_lat,
                    "longitude": center_lng,
                },
                "radius": bias_radius,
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


def reverse_geocode_coords(lat: float, lng: float) -> tuple[str, str]:
    """Resolve (lat, lng) to (short_place_name, formatted_address) via Google Geocoding API or Nominatim fallback."""
    api_key = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()

    with httpx.Client(timeout=8.0) as client:
        if api_key:
            try:
                resp = client.get(
                    "https://maps.googleapis.com/maps/api/geocode/json",
                    params={"latlng": f"{lat},{lng}", "key": api_key},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    results = data.get("results") or []
                    if results:
                        top = results[0]
                        formatted = (top.get("formatted_address") or "").strip()
                        components = top.get("address_components") or []
                        parts: list[str] = []
                        for wanted in (
                            "premise",
                            "point_of_interest",
                            "route",
                            "sublocality_level_1",
                            "locality",
                        ):
                            for comp in components:
                                if wanted in (comp.get("types") or []):
                                    text = (comp.get("long_name") or "").strip()
                                    if text and text not in parts:
                                        parts.append(text)
                                    break
                            if len(parts) >= 2:
                                break
                        short_name = ", ".join(parts) if parts else formatted.split(",")[0].strip()
                        if short_name:
                            return short_name, formatted
            except httpx.HTTPError:
                pass

        # Free OpenStreetMap Nominatim fallback
        try:
            resp = client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"format": "jsonv2", "lat": lat, "lon": lng, "zoom": 17},
                headers={"User-Agent": "AccessAble/1.0 (civic-accessibility-map)"},
            )
            if resp.status_code == 200:
                data = resp.json()
                display = (data.get("display_name") or "").strip()
                name = (data.get("name") or "").strip()
                addr = data.get("address") or {}
                road = addr.get("road") or addr.get("pedestrian") or addr.get("footway") or ""
                area = addr.get("suburb") or addr.get("neighbourhood") or addr.get("city") or addr.get("town") or ""
                if name and area and name != area:
                    return f"{name}, {area}", display
                if name:
                    return name, display
                if road and area:
                    return f"{road}, {area}", display
                if road:
                    return road, display
                if display:
                    return ", ".join(p.strip() for p in display.split(",")[:2]), display
        except httpx.HTTPError:
            pass

    return f"Pinned Location ({lat:.4f}, {lng:.4f})", ""
