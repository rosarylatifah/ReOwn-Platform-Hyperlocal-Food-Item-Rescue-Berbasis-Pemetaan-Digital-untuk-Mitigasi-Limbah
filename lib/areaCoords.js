import {
  DEFAULT_STORE_ANCHOR,
  STORE_RADIUS_LIMIT_M,
  clampToStoreRadius,
  getInitialStorePin,
} from "@/lib/locationPrivacy";
import { getSellerProducts } from "@/lib/productHelper";

const PROFILE_STORAGE_PREFIX = "reown_user_profile:";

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
  if (typeof lat !== "number" || typeof lng !== "number") return true;
  if (Number.isNaN(lat) || Number.isNaN(lng)) return true;

  return (
    Math.abs(lat - DEFAULT_STORE_ANCHOR.lat) < 1e-6 &&
    Math.abs(lng - DEFAULT_STORE_ANCHOR.lng) < 1e-6
  );
}

export function getStoredSellerProfiles() {
  if (typeof window === "undefined") return [];
  const list = [];

  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(PROFILE_STORAGE_PREFIX)) continue;

      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const email = String(
        parsed?.email || parsed?.ownerEmail || key.slice(PROFILE_STORAGE_PREFIX.length)
      )
        .trim()
        .toLowerCase();

      if (
        parsed?.storeName ||
        email ||
        (typeof parsed?.storeLat === "number" && typeof parsed?.storeLng === "number")
      ) {
        list.push({
          ...parsed,
          email,
          storeSlug:
            toStoreSlug(parsed?.storeSlug) ||
            toStoreSlug(parsed?.storeName) ||
            toStoreSlug(email),
        });
      }
    }
  } catch {
    // Abaikan error parse localStorage
  }

  return list;
}

export function findMatchingProfile(profiles, { sellerEmail, storeId, storeSlug, storeName }) {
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
  sellerEmail,
  storeId,
  storeSlug,
  storeName,
  areaName,
  seedKey,
  fallbackCoord,
}) {
  const profiles = getStoredSellerProfiles();
  const matched = findMatchingProfile(profiles, {
    sellerEmail,
    storeId,
    storeSlug,
    storeName,
  });

  const effectiveAddress =
    matched?.storeAddress || matched?.address || areaName || "";
  const areaFallback = getAreaFallbackCoord(effectiveAddress);

  const baseAnchor =
    typeof matched?.storeAnchorLat === "number" &&
    typeof matched?.storeAnchorLng === "number"
      ? { lat: matched.storeAnchorLat, lng: matched.storeAnchorLng }
      : areaFallback;

  if (
    typeof matched?.storeLat === "number" &&
    typeof matched?.storeLng === "number" &&
    !Number.isNaN(matched.storeLat) &&
    !Number.isNaN(matched.storeLng)
  ) {
    return clampToStoreRadius(
      baseAnchor,
      { lat: matched.storeLat, lng: matched.storeLng },
      STORE_RADIUS_LIMIT_M
    );
  }

  if (effectiveAddress) {
    return getInitialStorePin(
      areaFallback,
      seedKey || matched?.storeSlug || matched?.email || toStoreSlug(storeName) || effectiveAddress,
      STORE_RADIUS_LIMIT_M
    );
  }

  if (
    fallbackCoord &&
    typeof fallbackCoord.lat === "number" &&
    typeof fallbackCoord.lng === "number" &&
    !isDefaultCoord(fallbackCoord.lat, fallbackCoord.lng)
  ) {
    return fallbackCoord;
  }

  return DEFAULT_STORE_ANCHOR;
}

export function getSyncedSellerProducts(baseProducts = [], currentUserEmail = "") {
  const profiles = getStoredSellerProfiles();
  const sellerProducts = getSellerProducts();
  const combined = [...baseProducts];

  for (const sp of sellerProducts) {
    if (!combined.some((item) => String(item.id) === String(sp.id))) {
      combined.push(sp);
    }
  }

  const normCurrentEmail = String(currentUserEmail || "").trim().toLowerCase();

  return combined.map((item) => {
    const matched = findMatchingProfile(profiles, {
      sellerEmail: item.sellerEmail,
      storeId: item.storeId,
      storeSlug: item.storeSlug,
      storeName: item.store || item.sellerName,
    });

    const effectiveAddress =
      matched?.storeAddress ||
      matched?.address ||
      item.location ||
      item.storeAddress ||
      item.address ||
      item.area ||
      "";

const hasOwnCoord =
  typeof item.lat === "number" &&
  typeof item.lng === "number" &&
  !Number.isNaN(item.lat) &&
  !Number.isNaN(item.lng);

const coord = hasOwnCoord
  ? { lat: item.lat, lng: item.lng }
  : resolveSellerCoord({
      sellerEmail: item.sellerEmail,
      storeId: item.storeId,
      storeSlug: item.storeSlug,
      storeName: item.store || item.sellerName,
      areaName: effectiveAddress,
      seedKey: item.id || matched?.storeSlug || item.store,
      fallbackCoord: null,
    });

    const ownerEmail = String(item.sellerEmail || item.storeId || "")
      .trim()
      .toLowerCase();
    const isCurrentUserStore =
      Boolean(normCurrentEmail) &&
      (ownerEmail === normCurrentEmail ||
        String(matched?.email || "").trim().toLowerCase() === normCurrentEmail);

    const resolvedStoreName =
      matched?.storeName || item.store || item.sellerName || "Toko Lokal";
    const resolvedSlug =
      matched?.storeSlug ||
      toStoreSlug(item.storeSlug) ||
      toStoreSlug(resolvedStoreName);

    return {
      ...item,
      store: resolvedStoreName,
      sellerName: resolvedStoreName,
      storeSlug: resolvedSlug,
      storeId: resolvedSlug || item.storeId,
      storeBio: matched?.storeBio ?? item.storeBio ?? "",
      location: effectiveAddress,
      lat: coord.lat,
      lng: coord.lng,
      isCurrentUserStore,
    };
  });
}

export default AREA_COORDS;