import React, { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { Accessibility, Layers, Sparkles } from "lucide-react";
import {
  Coordinates,
  MapFilter,
  Place,
  getCombinedScore,
  getScoreTier,
} from "../types";

interface MapPanelProps {
  places: Place[];
  selectedPlaceId: string | null;
  onSelectPlace: (id: string) => void;
  activeFilter: MapFilter;
  onFilterChange: (filter: MapFilter) => void;
  isPickingOnMap: boolean;
  draftCoords: Coordinates;
  onMapPick: (coords: Coordinates) => void;
}

const PUNE_CENTER: [number, number] = [18.528, 73.862];

const TIER_HEX = {
  emerald: "#059669",
  amber: "#D97706",
  rose: "#E11D48",
};

function createScoreMarkerIcon(
  score: number,
  isSelected: boolean,
  isDimmed: boolean
): L.DivIcon {
  const tier = getScoreTier(score);
  const bg = TIER_HEX[tier];
  const scale = isSelected ? 1.18 : 1;
  const opacity = isDimmed ? 0.35 : 1;
  const ring = isSelected
    ? `box-shadow: 0 0 0 4px rgba(20, 54, 41, 0.28), 0 6px 14px rgba(20, 54, 41, 0.25);`
    : `box-shadow: 0 4px 10px rgba(20, 54, 41, 0.22);`;

  return L.divIcon({
    className: "accessable-pin",
    iconSize: [38, 44],
    iconAnchor: [19, 42],
    popupAnchor: [0, -38],
    html: `
      <div style="
        transform: scale(${scale});
        opacity: ${opacity};
        transition: transform 180ms ease, opacity 180ms ease;
        display: flex;
        flex-direction: column;
        align-items: center;
      ">
        <div style="
          width: 34px;
          height: 34px;
          border-radius: 9999px;
          background: ${bg};
          border: 2.5px solid #FCFBF7;
          color: #FFFFFF;
          font-family: 'JetBrains Mono', monospace;
          font-weight: 700;
          font-size: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          ${ring}
        ">${score}</div>
        <div style="
          width: 0;
          height: 0;
          margin-top: -2px;
          border-left: 6px solid transparent;
          border-right: 6px solid transparent;
          border-top: 8px solid ${bg};
        "></div>
      </div>
    `,
  });
}

function createDraftPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "accessable-pin",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="
        width: 24px;
        height: 24px;
        border-radius: 9999px;
        background: #143629;
        border: 3px solid #FCFBF7;
        box-shadow: 0 0 0 5px rgba(20, 54, 41, 0.25);
      "></div>
    `,
  });
}

function orderByNearestNeighbor(points: Place[]): [number, number][] {
  if (points.length < 2) return [];
  const remaining = [...points];
  const ordered: Place[] = [remaining.shift()!];

  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const dLat = candidate.lat - last.lat;
      const dLng = candidate.lng - last.lng;
      const dist = dLat * dLat + dLng * dLng;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  return ordered.map((p) => [p.lat, p.lng]);
}

const MapClickHandler: React.FC<{
  enabled: boolean;
  onPick: (coords: Coordinates) => void;
}> = ({ enabled, onPick }) => {
  useMapEvents({
    click(e) {
      if (enabled) {
        onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
};

const FlyToSelected: React.FC<{ place: Place | null }> = ({ place }) => {
  const map = useMap();
  useEffect(() => {
    if (!place) return;
    map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 14), {
      duration: 0.65,
    });
  }, [map, place?.id]);
  return null;
};

export const MapPanel: React.FC<MapPanelProps> = ({
  places,
  selectedPlaceId,
  onSelectPlace,
  activeFilter,
  onFilterChange,
  isPickingOnMap,
  draftCoords,
  onMapPick,
}) => {
  const selectedPlace = useMemo(
    () => places.find((p) => p.id === selectedPlaceId) ?? null,
    [places, selectedPlaceId]
  );

  const matchingIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of places) {
      if (activeFilter === "all") set.add(p.id);
      else if (activeFilter === "step-free" && p.access_score >= 70) set.add(p.id);
      else if (activeFilter === "well-lit" && p.safety_score >= 70) set.add(p.id);
    }
    return set;
  }, [places, activeFilter]);

  const routePositions = useMemo(() => {
    if (activeFilter === "all") return [];
    const matching = places
      .filter((p) => matchingIds.has(p.id))
      .sort((a, b) =>
        activeFilter === "step-free"
          ? b.access_score - a.access_score
          : b.safety_score - a.safety_score
      )
      .slice(0, 6);
    return orderByNearestNeighbor(matching);
  }, [places, matchingIds, activeFilter]);

  const draftIcon = useMemo(() => createDraftPinIcon(), []);

  return (
    <div className="relative h-full w-full">
      {/* Floating Filter Pills */}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-[1000] flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-border bg-surface/95 p-1 shadow-[0_4px_16px_rgba(20,54,41,0.12)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => onFilterChange("all")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              activeFilter === "all"
                ? "bg-forest text-paper shadow-sm"
                : "text-ink hover:bg-paper"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            All
            <span className="font-mono text-[10px] opacity-80">
              {places.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange("step-free")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              activeFilter === "step-free"
                ? "bg-forest text-paper shadow-sm"
                : "text-ink hover:bg-paper"
            }`}
          >
            <Accessibility className="h-3.5 w-3.5" />
            Step-Free
            <span className="hidden font-mono text-[10px] opacity-80 sm:inline">
              ≥70
            </span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange("well-lit")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              activeFilter === "well-lit"
                ? "bg-forest text-paper shadow-sm"
                : "text-ink hover:bg-paper"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Well-Lit
            <span className="hidden font-mono text-[10px] opacity-80 sm:inline">
              ≥70
            </span>
          </button>
        </div>

        {/* Picking Mode Banner */}
        {isPickingOnMap && (
          <div className="pointer-events-auto rounded-full border border-forest bg-forest px-3.5 py-1.5 text-xs font-medium text-paper shadow-lg">
            Click anywhere on the map to place your pin
          </div>
        )}
      </div>

      {/* Score Legend */}
      <div className="pointer-events-none absolute bottom-5 left-4 z-[1000] hidden sm:block">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-border bg-surface/95 px-3.5 py-1.5 text-[11px] font-medium text-ink shadow-[0_4px_16px_rgba(20,54,41,0.1)] backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            <span className="font-mono">75+</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
            <span className="font-mono">45–74</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
            <span className="font-mono">&lt;45</span>
          </span>
        </div>
      </div>

      <MapContainer
        center={PUNE_CENTER}
        zoom={13}
        scrollWheelZoom
        className={`h-full w-full ${isPickingOnMap ? "cursor-crosshair" : ""}`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler enabled={isPickingOnMap} onPick={onMapPick} />
        <FlyToSelected place={selectedPlace} />

        {/* Connecting polyline for Step-Free or Well-Lit top-scoring route */}
        {routePositions.length >= 2 && (
          <Polyline
            positions={routePositions}
            pathOptions={{
              color: activeFilter === "step-free" ? "#143629" : "#059669",
              weight: 3.5,
              opacity: 0.8,
              dashArray: "8 8",
            }}
          />
        )}

        {/* Draft coordinate pin when picking */}
        {isPickingOnMap && (
          <Marker
            position={[draftCoords.lat, draftCoords.lng]}
            icon={draftIcon}
          />
        )}

        {/* Place markers */}
        {places.map((place) => {
          const combined = getCombinedScore(place);
          const isSelected = place.id === selectedPlaceId;
          const isDimmed = activeFilter !== "all" && !matchingIds.has(place.id);

          return (
            <Marker
              key={place.id}
              position={[place.lat, place.lng]}
              icon={createScoreMarkerIcon(combined, isSelected, isDimmed)}
              eventHandlers={{
                click: () => onSelectPlace(place.id),
              }}
            >
              <Popup>
                <div className="min-w-[180px] p-0.5">
                  <p className="text-xs font-bold text-ink">{place.name}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted">
                    Access {place.access_score} · Safety {place.safety_score}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-ink/85">
                    {place.summary}
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};
