export type TimeOfDay = "Day" | "Night";

export type AccessibilityStatus = "good" | "warning" | "barrier";
export type SafetyStatus = "good" | "warning" | "risk";

export interface AccessibilityFlag {
  label: string;
  status: AccessibilityStatus;
  detail: string;
}

export interface SafetyFlag {
  label: string;
  status: SafetyStatus;
  detail: string;
}

export interface Place {
  id: string;
  name: string;
  lat: number;
  lng: number;
  time_of_day: TimeOfDay;
  access_score: number;
  safety_score: number;
  accessibility_flags: AccessibilityFlag[];
  safety_flags: SafetyFlag[];
  summary: string;
  confirm_count: number;
  dispute_count: number;
  created_at: string;
  image_preview?: string | null;
}

export type MapFilter = "all" | "step-free" | "well-lit";

export interface Coordinates {
  lat: number;
  lng: number;
}

export function getCombinedScore(place: Pick<Place, "access_score" | "safety_score">): number {
  return Math.round((place.access_score + place.safety_score) / 2);
}

export function getScoreTier(score: number): "emerald" | "amber" | "rose" {
  if (score >= 75) return "emerald";
  if (score >= 45) return "amber";
  return "rose";
}
