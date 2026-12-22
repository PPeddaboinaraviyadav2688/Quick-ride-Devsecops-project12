import { useEffect, useRef } from "react";
import L from "leaflet";
import { BENGALURU_CENTER } from "../data/locations";
import type { LocationPoint, NearbyDriver } from "../types";

interface RideMapProps {
  pickup?: LocationPoint | null;
  drop?: LocationPoint | null;
  driverPosition?: { latitude: number; longitude: number } | null;
  nearbyDrivers?: NearbyDriver[];
  selectionMode?: "pickup" | "drop" | null;
  onMapSelect?: (lat: number, lng: number) => void;
}

function makeBadgeIcon(label: string, bg: string, color = "#ffffff", size = 30) {
  return L.divIcon({
    className: "qr-custom-map-pin",
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:999px;
      background:${bg};
      color:${color};
      border:2px solid #ffffff;
      box-shadow:0 3px 8px rgba(0,0,0,0.35);
      display:flex;
      align-items:center;
      justify-content:center;
      font-weight:800;
      font-size:13px;
    ">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function RideMap({
  pickup,
  drop,
  driverPosition,
  nearbyDrivers = [],
  selectionMode = null,
  onMapSelect,
}: RideMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapSelectRef = useRef(onMapSelect);
  onMapSelectRef.current = onMapSelect;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: BENGALURU_CENTER,
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (onMapSelectRef.current) {
        onMapSelectRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    if (pickup) {
      const pt: L.LatLngExpression = [pickup.latitude, pickup.longitude];
      boundsPoints.push(pt);
      L.marker(pt, { icon: makeBadgeIcon("P", "#16a34a") })
        .bindPopup(`<strong>Pickup:</strong> ${pickup.address}`)
        .addTo(group);
    }

    if (drop) {
      const pt: L.LatLngExpression = [drop.latitude, drop.longitude];
      boundsPoints.push(pt);
      L.marker(pt, { icon: makeBadgeIcon("D", "#dc2626") })
        .bindPopup(`<strong>Drop:</strong> ${drop.address}`)
        .addTo(group);
    }

    if (pickup && drop) {
      L.polyline(
        [
          [pickup.latitude, pickup.longitude],
          [drop.latitude, drop.longitude],
        ],
        {
          color: "#111827",
          weight: 4,
          dashArray: "8, 8",
          opacity: 0.8,
        }
      ).addTo(group);
    }

    if (driverPosition) {
      const pt: L.LatLngExpression = [driverPosition.latitude, driverPosition.longitude];
      boundsPoints.push(pt);
      L.marker(pt, { icon: makeBadgeIcon("B", "#facc15", "#111827", 34) })
        .bindPopup("<strong>Your QuickRide Captain</strong>")
        .addTo(group);
    }

    nearbyDrivers.forEach((drv) => {
      const pt: L.LatLngExpression = [drv.latitude, drv.longitude];
      L.marker(pt, { icon: makeBadgeIcon("b", "#111827", "#facc15", 24) })
        .bindPopup(`<strong>${drv.name}</strong><br/>${drv.vehicle_model} (${drv.rating}★)`)
        .addTo(group);
    });

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [45, 45], maxZoom: 15 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [pickup, drop, driverPosition, nearbyDrivers]);

  return (
    <div>
      {selectionMode && (
        <div className="qr-alert qr-alert-info" style={{ marginBottom: "0.6rem", padding: "0.5rem 0.85rem" }}>
          <span>
            Map click mode: Click anywhere on the map to set{" "}
            <strong>{selectionMode === "pickup" ? "Pickup Location" : "Destination"}</strong>.
          </span>
        </div>
      )}
      <div
        ref={containerRef}
        className="qr-map-wrapper"
        data-testid="ride-leaflet-map"
        aria-label="OpenStreetMap ride route map"
      />
    </div>
  );
}
