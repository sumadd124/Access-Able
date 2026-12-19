import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Moon,
  ShieldAlert,
  Sun,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import {
  AccessibilityFlag,
  Place,
  SafetyFlag,
  getCombinedScore,
  getScoreTier,
} from "../types";
import { ScoreGauge } from "./ScoreGauge";

interface PlaceDetailCardProps {
  place: Place | null;
  isLoading: boolean;
  onVerify: (placeId: string, action: "confirm" | "dispute") => Promise<void>;
}

function getFlagStyle(status: AccessibilityFlag["status"] | SafetyFlag["status"]) {
  if (status === "good") {
    return {
      pill: "border-emerald-200 bg-emerald-50/80 text-emerald-900",
      dot: "bg-emerald-600",
      icon: CheckCircle2,
      iconColor: "text-emerald-700",
      label: "Good",
    };
  }
  if (status === "warning") {
    return {
      pill: "border-amber-200 bg-amber-50/80 text-amber-900",
      dot: "bg-amber-600",
      icon: AlertTriangle,
      iconColor: "text-amber-700",
      label: "Caution",
    };
  }
  return {
    pill: "border-rose-200 bg-rose-50/80 text-rose-900",
    dot: "bg-rose-600",
    icon: ShieldAlert,
    iconColor: "text-rose-700",
    label: status === "barrier" ? "Barrier" : "Risk",
  };
}

export const PlaceDetailCard: React.FC<PlaceDetailCardProps> = ({
  place,
  isLoading,
  onVerify,
}) => {
  const [verifyingAction, setVerifyingAction] = useState<
    "confirm" | "dispute" | null
  >(null);

  if (isLoading) {
    return (
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
        <div className="h-5 w-2/3 animate-pulse rounded bg-border/70" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-border/60" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="h-32 animate-pulse rounded-xl bg-border/50" />
          <div className="h-32 animate-pulse rounded-xl bg-border/50" />
        </div>
      </div>
    );
  }

  if (!place) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 text-center">
        <p className="text-sm font-medium text-ink">Select a pin on the map</p>
        <p className="mt-1 text-xs text-muted">
          Inspect accessibility barriers, lighting conditions, and community verifications.
        </p>
      </div>
    );
  }

  const combined = getCombinedScore(place);
  const tier = getScoreTier(combined);
  const tierBadge =
    tier === "emerald"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : tier === "amber"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : "bg-rose-50 text-rose-800 border-rose-200";

  const handleVerify = async (action: "confirm" | "dispute") => {
    setVerifyingAction(action);
    try {
      await onVerify(place.id, action);
    } finally {
      setVerifyingAction(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_3px_rgba(20,54,41,0.05)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${tierBadge}`}
            >
              Overall {combined}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-paper px-2 py-0.5 text-[11px] font-medium text-muted">
              {place.time_of_day === "Day" ? (
                <Sun className="h-3 w-3 text-amber-600" />
              ) : (
                <Moon className="h-3 w-3 text-forest" />
              )}
              {place.time_of_day}
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-bold leading-snug text-ink">
            {place.name}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-muted">
            <MapPin className="h-3 w-3 shrink-0" />
            {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
          </p>
        </div>
      </div>

      {/* Uploaded Photo Preview (if available) */}
      {place.image_preview && (
        <div className="mt-3 overflow-hidden rounded-xl border border-border">
          <img
            src={place.image_preview}
            alt={place.name}
            className="h-36 w-full object-cover"
          />
        </div>
      )}

      {/* Summary */}
      <p className="mt-3 rounded-xl border border-border/80 bg-white px-3 py-2.5 text-xs leading-relaxed text-ink">
        {place.summary}
      </p>

      {/* Dual Score Gauges */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <ScoreGauge
          label="Access Score"
          score={place.access_score}
          subtitle={place.access_score >= 70 ? "Step-Free" : undefined}
        />
        <ScoreGauge
          label="Safety Score"
          score={place.safety_score}
          subtitle={place.safety_score >= 70 ? "Well-Lit" : undefined}
        />
      </div>

      {/* Accessibility Flags */}
      <div className="mt-4">
        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
          Accessibility Flags
        </h4>
        <div className="space-y-1.5">
          {place.accessibility_flags.map((flag, idx) => {
            const style = getFlagStyle(flag.status);
            const Icon = style.icon;
            return (
              <div
                key={`${flag.label}-${idx}`}
                className={`rounded-xl border px-2.5 py-2 ${style.pill}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${style.iconColor}`} />
                    {flag.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wide opacity-80">
                    {style.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug opacity-90">
                  {flag.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Safety Flags */}
      <div className="mt-4">
        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
          Safety &amp; Visibility Flags
        </h4>
        <div className="space-y-1.5">
          {place.safety_flags.map((flag, idx) => {
            const style = getFlagStyle(flag.status);
            const Icon = style.icon;
            return (
              <div
                key={`${flag.label}-${idx}`}
                className={`rounded-xl border px-2.5 py-2 ${style.pill}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${style.iconColor}`} />
                    {flag.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wide opacity-80">
                    {style.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug opacity-90">
                  {flag.detail}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Community Verification */}
      <div className="mt-4 border-t border-border pt-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Community Verification
          </span>
          <span className="font-mono text-[11px] text-muted">
            {place.confirm_count + place.dispute_count} votes
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={verifyingAction !== null}
            onClick={() => handleVerify("confirm")}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-60"
          >
            <ThumbsUp className="h-3.5 w-3.5 text-emerald-700" />
            Confirm
            <span className="ml-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] text-emerald-900">
              {place.confirm_count}
            </span>
          </button>
          <button
            type="button"
            disabled={verifyingAction !== null}
            onClick={() => handleVerify("dispute")}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-900 transition hover:bg-rose-50 disabled:opacity-60"
          >
            <ThumbsDown className="h-3.5 w-3.5 text-rose-700" />
            Dispute
            <span className="ml-0.5 rounded-md bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] text-rose-900">
              {place.dispute_count}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
