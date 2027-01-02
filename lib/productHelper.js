import {
  DEFAULT_STORE_ANCHOR,
  STORE_RADIUS_LIMIT_M,
  clampToStoreRadius,
  getInitialStorePin,
} from "@/lib/locationPrivacy";
import { applyExpiryRules, isExpired } from "@/lib/pembeli/productExpiry";
import { applySchedule } from "@/lib/pembeli/productSchedule";

export const SELLER_PRODUCTS_KEY = "reown:seller-products:v1";
const LEGACY_SELLER_KEY = "reown_seller_products";
export const PRODUCTS_UPDATED_EVENT = "reown:products-updated";
const PROFILE_PREFIX = "reown_user_profile:";

const FALLBACK_AREA_COORDS = {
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

function resolveAreaCoord(areaName) {
  if (!areaName) return DEFAULT_STORE_ANCHOR;
  const normalized = String(areaName).trim().toLowerCase();
  if (FALLBACK_AREA_COORDS[normalized]) return FALLBACK_AREA_COORDS[normalized];
  for (const [key, coord] of Object.entries(FALLBACK_AREA_COORDS)) {
    if (normalized.includes(key)) return coord;
  }
  return DEFAULT_STORE_ANCHOR;
}

function toSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function notifyProductsUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PRODUCTS_UPDATED_EVENT));
}

export function normalizeProductItem(item, now = Date.now()) {
  if (!item) return item;
  const withExpiry = applyExpiryRules(item, now);
  return applySchedule(withExpiry);
}

function getAllSellerProfilesList() {
  if (typeof window === "undefined") return [];
  const list = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PROFILE_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const email = String(
        parsed?.email || parsed?.ownerEmail || key.slice(PROFILE_PREFIX.length)
      )
        .trim()
        .toLowerCase();
      if (email || parsed?.storeName) {
        list.push({
          ...parsed,
          email,
          storeSlug:
            toSlug(parsed?.storeSlug) ||
            toSlug(parsed?.storeName) ||
            toSlug(email),
        });
      }
    }
  } catch (e) {
    console.error("Gagal membaca profil toko:", e);
  }
  return list;
}

function findMatchingSellerProfile(product, profileList) {
  const candidates = [
    String(product?.storeId || "").trim().toLowerCase(),
    String(product?.sellerEmail || "").trim().toLowerCase(),
  ].filter(Boolean);

  for (const email of candidates) {
    const byEmail = profileList.find(
      (p) => String(p.email || "").trim().toLowerCase() === email
    );
    if (byEmail) return byEmail;
  }

  const prodSlug =
    toSlug(product?.storeSlug) ||
    (product?.storeId && product.storeId !== "toko"
      ? toSlug(product.storeId)
      : "") ||
    toSlug(product?.store || product?.sellerName);

  if (prodSlug) {
    const bySlug = profileList.find((p) => p.storeSlug === prodSlug);
    if (bySlug) return bySlug;
  }

  return null;
}

function syncProductWithSellerProfile(product, profileList) {
  const sellerProfile = findMatchingSellerProfile(product, profileList);

  if (!sellerProfile) {
    const areaCoord = resolveAreaCoord(
      product?.location || product?.storeAddress || product?.address || ""
    );
    if (
      typeof product?.lat === "number" &&
      typeof product?.lng === "number" &&
      !Number.isNaN(product.lat) &&
      !Number.isNaN(product.lng)
    ) {
      return product;
    }
    return { ...product, lat: areaCoord.lat, lng: areaCoord.lng };
  }

  const anchor =
    typeof sellerProfile.storeAnchorLat === "number" &&
    typeof sellerProfile.storeAnchorLng === "number"
      ? { lat: sellerProfile.storeAnchorLat, lng: sellerProfile.storeAnchorLng }
      : resolveAreaCoord(
          sellerProfile.storeAddress || sellerProfile.address || product.location || ""
        );

  let resolvedCoord;
  if (
    typeof sellerProfile.storeLat === "number" &&
    typeof sellerProfile.storeLng === "number" &&
    !Number.isNaN(sellerProfile.storeLat) &&
    !Number.isNaN(sellerProfile.storeLng)
  ) {
    resolvedCoord = clampToStoreRadius(
      anchor,
      { lat: sellerProfile.storeLat, lng: sellerProfile.storeLng },
      STORE_RADIUS_LIMIT_M
    );
  } else if (
    typeof product.lat === "number" &&
    typeof product.lng === "number" &&
    !Number.isNaN(product.lat) &&
    !Number.isNaN(product.lng)
  ) {
    resolvedCoord = clampToStoreRadius(
      anchor,
      { lat: product.lat, lng: product.lng },
      STORE_RADIUS_LIMIT_M
    );
  } else {
    resolvedCoord = getInitialStorePin(
      anchor,
      sellerProfile.email || sellerProfile.storeSlug || product.id || "seller",
      STORE_RADIUS_LIMIT_M
    );
  }

  const storeName = sellerProfile.storeName || product.store || product.sellerName;

  return {
    ...product,
    store: storeName,
    sellerName: storeName,
    storeSlug: sellerProfile.storeSlug || product.storeSlug,
    storeBio: sellerProfile.storeBio ?? product.storeBio ?? "",
    location:
      sellerProfile.storeAddress ||
      sellerProfile.address ||
      product.location ||
      "",
    lat: resolvedCoord.lat,
    lng: resolvedCoord.lng,
  };
}

