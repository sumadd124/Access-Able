import { Place, TimeOfDay } from "./types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.message === "string") return data.message;
  } catch {
    // Fallback to status text
  }
  return response.statusText || `Request failed (${response.status})`;
}

export async function fetchPlaces(): Promise<Place[]> {
  const res = await fetch("/api/places");
  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  return res.json();
}

export async function analyzePlacePhoto(params: {
  file: File;
  name: string;
  timeOfDay: TimeOfDay;
  lat: number;
  lng: number;
}): Promise<Place> {
  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("name", params.name);
  formData.append("time_of_day", params.timeOfDay);
  formData.append("lat", String(params.lat));
  formData.append("lng", String(params.lng));

  const res = await fetch("/api/analyze", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  return res.json();
}

export async function analyzePlaceByName(params: {
  placeName: string;
  timeOfDay: TimeOfDay;
  lat?: number;
  lng?: number;
}): Promise<Place> {
  const res = await fetch("/api/analyze-place", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      place_name: params.placeName,
      time_of_day: params.timeOfDay,
      ...(params.lat !== undefined && params.lng !== undefined
        ? { lat: params.lat, lng: params.lng }
        : {}),
    }),
  });

  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  return res.json();
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ name: string; formatted_address: string; lat: number; lng: number }> {
  const res = await fetch(
    `/api/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
  );
  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  return res.json();
}

export async function analyzePlaceTimeOfDay(
  placeId: string,
  timeOfDay: TimeOfDay
): Promise<Place> {
  const res = await fetch(
    `/api/places/${encodeURIComponent(placeId)}/analyze-time-of-day`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ time_of_day: timeOfDay }),
    }
  );

  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  return res.json();
}

export async function verifyPlace(
  placeId: string,
  action: "confirm" | "dispute"
): Promise<Place> {
  const res = await fetch(`/api/places/${encodeURIComponent(placeId)}/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });

  if (!res.ok) {
    throw new ApiError(await parseErrorMessage(res), res.status);
  }
  return res.json();
}
