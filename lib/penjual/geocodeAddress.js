import { DEFAULT_STORE_ANCHOR } from "@/lib/locationPrivacy";

export async function geocodeAddressToCoord(address, fallbackCoord = null) {
  const query = String(address || "").trim();
  const safeFallback =
    fallbackCoord &&
    typeof fallbackCoord.lat === "number" &&
    typeof fallbackCoord.lng === "number"
      ? { lat: Number(fallbackCoord.lat), lng: Number(fallbackCoord.lng) }
      : { lat: DEFAULT_STORE_ANCHOR.lat, lng: DEFAULT_STORE_ANCHOR.lng };

  if (!query || typeof window === "undefined") {
    return { ...safeFallback, source: "fallback" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { ...safeFallback, source: "fallback" };
    }
    const data = await res.json();
    if (Array.isArray(data) && data[0]?.lat && data[0]?.lon) {
      return {
        lat: Number(data[0].lat),
        lng: Number(data[0].lon),
        displayName: data[0].display_name || query,
        source: "geocoded",
      };
    }
  } catch {
    // Fallback ke koordinat acuan yang tersedia jika gagal fetch
  } finally {
    clearTimeout(timeout);
  }

  return { ...safeFallback, source: "fallback" };
}

export async function reverseGeocodeCoord(lat, lng) {
  if (typeof lat !== "number" || typeof lng !== "number" || typeof window === "undefined") {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=17&addressdetails=1`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "Accept-Language": "id",
      },
    });
    if (!res.ok) return null;

    const data = await res.json();
    const addr = data?.address || {};
    const parts = [
      addr.road || addr.pedestrian || addr.neighbourhood,
      addr.suburb || addr.village || addr.kelurahan,
      addr.city_district || addr.district || addr.kecamatan,
      addr.city || addr.town || addr.regency || "Batam",
    ].filter(Boolean);

    if (parts.length > 0) {
      return [...new Set(parts)].join(", ");
    }
    return data?.display_name || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}