let sharedCache = [];
let mineCache = [];

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=400";

const rupiah = (n) => {
  const v = Number(n) || 0;
  return v > 0 ? `Rp. ${v.toLocaleString("id-ID")}` : "Gratis";
};

// Ubah data database (harga angka) jadi bentuk yang dipakai tampilan (harga teks)
function toUi(p, now = Date.now()) {
  const normal = Number(p.price) || 0;
  const disc = p.discountPrice ? Number(p.discountPrice) : Math.round(normal * 0.5);
  const item = {
    ...p,
    image: p.image || DEFAULT_IMAGE,
    price: rupiah(normal),
    normalPrice: rupiah(normal),
    discountPrice: rupiah(disc),
    discountRaw: p.discountPrice || null,
    deadline: p.expiryAt || "",
    isSeller: true,
  };
  if (p.category === "Makanan" && p.expiryAt) {
    const exp = new Date(p.expiryAt).getTime();
    const urg = p.urgencyAt ? new Date(p.urgencyAt).getTime() : exp - 8 * 3600 * 1000;
    const seg = p.segeraAt ? new Date(p.segeraAt).getTime() : urg - 12 * 3600 * 1000;
    if (now < urg && now >= seg) {
      item.urgency = "Segera";
      item.price = rupiah(disc);
    } else if (now < seg) {
      item.urgency = "Normal";
      item.price = rupiah(normal);
    }
  }
  return item;
}

export async function refreshProducts() {
  try {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (!res.ok) return;
    const next = (await res.json()).products || [];
    const changed = JSON.stringify(next) !== JSON.stringify(sharedCache);
    sharedCache = next;
    if (changed) notifyProductsUpdated();
  } catch {}
}

export async function refreshMyProducts() {
  try {
    const res = await fetch("/api/products?mine=1", { cache: "no-store" });
    mineCache = res.ok ? (await res.json()).products || [] : [];
  } catch {}
}

export function getSellerProducts() {
  const now = Date.now();
  return mineCache.map((p) => normalizeProductItem(toUi(p, now), now));
}

export function getSharedProducts() {
  const now = Date.now();
  const profileList = getAllSellerProfilesList();
  return sharedCache
    .map((p) => normalizeProductItem(toUi(p, now), now))
    .filter((p) => !isExpired(p, now))
    .map((p) => syncProductWithSellerProfile(p, profileList));
}

// Penyimpanan sekarang lewat API, bukan localStorage
export function saveSellerProducts() {
  console.warn("saveSellerProducts sudah tidak dipakai. Gunakan /api/products.");
  return false;
}
export const saveSharedProducts = saveSellerProducts;

// Ambil data saat web dibuka, lalu cek ulang tiap 10 detik
if (typeof window !== "undefined" && !window.__reownProductsPoll) {
  window.__reownProductsPoll = true;
  refreshProducts();
  setInterval(() => {
    if (document.visibilityState === "visible") refreshProducts();
  }, 10000);
  window.addEventListener("focus", () => refreshProducts());
}

export function compressImage(file, maxWidth = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}