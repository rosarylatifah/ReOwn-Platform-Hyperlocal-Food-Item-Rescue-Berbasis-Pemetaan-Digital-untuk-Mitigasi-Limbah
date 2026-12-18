// Utilitas koordinat, jarak, dan batas radius privasi untuk Pembeli & Penjual

export const PRIVACY_RADIUS_M = 600;
export const STORE_RADIUS_LIMIT_M = 600;
export const DEFAULT_STORE_ANCHOR = {
  lat: 1.1186,
  lng: 104.0487,
  label: "Batam, Indonesia",
};

const hash = (s) => {
  let h = 2166136261;
  for (const c of String(s)) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const rand = (seed) => {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const toRad = (deg) => (deg * Math.PI) / 180;

export function offsetLatLng(origin, distanceM, angleRad) {
  const lat = Number(origin?.lat);
  const lng = Number(origin?.lng);
  const dLat = (distanceM * Math.cos(angleRad)) / 111320;
  const cosLat = Math.max(Math.cos(toRad(lat)), 0.01);
  const dLng = (distanceM * Math.sin(angleRad)) / (111320 * cosLat);
  return {
    lat: lat + dLat,
    lng: lng + dLng,
  };
}

export function distanceBetweenMeters(a, b) {
  if (!a || !b) return 0;
  const R = 6371000;
  const dLat = toRad(Number(b.lat) - Number(a.lat));
  const dLng = toRad(Number(b.lng) - Number(a.lng));
  const lat1 = toRad(Number(a.lat));
  const lat2 = toRad(Number(b.lat));

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Mengunci titik agar selalu berada di dalam radius maksimal (default 600m) dari titik hitam
export function clampToStoreRadius(anchor, candidate, maxMeters = STORE_RADIUS_LIMIT_M) {
  if (!anchor || !candidate) return anchor;
  const dist = distanceBetweenMeters(anchor, candidate);
  if (dist <= maxMeters || dist === 0) {
    return {
      lat: Number(candidate.lat),
      lng: Number(candidate.lng),
      clamped: false,
      distanceMeters: Math.round(dist),
    };
  }

  const ratio = maxMeters / dist;
  const clampedPoint = {
    lat: Number(anchor.lat) + (Number(candidate.lat) - Number(anchor.lat)) * ratio,
    lng: Number(anchor.lng) + (Number(candidate.lng) - Number(anchor.lng)) * ratio,
  };

  return {
    ...clampedPoint,
    clamped: true,
    distanceMeters: Math.round(maxMeters),
  };
}

// Titik oren otomatis acak di area sekitar +-600m (antara 180m - 600m) dari titik hitam
export function getInitialStorePin(anchor, seedKey = "store", maxMeters = STORE_RADIUS_LIMIT_M) {
  const safeAnchor = anchor?.lat && anchor?.lng ? anchor : DEFAULT_STORE_ANCHOR;
  const seed = hash(seedKey);
  const angle = rand(seed) * 2 * Math.PI;
  const minDist = Math.min(180, maxMeters * 0.3);
  const dist = minDist + Math.sqrt(rand(seed + 1)) * Math.max(0, maxMeters - minDist);
  const shifted = offsetLatLng(safeAnchor, dist, angle);

  return {
    ...shifted,
    distanceMeters: Math.round(distanceBetweenMeters(safeAnchor, shifted)),
    clamped: false,
  };
}

// Titik tampil perkiraan untuk pembeli (tetap dipertahankan untuk katalog & peta pembeli)
export function approxLocation(item, radius = PRIVACY_RADIUS_M) {
  const seed = hash(item.storeId ?? item.sellerId ?? item.store ?? item.sellerName ?? item.id);
  const angle = rand(seed) * 2 * Math.PI;
  const dist = Math.sqrt(rand(seed + 1)) * (radius / 2);
  const shifted = offsetLatLng(item, dist, angle);
  return { ...shifted, radius };
}

// "Jl. Ahmad Yani, Batam Centre" -> "Batam Centre"
export function areaOf(address = "") {
  const parts = String(address).split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Batam";
}