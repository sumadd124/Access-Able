import React, { useEffect, useRef, useState } from "react";
import { Camera, Crosshair, Loader2, Moon, Shield, Sun, X } from "lucide-react";
import { Coordinates, TimeOfDay } from "../types";

interface UploadFormProps {
  coordinates: Coordinates;
  placeName: string;
  onPlaceNameChange: (name: string) => void;
  isResolvingName: boolean;
  isPickingOnMap: boolean;
  onTogglePickOnMap: () => void;
  onAnalyze: (payload: {
    file: File | null;
    name: string;
    timeOfDay: TimeOfDay;
    lat: number;
    lng: number;
  }) => Promise<void>;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onClearError: () => void;
}

export const UploadForm: React.FC<UploadFormProps> = ({
  coordinates,
  placeName,
  onPlaceNameChange,
  isResolvingName,
  isPickingOnMap,
  onTogglePickOnMap,
  onAnalyze,
  isAnalyzing,
  errorMessage,
  onClearError,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("Day");
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFileSelected = (selected: File | null) => {
    setLocalError(null);
    onClearError();
    if (!selected) return;
    if (!selected.type.startsWith("image/")) {
      setLocalError("Choose a JPEG, PNG, or WebP photo.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setLocalError("Photo must be under 10 MB.");
      return;
    }
    setFile(selected);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelected(e.dataTransfer.files?.[0] ?? null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const trimmedName = placeName.trim();
    if (!trimmedName) {
      setLocalError("Enter a place name or click a spot on the map.");
      return;
    }

    try {
      await onAnalyze({
        file,
        name: trimmedName,
        timeOfDay,
        lat: coordinates.lat,
        lng: coordinates.lng,
      });
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch {
      // Handled via errorMessage prop
    }
  };

  const activeError = localError || errorMessage;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          Log a Place
        </span>
        <div
          className="inline-flex rounded-full border border-hairline p-0.5"
          role="group"
          aria-label="Time of day"
        >
          <button
            type="button"
            onClick={() => setTimeOfDay("Day")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              timeOfDay === "Day"
                ? "bg-forest text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            <Sun className="h-3 w-3" />
            Day
          </button>
          <button
            type="button"
            onClick={() => setTimeOfDay("Night")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              timeOfDay === "Night"
                ? "bg-forest text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            <Moon className="h-3 w-3" />
            Night
          </button>
        </div>
      </div>

      {/* Minimal Photo Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !previewUrl && fileInputRef.current?.click()}
        className={`relative rounded-lg border border-dashed transition ${
          isDragging
            ? "border-forest bg-forest/5"
            : previewUrl
            ? "border-hairline"
            : "cursor-pointer border-hairline bg-surface hover:border-forest/60"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
        />

        {previewUrl ? (
          <div className="relative overflow-hidden rounded-lg">
            <img
              src={previewUrl}
              alt="Selected place preview"
              className="h-36 w-full object-cover"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="absolute right-2 top-2 rounded-full bg-ink/80 p-1 text-paper transition hover:bg-ink"
              aria-label="Remove photo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-4 py-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-paper text-forest">
              <Camera className="h-4 w-4" />
            </div>
            <div className="text-left">
              <p className="text-xs font-medium text-ink">
                Drop a photo or <span className="underline">browse</span>{" "}
                <span className="font-normal text-muted">(optional)</span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                Or just enter a place name below to look it up
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Honest Privacy Notice */}
      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <Shield className="h-3.5 w-3.5 shrink-0 text-forest" />
        EXIF stripped &amp; faces blurred before storage.
      </p>

      {/* Place Name */}
      <div className="relative">
        <input
          type="text"
          value={placeName}
          onChange={(e) => {
            onPlaceNameChange(e.target.value);
            if (localError) setLocalError(null);
          }}
          placeholder={
            isResolvingName
              ? "Looking up address..."
              : "Place name (or click anywhere on map)"
          }
          className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 pr-8 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:outline-none"
        />
        {isResolvingName && (
          <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-forest" />
        )}
      </div>

      {/* Coordinates Row */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-muted">
          {coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)}
        </span>
        <button
          type="button"
          onClick={onTogglePickOnMap}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
            isPickingOnMap
              ? "border-forest bg-forest text-paper"
              : "border-hairline bg-surface text-ink hover:border-forest"
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          {isPickingOnMap ? "Click map..." : "Pick on map"}
        </button>
      </div>

      {activeError && (
        <p
          role="alert"
          className="rounded-lg border border-rose-300 bg-rose-50/70 px-3 py-2 text-xs text-rose-900"
        >
          {activeError}
        </p>
      )}

      <button
        type="submit"
        disabled={isAnalyzing}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-medium text-paper transition hover:bg-forest-hover disabled:cursor-not-allowed disabled:opacity-65"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {file ? "Analyzing photo..." : "Looking up & analyzing..."}
          </>
        ) : (
          "Analyze with Gemini"
        )}
      </button>
    </form>
  );
};
