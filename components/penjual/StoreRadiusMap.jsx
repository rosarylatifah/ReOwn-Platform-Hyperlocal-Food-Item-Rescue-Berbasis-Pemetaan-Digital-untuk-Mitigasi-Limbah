"use client";

import React, { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { STORE_RADIUS_LIMIT_M, clampToStoreRadius } from "@/lib/locationPrivacy";

const anchorIcon =
  typeof window !== "undefined"
    ? new L.DivIcon({
        className: "reown-anchor-pin",
        html: `<div style="width:14px;height:14px;border-radius:50%;background:#1C1917;border:3px solid #FFF7E9;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      })
    : null;

const storePinIcon =
  typeof window !== "undefined"
    ? new L.DivIcon({
        className: "reown-store-pin",
        html: `<div style="display:grid;place-items:center;width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#D85834;border:3px solid #FFF;box-shadow:0 6px 16px rgba(216,88,52,0.45);"><span style="transform:rotate(45deg);width:8px;height:8px;border-radius:50%;background:#FFF;"></span></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        popupAnchor: [0, -28],
      })
    : null;

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (!center?.lat || !center?.lng) return;
    map.setView([center.lat, center.lng], Math.max(map.getZoom(), 15), {
      animate: true,
    });
  }, [center?.lat, center?.lng, map]);
  return null;
}

function MapClickSetter({ onSelectPoint }) {
  useMapEvents({
    click(e) {
      onSelectPoint({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function StoreRadiusMap({
  anchor,
  pin,
  onPinChange,
  radiusMeters = STORE_RADIUS_LIMIT_M,
}) {
  const handleCandidatePoint = (candidate) => {
    const clamped = clampToStoreRadius(anchor, candidate, radiusMeters);
    onPinChange({
      lat: clamped.lat,
      lng: clamped.lng,
      distanceMeters: clamped.distanceMeters,
      clamped: clamped.clamped,
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="h-[280px] w-full">
        <MapContainer
          center={[pin.lat, pin.lng]}
          zoom={15}
          scrollWheelZoom={false}
          style={{ width: "100%", height: "100%", zIndex: 1 }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={pin} />
          <MapClickSetter onSelectPoint={handleCandidatePoint} />

          {/* Batas radius maksimal 500m dari titik acuan alamat asli */}
          <Circle
            center={[anchor.lat, anchor.lng]}
            radius={radiusMeters}
            interactive={false}
            pathOptions={{
              color: "#D85834",
              fillColor: "#D85834",
              fillOpacity: 0.12,
              weight: 1.5,
              dashArray: "5 5",
            }}
          />

          {anchorIcon && (
            <Marker position={[anchor.lat, anchor.lng]} icon={anchorIcon}>
              <Popup>Titik acuan alamat asli (terkunci privasi)</Popup>
            </Marker>
          )}

          {storePinIcon && (
            <Marker
              position={[pin.lat, pin.lng]}
              icon={storePinIcon}
              draggable
              eventHandlers={{
                dragend(e) {
                  const next = e.target.getLatLng();
                  handleCandidatePoint({ lat: next.lat, lng: next.lng });
                },
              }}
            >
              <Popup>
                Titik toko (~{pin.distanceMeters ?? 0} m dari alamat asli)
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
}