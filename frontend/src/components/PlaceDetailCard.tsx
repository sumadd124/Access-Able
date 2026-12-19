import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Images,
  Loader2,
  Moon,
  Sun,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { Place, TimeOfDay, getDirectionsUrl } from "../types";
import { LightboxModal } from "./LightboxModal";

interface PlaceDetailCardProps {
  place: Place | null;
  isLoading: boolean;
  onVerify: (placeId: string, action: "confirm" | "dispute") => Promise<void>;
  onAnalyzeTimeOfDay: (
    placeId: string,
    timeOfDay: TimeOfDay
  ) => Promise<void>;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(0, 10);
}

export const PlaceDetailCard: React.FC<PlaceDetailCardProps> = ({
  place,
  isLoading,
  onVerify,
  onAnalyzeTimeOfDay,
}) => {
  const [verifyingAction, setVerifyingAction] = useState<
    "confirm" | "dispute" | null
  >(null);
  const [activeTab, setActiveTab] = useState<TimeOfDay>("Day");
  const [loadingTab, setLoadingTab] = useState<TimeOfDay | null>(null);
  const [tabError, setTabError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (place) {
      setActiveTab(place.time_of_day);
      setLoadingTab(null);
      setTabError(null);
      setLightboxIndex(null);
    }
  }, [place?.id]);

  if (isLoading) {
    return (
      <div className="space-y-4 py-2">
        <div className="h-5 w-2/3 animate-pulse rounded bg-hairline/70" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-hairline/50" />
        <div className="space-y-2 pt-3">
          <div className="h-3 w-full animate-pulse rounded bg-hairline/50" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-hairline/50" />
          <div className="h-3 w-4/6 animate-pulse rounded bg-hairline/50" />
        </div>
      </div>
    );
  }

  if (!place) {
    return (
      <div className="py-6">
        <p className="text-sm font-medium text-ink">No location selected</p>
        <p className="mt-1 text-xs text-muted">
          Select a pin on the map to review observed features and barriers.
        </p>
      </div>
    );
  }

  const gallery =
    place.images && place.images.length > 0
      ? place.images
      : place.image_preview
      ? [place.image_preview]
      : [];

  const cachedReport =
    activeTab === "Day"
      ? place.day_report ??
        (place.time_of_day === "Day"
          ? {
              available: place.available,
              missing: place.missing,
              summary: place.summary,
            }
          : null)
      : place.night_report ??
        (place.time_of_day === "Night"
          ? {
              available: place.available,
              missing: place.missing,
              summary: place.summary,
            }
          : null);

  const handleTabSwitch = async (target: TimeOfDay) => {
    setActiveTab(target);
    setTabError(null);

    const hasCached =
      target === "Day"
        ? Boolean(place.day_report || place.time_of_day === "Day")
        : Boolean(place.night_report || place.time_of_day === "Night");

    if (hasCached) return;

    setLoadingTab(target);
    try {
      await onAnalyzeTimeOfDay(place.id, target);
    } catch (err) {
      setTabError(
        err instanceof Error
          ? err.message
          : `Could not generate ${target} check.`
      );
    } finally {
      setLoadingTab(null);
    }
  };

  const handleVerify = async (action: "confirm" | "dispute") => {
    setVerifyingAction(action);
    try {
      await onVerify(place.id, action);
    } finally {
      setVerifyingAction(null);
    }
  };

  const isGeneratingTab = loadingTab === activeTab && !cachedReport;

  return (
    <section className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Segmented Day check | Night check Pill Toggle */}
          <div
            role="tablist"
            aria-label="Time of day report"
            className="inline-flex rounded-full border border-hairline p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "Day"}
              onClick={() => handleTabSwitch("Day")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                activeTab === "Day"
                  ? "bg-forest text-paper"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Sun className="h-3 w-3" />
              Day check
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "Night"}
              onClick={() => handleTabSwitch("Night")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                activeTab === "Night"
                  ? "bg-forest text-paper"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Moon className="h-3 w-3" />
              Night check
            </button>
          </div>

          <span className="font-mono text-[11px] text-muted">
            {formatTimestamp(place.created_at)}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-ink">
          {place.name}
        </h2>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-muted">
            {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
          </span>
          <a
            href={getDirectionsUrl(place.lat, place.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-forest underline decoration-forest/40 underline-offset-4 hover:decoration-forest"
          >
            Get Directions (Step-Free)
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Clickable Location Photo with Slideshow Trigger */}
      {gallery.length > 0 && (
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="group relative block w-full overflow-hidden rounded-lg border border-hairline text-left focus:outline-none focus:ring-2 focus:ring-forest/40"
        >
          <img
            src={gallery[0]}
            alt={place.name}
            className="h-44 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-ink/0 transition group-hover:bg-ink/30">
            <span className="rounded-full bg-paper/95 px-3 py-1 text-xs font-medium text-ink opacity-0 transition group-hover:opacity-100">
              {gallery.length > 1
                ? `View ${gallery.length} photos`
                : "View photo"}
            </span>
          </div>
          {gallery.length > 1 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-ink/75 px-2 py-0.5 font-mono text-[11px] text-paper">
              <Images className="h-3 w-3" />1 / {gallery.length}
            </span>
          )}
        </button>
      )}

      {/* Report Content (or On-Demand Loading State) */}
      {isGeneratingTab ? (
        <div className="flex items-center gap-2.5 rounded-lg border border-hairline bg-surface px-4 py-5 text-xs text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-forest" />
          <span>Generating {activeTab.toLowerCase()} check with Gemini...</span>
        </div>
      ) : tabError && !cachedReport ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50/70 px-3 py-2.5 text-xs text-rose-900"
        >
          {tabError}
        </div>
      ) : cachedReport ? (
        <>
          <p className="text-sm leading-relaxed text-ink/90">
            {cachedReport.summary}
          </p>

          {/* Available List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-forest">
              Available
            </h3>
            {cachedReport.available.length > 0 ? (
              <ul className="space-y-2">
                {cachedReport.available.map((item, idx) => (
                  <li
                    key={`avail-${idx}`}
                    className="flex items-start gap-2.5 text-sm leading-snug text-ink"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No verified features noted.</p>
            )}
          </div>

          {/* Missing List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Missing
            </h3>
            {cachedReport.missing.length > 0 ? (
              <ul className="space-y-2">
                {cachedReport.missing.map((item, idx) => (
                  <li
                    key={`miss-${idx}`}
                    className="flex items-start gap-2.5 text-sm leading-snug text-ink/85"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full border border-ink/50 bg-transparent"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No major barriers reported.</p>
            )}
          </div>
        </>
      ) : null}

      {/* Community Verify */}
      <div className="border-t border-hairline pt-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={verifyingAction !== null}
            onClick={() => handleVerify("confirm")}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-hairline bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-forest hover:text-forest disabled:opacity-60"
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            Confirm
            <span className="font-mono text-muted">{place.confirm_count}</span>
          </button>
          <button
            type="button"
            disabled={verifyingAction !== null}
            onClick={() => handleVerify("dispute")}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-hairline bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-ink disabled:opacity-60"
          >
            <ThumbsDown className="h-3.5 w-3.5" />
            Dispute
            <span className="font-mono text-muted">{place.dispute_count}</span>
          </button>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxIndex !== null && gallery.length > 0 && (
        <LightboxModal
          images={gallery}
          activeIndex={lightboxIndex}
          placeName={place.name}
          timeOfDay={activeTab}
          onChangeIndex={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </section>
  );
};
