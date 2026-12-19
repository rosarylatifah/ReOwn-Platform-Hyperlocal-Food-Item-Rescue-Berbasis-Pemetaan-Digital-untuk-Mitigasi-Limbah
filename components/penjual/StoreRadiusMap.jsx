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
import { STORE_RADIUS_LIMIT_M, getInitialStorePin } from "@/lib/locationPrivacy";

const anchorIcon =
  typeof window !== "undefined"
    ? new L.DivIcon({
        className: "reown-anchor-pin",
        html: `<div style="width:16px;height:16px;border-radius:50%;background:#1C1917;border:3px solid #FFF7E9;box-shadow:0 2px 8px rgba(0,0,0,0.4);cursor:grab;"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      })
    : null;

const storePinIcon =
  typeof window !== "undefined"
    ? new L.DivIcon({
        className: "reown-store-pin",
        html: `<div style="display:grid;place-items:center;width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#D85834;border:3px solid #FFF;box-shadow:0 6px 16px rgba(216,88,52,0.45);pointer-events:none;"><span style="transform:rotate(45deg);width:8px;height:8px;border-radius:50%;background:#FFF;"></span></div>`,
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

function MapClickSetter({ onSelectAnchor }) {
  useMapEvents({
    click(e) {
      onSelectAnchor({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

export default function StoreRadiusMap({
  anchor,
  pin,
  onAnchorChange,
  onPinChange,
  radiusMeters = STORE_RADIUS_LIMIT_M,
}) {
  const handleMoveAnchor = (nextAnchor) => {
    onAnchorChange?.(nextAnchor);

    // Setiap titik hitam digeser/diklik, sistem otomatis mengacak ulang pin oren di dalam radius 600m
    const randomizedPin = getInitialStorePin(
      nextAnchor,
      `store-${Date.now()}-${Math.random()}`,
      radiusMeters
    );
    onPinChange?.(randomizedPin);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="h-[280px] w-full">
        <MapContainer
          center={[anchor.lat, anchor.lng]}
          zoom={15}
          scrollWheelZoom={false}
          style={{ width: "100%", height: "100%", zIndex: 1 }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <RecenterMap center={anchor} />
          <MapClickSetter onSelectAnchor={handleMoveAnchor} />

          {/* Batas radius maksimal 600m selalu mengikuti titik hitam */}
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

          {/* Titik hitam: BISA DIGESER / DIKLIK */}
          {anchorIcon && (
            <Marker
              position={[anchor.lat, anchor.lng]}
              icon={anchorIcon}
              draggable
              eventHandlers={{
                dragend(e) {
                  const next = e.target.getLatLng();
                  handleMoveAnchor({ lat: next.lat, lng: next.lng });
                },
              }}
            >
              <Popup>Titik acuan alamat toko (geser untuk pindah area)</Popup>
            </Marker>
          )}

          {/* Pin oren: OTOMATIS ACAK DARI SISTEM (tidak bisa di-drag) */}
          {storePinIcon && (
            <Marker
              position={[pin.lat, pin.lng]}
              icon={storePinIcon}
              interactive={false}
            >
              <Popup>
                Titik toko acak (~{pin.distanceMeters ?? 0} m dari titik hitam)
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
}