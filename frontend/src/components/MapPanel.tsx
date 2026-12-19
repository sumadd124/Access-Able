import React, { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  Coordinates,
  MapFilter,
  Place,
  getDirectionsUrl,
  hasStepFreeFeature,
  isWellLit,
} from "../types";

interface MapPanelProps {
  places: Place[];
  selectedPlaceId: string | null;
  onSelectPlace: (id: string) => void;
  activeFilter: MapFilter;
  onFilterChange: (filter: MapFilter) => void;
  isPickingOnMap: boolean;
  onCancelPick: () => void;
  droppedPin: Coordinates | null;
  onMapPick: (coords: Coordinates) => void;
}

const PUNE_CENTER: [number, number] = [18.528, 73.862];

function createNeutralMarkerIcon(
  place: Place,
  isSelected: boolean,
  isDimmed: boolean
): L.DivIcon {
  const isDay = place.time_of_day === "Day";
  const hasManyBarriers = place.missing.length > place.available.length;

  const baseColor = isDay ? "#143629" : "#334155";
  const fillColor = hasManyBarriers ? "#F7F5EE" : baseColor;
  const borderColor = hasManyBarriers ? baseColor : "#F7F5EE";
  const dotSize = isSelected ? 22 : 16;
  const opacity = isDimmed ? 0.25 : 1;
  const outerRing = isSelected
    ? `box-shadow: 0 0 0 4px rgba(20, 54, 41, 0.22);`
    : `box-shadow: 0 1px 4px rgba(26, 26, 26, 0.24);`;

  return L.divIcon({
    className: "accessable-pin",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: `
      <div style="
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: ${opacity};
        transition: opacity 160ms ease;
      ">
        <div style="
          width: ${dotSize}px;
          height: ${dotSize}px;
          border-radius: 9999px;
          background: ${fillColor};
          border: 2.5px solid ${borderColor};
          transition: width 160ms ease, height 160ms ease;
          ${outerRing}
        "></div>
      </div>
    `,
  });
}

function createDroppedPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "accessable-pin",
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    popupAnchor: [0, -32],
    html: `
      <div style="display: flex; flex-direction: column; align-items: center;">
        <div style="
          width: 24px;
          height: 24px;
          border-radius: 9999px;
          background: #143629;
          border: 3px solid #F7F5EE;
          box-shadow: 0 0 0 3px rgba(20, 54, 41, 0.28), 0 3px 8px rgba(20, 54, 41, 0.25);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <div style="width: 6px; height: 6px; border-radius: 9999px; background: #F7F5EE;"></div>
        </div>
        <div style="
          width: 0;
          height: 0;
          margin-top: -2px;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 8px solid #143629;
        "></div>
      </div>
    `,
  });
}

const MapClickHandler: React.FC<{
  onPick: (coords: Coordinates) => void;
}> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
};

const FlyToSelected: React.FC<{ place: Place | null }> = ({ place }) => {
  const map = useMap();
  const lastFlewIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!place) return;
    // Only fly when the user explicitly selects a different saved pin;
    // never snap back to Pune when panning/zooming elsewhere.
    if (lastFlewIdRef.current === place.id) return;
    const isInitialMount = lastFlewIdRef.current === null;
    lastFlewIdRef.current = place.id;
    if (isInitialMount) return;

    map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 14), {
      duration: 0.55,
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
  onCancelPick,
  droppedPin,
  onMapPick,
}) => {
  const selectedPlace = useMemo(
    () => places.find((p) => p.id === selectedPlaceId) ?? null,
    [places, selectedPlaceId]
  );

  const matchingIds = useMemo(() => {
    const set = new Set<string>();
    for (const place of places) {
      if (activeFilter === "all") set.add(place.id);
      else if (activeFilter === "step-free" && hasStepFreeFeature(place))
        set.add(place.id);
      else if (activeFilter === "well-lit" && isWellLit(place))
        set.add(place.id);
    }
    return set;
  }, [places, activeFilter]);

  const droppedPinIcon = useMemo(() => createDroppedPinIcon(), []);

  return (
    <div className="relative h-full w-full">
      {/* Floating Filter Pills */}
      <div className="pointer-events-none absolute left-4 right-4 top-4 z-[1000] flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-hairline bg-paper/95 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => onFilterChange("all")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              activeFilter === "all"
                ? "bg-forest text-paper"
                : "text-ink hover:bg-hairline/40"
            }`}
          >
            All ({places.length})
          </button>

          <button
            type="button"
            onClick={() => onFilterChange("step-free")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              activeFilter === "step-free"
                ? "bg-forest text-paper"
                : "text-ink hover:bg-hairline/40"
            }`}
          >
            Has Ramp / Step-Free
          </button>

          <button
            type="button"
            onClick={() => onFilterChange("well-lit")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              activeFilter === "well-lit"
                ? "bg-forest text-paper"
                : "text-ink hover:bg-hairline/40"
            }`}
          >
            Well-Lit
          </button>
        </div>
      </div>

      {/* Top-Center Pick Mode Pill */}
      {isPickingOnMap && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-[1000] -translate-x-1/2 sm:top-4">
          <div className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-forest bg-forest px-3.5 py-1.5 text-xs font-medium text-paper">
            <span>Click anywhere on the map to set location</span>
            <button
              type="button"
              onClick={onCancelPick}
              className="rounded-full border border-paper/35 px-2 py-0.5 text-[11px] font-medium text-paper transition hover:bg-paper/15"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Restrained Legend */}
      <div className="pointer-events-none absolute bottom-5 left-4 z-[1000] hidden sm:block">
        <div className="pointer-events-auto flex items-center gap-4 rounded-full border border-hairline bg-paper/95 px-3.5 py-1.5 text-[11px] font-medium text-ink backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-forest" />
            Day
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            Night
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-slate-700 bg-paper" />
            Barriers noted
          </span>
        </div>
      </div>

      <MapContainer
        center={PUNE_CENTER}
        zoom={13}
        scrollWheelZoom
        className={`h-full w-full ${isPickingOnMap ? "picking-cursor" : ""}`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler onPick={onMapPick} />
        <FlyToSelected place={selectedPlace} />

        {/* Temporary forest-green pin when user clicks anywhere on the map */}
        {droppedPin && (
          <Marker
            position={[droppedPin.lat, droppedPin.lng]}
            icon={droppedPinIcon}
          />
        )}

        {places.map((place) => {
          const isSelected = place.id === selectedPlaceId;
          const isDimmed = activeFilter !== "all" && !matchingIds.has(place.id);

          return (
            <Marker
              key={place.id}
              position={[place.lat, place.lng]}
              icon={createNeutralMarkerIcon(place, isSelected, isDimmed)}
              eventHandlers={{
                click: () => onSelectPlace(place.id),
              }}
            >
              <Popup>
                <div className="min-w-[190px] space-y-1.5 p-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">
                      {place.name}
                    </p>
                    <span className="text-[10px] font-medium text-muted">
                      {place.time_of_day}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted">
                    {place.available.length} available · {place.missing.length}{" "}
                    missing
                  </p>
                  <a
                    href={getDirectionsUrl(place.lat, place.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block pt-0.5 text-[11px] font-medium text-forest underline underline-offset-2"
                  >
                    Get Directions (Step-Free) ↗
                  </a>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};
