import React, { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { TimeOfDay } from "../types";

interface LightboxModalProps {
  images: string[];
  activeIndex: number;
  placeName: string;
  timeOfDay: TimeOfDay;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  images,
  activeIndex,
  placeName,
  timeOfDay,
  onChangeIndex,
  onClose,
}) => {
  const total = images.length;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && total > 1) {
        onChangeIndex((activeIndex - 1 + total) % total);
      } else if (e.key === "ArrowRight" && total > 1) {
        onChangeIndex((activeIndex + 1) % total);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, total, onChangeIndex, onClose]);

  if (total === 0) return null;

  const currentImage = images[activeIndex] ?? images[0];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChangeIndex((activeIndex - 1 + total) % total);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChangeIndex((activeIndex + 1) % total);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${placeName} photos`}
      onClick={onClose}
      className="fixed inset-0 z-[2000] flex flex-col bg-ink/90 p-4 backdrop-blur-sm sm:p-6"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 pb-3 text-paper"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{placeName}</p>
          <p className="text-xs text-paper/70">{timeOfDay} check</p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-paper/80">
            {activeIndex + 1} / {total}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-paper/20 text-paper transition hover:bg-paper/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Slide Area */}
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 items-center justify-center">
        {total > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous photo"
            className="absolute left-0 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-paper/25 bg-ink/70 text-paper transition hover:bg-ink sm:left-2"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          src={currentImage}
          alt={`${placeName} photo ${activeIndex + 1} of ${total}`}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[80vh] max-w-full rounded-lg border border-paper/15 object-contain"
        />

        {total > 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next photo"
            className="absolute right-0 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-paper/25 bg-ink/70 text-paper transition hover:bg-ink sm:right-2"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
};
