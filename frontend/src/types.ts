export type TimeOfDay = "Day" | "Night";

export interface TimeOfDayReport {
  available: string[];
  missing: string[];
  summary: string;
}

export interface Place {
  id: string;
  name: string;
  lat: number;
  lng: number;
  time_of_day: TimeOfDay;
  available: string[];
  missing: string[];
  summary: string;
  day_report?: TimeOfDayReport | null;
  night_report?: TimeOfDayReport | null;
  confirm_count: number;
  dispute_count: number;
  created_at: string;
  image_preview?: string | null;
  images?: string[];
}

export type MapFilter = "all" | "step-free" | "well-lit";

export interface Coordinates {
  lat: number;
  lng: number;
}

const STEP_FREE_REGEX =
  /\b(ramp|step-free|step free|lift|elevator|level|dropped curb|curb cut)\b/i;
const WELL_LIT_REGEX = /\b(light|lit|lamp|led|illuminat|bright)\b/i;

export function hasStepFreeFeature(place: Place): boolean {
  return place.available.some((item) => STEP_FREE_REGEX.test(item));
}

export function isWellLit(place: Place): boolean {
  return place.available.some((item) => WELL_LIT_REGEX.test(item));
}

export function getDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lng}`
  )}&travelmode=walking`;
}
