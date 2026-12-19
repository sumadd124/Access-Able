import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Crosshair,
  Loader2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Coordinates, TimeOfDay } from "../types";

interface UploadFormProps {
  coordinates: Coordinates;
  isPickingOnMap: boolean;
  onTogglePickOnMap: () => void;
  onAnalyze: (payload: {
    file: File;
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
  isPickingOnMap,
  onTogglePickOnMap,
  onAnalyze,
  isAnalyzing,
  errorMessage,
  onClearError,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [name, setName] = useState("");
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
      setLocalError("Please choose a JPEG, PNG, or WebP photo.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setLocalError("Image must be smaller than 10 MB.");
      return;
    }
    setFile(selected);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleFileSelected(dropped);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    if (!file) {
      setLocalError("Upload a photo of an entrance, lane, path, or washroom.");
      return;
    }
    const trimmedName = name.trim();
    if (!trimmedName) {
      setLocalError("Enter a place name before analyzing.");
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
      setName("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch {
      // Error surfaced via errorMessage prop
    }
  };

  const activeError = localError || errorMessage;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_3px_rgba(20,54,41,0.05)]"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Add Place Audit
        </h2>
        <div
          className="inline-flex rounded-full border border-border bg-paper p-0.5"
          role="group"
          aria-label="Time of day"
        >
          <button
            type="button"
            onClick={() => setTimeOfDay("Day")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              timeOfDay === "Day"
                ? "bg-forest text-paper shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            Day
          </button>
          <button
            type="button"
            onClick={() => setTimeOfDay("Night")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              timeOfDay === "Night"
                ? "bg-forest text-paper shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            Night
          </button>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !previewUrl && fileInputRef.current?.click()}
        className={`relative rounded-xl border border-dashed transition ${
          isDragging
            ? "border-forest bg-forest/5"
            : previewUrl
            ? "border-border bg-white"
            : "cursor-pointer border-[#CFC9B9] bg-white hover:border-forest/60 hover:bg-paper/40"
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
          <div className="relative overflow-hidden rounded-xl">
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
              className="absolute right-2 top-2 rounded-full bg-ink/80 p-1.5 text-white backdrop-blur-sm transition hover:bg-ink"
              aria-label="Remove photo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="absolute bottom-2 left-2 rounded-md bg-ink/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              {file?.name}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-4 py-5 text-center">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-paper text-forest">
              <Camera className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xs font-medium text-ink">
              Drop a photo or <span className="underline decoration-forest/50">browse</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              Entrance, sidewalk, ramp, lane, or washroom
            </p>
          </div>
        )}
      </div>

      {/* Privacy Notice Badge */}
      <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-border/80 bg-paper/70 px-2.5 py-1.5 text-[11px] text-muted">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-forest" />
        <span>Faces &amp; number plates are blurred before storage.</span>
      </div>

      {/* Place Name & Coordinates */}
      <div className="mt-3 space-y-2">
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (localError) setLocalError(null);
          }}
          placeholder="Place name (e.g., Deccan Gymkhana Bus Stop)"
          className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
        />

        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-2">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted">
              Pin Coordinates
            </p>
            <p className="truncate font-mono text-xs text-ink">
              {coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)}
            </p>
          </div>
          <button
            type="button"
            onClick={onTogglePickOnMap}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              isPickingOnMap
                ? "border-forest bg-forest text-paper"
                : "border-border bg-paper text-ink hover:border-forest/50"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {isPickingOnMap ? "Click Map..." : "Pick on Map"}
          </button>
        </div>
      </div>

      {/* Error Message */}
      {activeError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p className="leading-relaxed">{activeError}</p>
        </div>
      )}

      {/* Submit CTA */}
      <button
        type="submit"
        disabled={isAnalyzing}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-paper shadow-sm transition hover:bg-forest-hover disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Analyzing with Gemini...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            Analyze with Gemini
          </>
        )}
      </button>

      {/* Loading Skeleton Hint */}
      {isAnalyzing && (
        <div className="mt-3 space-y-2 rounded-xl border border-border bg-white p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-muted">
            <span>Evaluating ramps, lighting &amp; sightlines...</span>
            <span className="font-mono text-forest">gemini-2.5-flash</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-paper">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-forest/70" />
          </div>
        </div>
      )}
    </form>
  );
};
