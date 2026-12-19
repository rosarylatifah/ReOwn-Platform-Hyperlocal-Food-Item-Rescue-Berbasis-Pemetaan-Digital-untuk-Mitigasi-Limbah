"use client";

const PROFILE_STORAGE_PREFIX = "reown_user_profile";
const TAB_MODE_PREFIX = "reown_tab_mode";

export const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80";

export const DEFAULT_BUYER_PROFILE = {
  name: "",
  email: "",
  phone: "",
  address: "Batam, Indonesia",
  avatar: DEFAULT_AVATAR,
};

export const DEFAULT_SELLER_PROFILE = {
  email: "",
  storeName: "",
  storeBio: "",
  storeAddress: "Batam, Indonesia",
  storePhone: "",
  storeLogo: "",
  storeAnchorLat: null,
  storeAnchorLng: null,
  storeLat: null,
  storeLng: null,
  sellerSetupCompleted: false,
  totalProducts: 0,
};

export function profileStorageKey(email) {
  const clean = String(email || "").trim().toLowerCase();
  return clean ? `${PROFILE_STORAGE_PREFIX}:${clean}` : null;
}

export function tabModeStorageKey(email) {
  const clean = String(email || "").trim().toLowerCase();
  return clean ? `${TAB_MODE_PREFIX}:${clean}` : TAB_MODE_PREFIX;
}

export function readRawProfileRecord(email) {
  if (typeof window === "undefined") return null;
  const key = profileStorageKey(email);
  if (!key) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const owner = String(parsed?.ownerEmail || parsed?.email || "").toLowerCase();
    if (owner && owner !== String(email).trim().toLowerCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeRoleProfilePatch(email, role, patch, extra = {}) {
  if (typeof window === "undefined") return null;
  const key = profileStorageKey(email);
  if (!key) return null;

  const cleanEmail = String(email).trim().toLowerCase();
  const existing = readRawProfileRecord(cleanEmail) || {};

  const nextBuyer = {
    ...DEFAULT_BUYER_PROFILE,
    ...(existing.buyer || {}),
    email: cleanEmail,
    ...(role === "buyer" ? patch : {}),
  };

  const nextSellerStore = {
    ...DEFAULT_SELLER_PROFILE,
    ...(existing.sellerStore || {}),
    email: cleanEmail,
    ...(role === "seller" ? patch : {}),
  };

  const merged = {
    ...existing,
    ...extra,
    email: cleanEmail,
    ownerEmail: cleanEmail,
    // Field flat dijaga buat kompatibilitas komponen lama
    name: nextBuyer.name,
    phone: nextBuyer.phone,
    address: nextBuyer.address,
    avatar: nextBuyer.avatar,
    storeName: nextSellerStore.storeName,
    storeBio: nextSellerStore.storeBio,
    storeAddress: nextSellerStore.storeAddress,
    storePhone: nextSellerStore.storePhone,
    storeLogo: nextSellerStore.storeLogo,
    storeAnchorLat: nextSellerStore.storeAnchorLat,
    storeAnchorLng: nextSellerStore.storeAnchorLng,
    storeLat: nextSellerStore.storeLat,
    storeLng: nextSellerStore.storeLng,
    sellerSetupCompleted: Boolean(nextSellerStore.sellerSetupCompleted),
    totalProducts: Number(nextSellerStore.totalProducts || 0),
    buyer: nextBuyer,
    sellerStore: nextSellerStore,
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(merged));
    window.dispatchEvent(
      new CustomEvent("reown:profile-updated", { detail: { email: cleanEmail, role, merged } })
    );
    window.dispatchEvent(new Event("storage"));
  } catch {}

  return merged;
}

export function readTabRoleMode(email) {
  if (typeof window === "undefined") return null;
  try {
    const val = window.sessionStorage.getItem(tabModeStorageKey(email));
    if (val === "seller") return "seller";
    if (val === "buyer") return "buyer";
  } catch {}
  return null;
}

export function writeTabRoleMode(email, mode) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(tabModeStorageKey(email), mode);
  } catch {}
}

export function isSellerIdentityComplete(sellerStore = {}, buyer = {}) {
  const storeName = String(sellerStore?.storeName || "").trim();
  const storeAddress = String(sellerStore?.storeAddress || "").trim();
  const buyerName = String(buyer?.name || "").trim();

  const isPlaceholder =
    !storeName ||
    storeName.toLowerCase() === "toko saya" ||
    (buyerName && storeName.toLowerCase() === `${buyerName.toLowerCase()}'s store`);

  const hasAddress =
    Boolean(storeAddress) && storeAddress.toLowerCase() !== "batam, indonesia";

  return Boolean(sellerStore?.sellerSetupCompleted || (!isPlaceholder && hasAddress));
}