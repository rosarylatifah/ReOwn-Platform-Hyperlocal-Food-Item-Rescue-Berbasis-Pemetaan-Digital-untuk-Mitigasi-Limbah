import {
  DEFAULT_STORE_ANCHOR,
  STORE_RADIUS_LIMIT_M,
  getInitialStorePin,
} from "@/lib/locationPrivacy";

export const DEFAULT_COORD = DEFAULT_STORE_ANCHOR;

export const AREA_COORDS = {
  batam: { lat: 1.1186, lng: 104.0484 },
  "batam center": { lat: 1.1298, lng: 104.0531 },
  nagoya: { lat: 1.1456, lng: 104.0128 },
  bengkong: { lat: 1.1582, lng: 104.0274 },
  lubuk_baja: { lat: 1.1421, lng: 103.9985 },
  "lubuk baja": { lat: 1.1421, lng: 103.9985 },
  batu_aji: { lat: 1.0452, lng: 103.9612 },
  "batu aji": { lat: 1.0452, lng: 103.9612 },
  sagulung: { lat: 1.0318, lng: 103.9524 },
  seipanas: { lat: 1.1494, lng: 104.0419 },
  "sei panas": { lat: 1.1494, lng: 104.0419 },
  duriangkang: { lat: 1.0285, lng: 104.0721 },
  nongsa: { lat: 1.1862, lng: 104.0915 },
};

function toCoord(val) {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function toStoreSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getAreaFallbackCoord(areaName) {
  if (!areaName) return DEFAULT_STORE_ANCHOR;
  const normalized = String(areaName).trim().toLowerCase();

  if (AREA_COORDS[normalized]) {
    return AREA_COORDS[normalized];
  }

  for (const [key, coord] of Object.entries(AREA_COORDS)) {
    if (normalized.includes(key)) {
      return coord;
    }
  }

  return DEFAULT_STORE_ANCHOR;
}

export function coordsForArea(areaName) {
  return getAreaFallbackCoord(areaName);
}

export function isDefaultCoord(lat, lng) {
  const nLat = toCoord(lat);
  const nLng = toCoord(lng);
  if (nLat === null || nLng === null) return true;

  return (
    Math.abs(nLat - DEFAULT_STORE_ANCHOR.lat) < 1e-6 &&
    Math.abs(nLng - DEFAULT_STORE_ANCHOR.lng) < 1e-6
  );
}

// Profil toko sekarang disimpan di database, bukan localStorage
export function getStoredSellerProfiles() {
  return [];
}

export function findMatchingProfile(profiles, { sellerEmail, storeId, storeSlug, storeName }) {
  if (!Array.isArray(profiles) || profiles.length === 0) return null;

  const emailCandidates = [sellerEmail, storeId]
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean);

  for (const em of emailCandidates) {
    const byEmail = profiles.find(
      (p) => String(p.email || "").trim().toLowerCase() === em
    );
    if (byEmail) return byEmail;
  }

  const slugCandidates = [
    toStoreSlug(storeSlug),
    storeId && storeId !== "toko" ? toStoreSlug(storeId) : "",
    toStoreSlug(storeName),
  ].filter(Boolean);

  for (const sl of slugCandidates) {
    const bySlug = profiles.find((p) => p.storeSlug === sl);
    if (bySlug) return bySlug;
  }

  return null;
}

export function resolveSellerCoord({
  storeSlug,
  storeName,
  areaName,
  seedKey,
  fallbackCoord,
}) {
  const fLat = toCoord(fallbackCoord?.lat);
  const fLng = toCoord(fallbackCoord?.lng);
  if (fLat !== null && fLng !== null && !isDefaultCoord(fLat, fLng)) {
    return { lat: fLat, lng: fLng };
  }

  const effectiveAddress = areaName || "";
  if (effectiveAddress) {
    const areaFallback = getAreaFallbackCoord(effectiveAddress);
    return getInitialStorePin(
      areaFallback,
      seedKey || toStoreSlug(storeSlug) || toStoreSlug(storeName) || effectiveAddress,
      STORE_RADIUS_LIMIT_M
    );
  }

  return DEFAULT_STORE_ANCHOR;
}

export function getSyncedSellerProducts(baseProducts = [], currentUserEmail = "") {
  const normCurrentEmail = String(currentUserEmail || "").trim().toLowerCase();

  return baseProducts.map((item) => {
    const effectiveAddress =
      item.location ||
      item.storeAddress ||
      item.address ||
      item.area ||
      "";

    const lat = toCoord(item.lat);
    const lng = toCoord(item.lng);
    const coord =
      lat !== null && lng !== null
        ? { lat, lng }
        : getAreaFallbackCoord(effectiveAddress);

    const ownerEmail = String(item.sellerEmail || "").trim().toLowerCase();
    const isCurrentUserStore =
      Boolean(normCurrentEmail) && ownerEmail === normCurrentEmail;

    const resolvedStoreName = item.store || item.sellerName || "Toko Lokal";
    const resolvedSlug =
      toStoreSlug(item.storeSlug) || toStoreSlug(resolvedStoreName);

    return {
      ...item,
      store: resolvedStoreName,
      sellerName: resolvedStoreName,
      storeSlug: resolvedSlug,
      storeBio: item.storeBio ?? "",
      location: effectiveAddress,
      lat: coord.lat,
      lng: coord.lng,
      isCurrentUserStore,
    };
  });
}

export default AREA_COORDS;