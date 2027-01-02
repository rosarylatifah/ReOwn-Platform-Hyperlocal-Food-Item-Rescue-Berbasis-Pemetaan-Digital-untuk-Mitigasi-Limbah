import { DEFAULT_STORE_ANCHOR } from "@/lib/locationPrivacy";
import { applyExpiryRules, isExpired } from "@/lib/pembeli/productExpiry";
import { applySchedule } from "@/lib/pembeli/productSchedule";

export const SELLER_PRODUCTS_KEY = "reown:seller-products:v1";
export const PRODUCTS_UPDATED_EVENT = "reown:products-updated";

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

function toCoord(val) {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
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

// Pakai koordinat terbaru dari database; hanya fallback ke koordinat area kalau DB kosong
function ensureProductCoords(product) {
  const lat = toCoord(product?.lat);
  const lng = toCoord(product?.lng);
  if (lat !== null && lng !== null) {
    return { ...product, lat, lng };
  }
  const areaCoord = resolveAreaCoord(
    product?.location || product?.storeAddress || product?.address || ""
  );
  return { ...product, lat: areaCoord.lat, lng: areaCoord.lng };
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
  return ensureProductCoords(item);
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
  return sharedCache
    .map((p) => normalizeProductItem(toUi(p, now), now))
    .filter((p) => !isExpired(p, now));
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