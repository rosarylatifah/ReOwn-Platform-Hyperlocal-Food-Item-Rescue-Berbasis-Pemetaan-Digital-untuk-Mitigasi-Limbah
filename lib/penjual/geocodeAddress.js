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

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, {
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
  }

  return { ...safeFallback, source: "fallback" };
}