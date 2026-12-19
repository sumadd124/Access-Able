import React, { useEffect, useRef, useState } from "react";
import {
  analyzePlaceByName,
  analyzePlacePhoto,
  analyzePlaceTimeOfDay,
  fetchPlaces,
  reverseGeocode,
  verifyPlace,
} from "./api";
import { LandingPage } from "./components/LandingPage";
import { MapPanel } from "./components/MapPanel";
import { PlaceDetailCard } from "./components/PlaceDetailCard";
import { UploadForm } from "./components/UploadForm";
import { Coordinates, MapFilter, Place, TimeOfDay } from "./types";

const DEFAULT_COORDS: Coordinates = {
  lat: 18.5284,
  lng: 73.8567,
};

export const App: React.FC = () => {
  const [view, setView] = useState<"landing" | "map">("landing");
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(true);
  const [activeFilter, setActiveFilter] = useState<MapFilter>("all");

  const [draftCoords, setDraftCoords] = useState<Coordinates>(DEFAULT_COORDS);
  const [droppedPin, setDroppedPin] = useState<Coordinates | null>(null);
  const [placeName, setPlaceName] = useState("");
  const [isResolvingName, setIsResolvingName] = useState(false);
  const [isPickingOnMap, setIsPickingOnMap] = useState(false);
  const geocodeReqRef = useRef(0);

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
          err instanceof Error ? err.message : "Failed to load places."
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
    file: File | null;
    name: string;
    timeOfDay: TimeOfDay;
    lat: number;
    lng: number;
  }) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      const created = payload.file
        ? await analyzePlacePhoto({
            file: payload.file,
            name: payload.name,
            timeOfDay: payload.timeOfDay,
            lat: payload.lat,
            lng: payload.lng,
          })
        : await analyzePlaceByName({
            placeName: payload.name,
            timeOfDay: payload.timeOfDay,
            ...(droppedPin
              ? { lat: droppedPin.lat, lng: droppedPin.lng }
              : {}),
          });
      setPlaces((prev) => [created, ...prev]);
      setSelectedPlaceId(created.id);
      setDraftCoords({ lat: created.lat, lng: created.lng });
      setDroppedPin(null);
      setPlaceName("");
      setIsPickingOnMap(false);
      setActiveFilter("all");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Place analysis failed. Please try again.";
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

  const handleAnalyzeTimeOfDay = async (
    placeId: string,
    timeOfDay: TimeOfDay
  ) => {
    const updated = await analyzePlaceTimeOfDay(placeId, timeOfDay);
    setPlaces((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleMapPick = async (coords: Coordinates) => {
    setDraftCoords(coords);
    setDroppedPin(coords);
    setIsPickingOnMap(false);
    setAnalyzeError(null);

    const reqId = ++geocodeReqRef.current;
    setIsResolvingName(true);
    try {
      const resolved = await reverseGeocode(coords.lat, coords.lng);
      if (geocodeReqRef.current === reqId && resolved.name) {
        setPlaceName(resolved.name);
      }
    } catch {
      if (geocodeReqRef.current === reqId) {
        setPlaceName(
          `Pinned Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        );
      }
    } finally {
      if (geocodeReqRef.current === reqId) {
        setIsResolvingName(false);
      }
    }
  };

  const handleOpenMap = () => {
    setView("map");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  if (view === "landing") {
    return <LandingPage onOpenMap={handleOpenMap} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* Left Editorial Panel */}
      <aside className="panel-scroll flex w-full shrink-0 flex-col border-b border-hairline bg-paper lg:h-full lg:w-[400px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <header className="sticky top-0 z-10 flex items-baseline justify-between border-b border-hairline bg-paper/95 px-6 py-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setView("landing")}
            className="text-base font-semibold tracking-tight text-forest transition hover:opacity-80"
          >
            AccessAble
          </button>
          <span className="font-mono text-[11px] text-muted">Pune</span>
        </header>

        <div className="divide-y divide-hairline">
          <div className="px-6 py-6">
            <UploadForm
              coordinates={draftCoords}
              placeName={placeName}
              onPlaceNameChange={setPlaceName}
              isResolvingName={isResolvingName}
              isPickingOnMap={isPickingOnMap}
              onTogglePickOnMap={() => setIsPickingOnMap((prev) => !prev)}
              onAnalyze={handleAnalyze}
              isAnalyzing={isAnalyzing}
              errorMessage={analyzeError}
              onClearError={() => setAnalyzeError(null)}
            />
          </div>

          <div className="px-6 py-6">
            <PlaceDetailCard
              place={selectedPlace}
              isLoading={isLoadingPlaces}
              onVerify={handleVerify}
              onAnalyzeTimeOfDay={handleAnalyzeTimeOfDay}
            />
          </div>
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
          onCancelPick={() => setIsPickingOnMap(false)}
          droppedPin={droppedPin}
          onMapPick={handleMapPick}
        />
      </main>
    </div>
  );
};

export default App;
