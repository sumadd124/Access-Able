import React, { useEffect, useState } from "react";
import { Compass } from "lucide-react";
import { analyzePlacePhoto, fetchPlaces, verifyPlace } from "./api";
import { MapPanel } from "./components/MapPanel";
import { PlaceDetailCard } from "./components/PlaceDetailCard";
import { UploadForm } from "./components/UploadForm";
import { Coordinates, MapFilter, Place, TimeOfDay } from "./types";

const DEFAULT_COORDS: Coordinates = {
  lat: 18.5284,
  lng: 73.8567,
};

export const App: React.FC = () => {
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(true);
  const [activeFilter, setActiveFilter] = useState<MapFilter>("all");

  const [draftCoords, setDraftCoords] = useState<Coordinates>(DEFAULT_COORDS);
  const [isPickingOnMap, setIsPickingOnMap] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPlaces()
      .then((data) => {
        if (!active) return;
        setPlaces(data);
        if (data.length > 0) {
          setSelectedPlaceId(data[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setAnalyzeError(
          err instanceof Error ? err.message : "Failed to load map places."
        );
      })
      .finally(() => {
        if (active) setIsLoadingPlaces(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedPlace =
    places.find((p) => p.id === selectedPlaceId) ?? places[0] ?? null;

  const handleAnalyze = async (payload: {
    file: File;
    name: string;
    timeOfDay: TimeOfDay;
    lat: number;
    lng: number;
  }) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      const created = await analyzePlacePhoto(payload);
      setPlaces((prev) => [created, ...prev]);
      setSelectedPlaceId(created.id);
      setIsPickingOnMap(false);
      setActiveFilter("all");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Photo analysis failed. Please try again.";
      setAnalyzeError(message);
      throw err;
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleVerify = async (
    placeId: string,
    action: "confirm" | "dispute"
  ) => {
    const updated = await verifyPlace(placeId, action);
    setPlaces((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleMapPick = (coords: Coordinates) => {
    setDraftCoords(coords);
    setIsPickingOnMap(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* Left Civic Panel */}
      <aside className="panel-scroll flex w-full shrink-0 flex-col border-b border-border bg-paper lg:h-full lg:w-[400px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
        {/* Brand Header */}
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-paper/95 px-5 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-paper shadow-sm">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-ink">
                AccessAble
              </h1>
              <p className="text-[11px] text-muted">
                Accessibility &amp; Safety Map
              </p>
            </div>
          </div>
          <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] font-medium text-forest">
            Pune
          </span>
        </header>

        {/* Main Left Stack */}
        <div className="flex flex-1 flex-col gap-4 p-4">
          <UploadForm
            coordinates={draftCoords}
            isPickingOnMap={isPickingOnMap}
            onTogglePickOnMap={() => setIsPickingOnMap((prev) => !prev)}
            onAnalyze={handleAnalyze}
            isAnalyzing={isAnalyzing}
            errorMessage={analyzeError}
            onClearError={() => setAnalyzeError(null)}
          />

          <PlaceDetailCard
            place={selectedPlace}
            isLoading={isLoadingPlaces}
            onVerify={handleVerify}
          />
        </div>
      </aside>

      {/* Right Interactive Map */}
      <main className="h-[62vh] min-h-[420px] flex-1 lg:h-full">
        <MapPanel
          places={places}
          selectedPlaceId={selectedPlace?.id ?? null}
          onSelectPlace={(id) => setSelectedPlaceId(id)}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          isPickingOnMap={isPickingOnMap}
          draftCoords={draftCoords}
          onMapPick={handleMapPick}
        />
      </main>
    </div>
  );
};

export default App;
