import { approxLocation, PRIVACY_RADIUS_M } from "@/lib/locationPrivacy";
import {
  DEFAULT_COORD,
  coordsForArea,
  isDefaultCoord,
  getStoredSellerProfiles,
  findMatchingProfile,
  toStoreSlug,
} from "@/lib/areaCoords";

export { toStoreSlug };

export const MERGE_M = PRIVACY_RADIUS_M / 2;
export const AREA_STYLE = {
  color: "#9CA3AF",
  fillColor: "#9CA3AF",
  fillOpacity: 0.2,
  opacity: 0.55,
  weight: 1,
};

const metersBetween = (aLat, aLng, bLat, bLng) =>
  Math.hypot(
    (aLat - bLat) * 111320,
    (aLng - bLng) * 111320 * Math.cos((aLat * Math.PI) / 180)
  );

function enrichWithSellerAccount(item, sellerProfiles) {
  const matched = findMatchingProfile(sellerProfiles, {
    sellerEmail: item.sellerEmail,
    storeId: item.storeId,
    storeSlug: item.storeSlug,
    storeName: item.store || item.sellerName,
  });

  const fallbackSlug =
    toStoreSlug(item.storeSlug) ||
    (item.storeId && item.storeId !== "toko" ? toStoreSlug(item.storeId) : "") ||
    toStoreSlug(item.store || item.sellerName) ||
    "toko-umum";

  if (!matched) {
    return {
      ...item,
      storeSlug: fallbackSlug,
    };
  }

  const resolvedSlug =
    matched.storeSlug || toStoreSlug(matched.storeName) || toStoreSlug(matched.email) || fallbackSlug;

  const hasProfileCoord =
    typeof matched.storeLat === "number" &&
    typeof matched.storeLng === "number" &&
    !Number.isNaN(matched.storeLat) &&
    !Number.isNaN(matched.storeLng);

  return {
    ...item,
    storeId: resolvedSlug,
    storeSlug: resolvedSlug,
    store: matched.storeName || item.store || item.sellerName,
    sellerName: matched.storeName || item.sellerName || item.store,
    storeBio: matched.storeBio ?? item.storeBio ?? "",
    location:
      matched.storeAddress ||
      matched.address ||
      item.location ||
      item.storeAddress ||
      item.address ||
      "",
    lat: hasProfileCoord ? matched.storeLat : item.lat,
    lng: hasProfileCoord ? matched.storeLng : item.lng,
  };
}

export function groupByLocation(products = []) {
  const clusters = [];
  const sellerProfiles = getStoredSellerProfiles();

  products.forEach((rawItem) => {
    const item = enrichWithSellerAccount(rawItem, sellerProfiles);

    const hasRealCoord =
      typeof item.lat === "number" &&
      typeof item.lng === "number" &&
      !Number.isNaN(item.lat) &&
      !Number.isNaN(item.lng) &&
      !isDefaultCoord(item.lat, item.lng);

    const areaCoord = coordsForArea(
      item.location || item.storeAddress || item.address || item.area
    );

    const base = hasRealCoord ? { lat: item.lat, lng: item.lng } : areaCoord || DEFAULT_COORD;

    const realStore =
      item.storeSlug ||
      (item.storeId && item.storeId !== "toko"
        ? item.storeId
        : item.store || item.sellerName || item.id);

    const a = approxLocation({ ...item, ...base, storeId: realStore });
    const c = clusters.find(
      (x) => metersBetween(x.lat, x.lng, a.lat, a.lng) <= MERGE_M
    );

    if (c) {
      c.pts.push(a);
      c.items.push(item);
      c.lat = c.pts.reduce((s, q) => s + q.lat, 0) / c.pts.length;
      c.lng = c.pts.reduce((s, q) => s + q.lng, 0) / c.pts.length;
    } else {
      clusters.push({ lat: a.lat, lng: a.lng, pts: [a], items: [item] });
    }
  });

  return clusters.map((c) => ({ ...c, radius: PRIVACY_RADIUS_M }));
}