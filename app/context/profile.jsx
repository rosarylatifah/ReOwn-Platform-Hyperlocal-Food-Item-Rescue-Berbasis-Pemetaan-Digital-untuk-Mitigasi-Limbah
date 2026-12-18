"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth";

const ProfileContext = createContext(null);

const PROFILE_STORAGE_PREFIX = "reown_user_profile";
const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80";

const DEFAULT_BUYER_DATA = {
  name: "",
  email: "",
  phone: "",
  address: "Batam, Indonesia",
  avatar: DEFAULT_AVATAR,
};

const DEFAULT_SELLER_STORE = {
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

const DEFAULT_PROFILE = {
  ...DEFAULT_BUYER_DATA,
  isSellerActive: false,
  buyer: { ...DEFAULT_BUYER_DATA },
  sellerStore: { ...DEFAULT_SELLER_STORE },
  // Properti flat dipertahankan agar komponen lama yang masih membacanya tetap aman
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

function profileKeyFor(email) {
  const clean = String(email || "").trim().toLowerCase();
  return clean ? `${PROFILE_STORAGE_PREFIX}:${clean}` : null;
}

function normalizeProfile(saved, user) {
  const baseName = saved?.buyer?.name ?? saved?.name ?? user?.nama ?? "";
  const baseEmail = user?.email || "";
  const basePhone = saved?.buyer?.phone ?? saved?.phone ?? user?.telepon ?? "";
  const baseAddress = saved?.buyer?.address ?? saved?.address ?? "Batam, Indonesia";
  const baseAvatar = saved?.buyer?.avatar ?? saved?.avatar ?? DEFAULT_AVATAR;

  const defaultStoreName =
    saved?.sellerStore?.storeName ??
    saved?.storeName ??
    user?.storeName ??
    (baseName ? `${baseName}'s Store` : "Toko Saya");

  const sellerStore = {
    ...DEFAULT_SELLER_STORE,
    ...(saved?.sellerStore || {}),
    storeName: defaultStoreName,
    storeBio: saved?.sellerStore?.storeBio ?? saved?.storeBio ?? saved?.bio ?? "",
    storeAddress:
      saved?.sellerStore?.storeAddress ?? saved?.storeAddress ?? baseAddress,
    storePhone: saved?.sellerStore?.storePhone ?? saved?.storePhone ?? basePhone,
    storeLogo: saved?.sellerStore?.storeLogo ?? saved?.storeLogo ?? "",
    storeAnchorLat: saved?.sellerStore?.storeAnchorLat ?? saved?.storeAnchorLat ?? null,
    storeAnchorLng: saved?.sellerStore?.storeAnchorLng ?? saved?.storeAnchorLng ?? null,
    storeLat: saved?.sellerStore?.storeLat ?? saved?.storeLat ?? null,
    storeLng: saved?.sellerStore?.storeLng ?? saved?.storeLng ?? null,
    sellerSetupCompleted: Boolean(
      saved?.sellerStore?.sellerSetupCompleted ?? saved?.sellerSetupCompleted
    ),
    totalProducts: Number(
      saved?.sellerStore?.totalProducts ?? saved?.totalProducts ?? 0
    ),
  };

  const buyer = {
    name: baseName,
    email: baseEmail,
    phone: basePhone,
    address: baseAddress,
    avatar: baseAvatar,
  };

  return {
    ...DEFAULT_PROFILE,
    ...saved,
    ...buyer,
    ...sellerStore,
    buyer,
    sellerStore,
    isSellerActive: Boolean(saved?.isSellerActive),
  };
}

export function ProfileProvider({ children }) {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { user, hydrated, updateProfile: updateAuthSession } = useAuth();

  useEffect(() => {
    if (!hydrated) return;
    if (!user?.email) {
      setProfile(DEFAULT_PROFILE);
      setIsDrawerOpen(false);
      return;
    }

    const key = profileKeyFor(user.email);
    try {
      const raw = key ? localStorage.getItem(key) : null;
      const saved = raw ? JSON.parse(raw) : null;
      const ownerMatch =
        saved &&
        (saved.ownerEmail || saved.email || "").toLowerCase() ===
          user.email.toLowerCase();

      setProfile(normalizeProfile(ownerMatch ? saved : null, user));
    } catch (e) {
      console.error("Gagal load data profil:", e);
    }
  }, [user?.email, user?.nama, user?.telepon, user?.storeName, hydrated]);

  const updateProfile = useCallback(
    (updatedData = {}) => {
      if (!user?.email) return;
      const key = profileKeyFor(user.email);

      const hasSellerKeys = [
        "storeName",
        "storeBio",
        "storeAddress",
        "storePhone",
        "storeLogo",
        "storeAnchorLat",
        "storeAnchorLng",
        "storeLat",
        "storeLng",
        "sellerSetupCompleted",
        "totalProducts",
      ].some((k) => k in updatedData);

      const hasBuyerKeys = ["name", "phone", "address", "avatar"].some(
        (k) => k in updatedData
      );

      const merged = normalizeProfile(
        {
          ...profile,
          ...updatedData,
          buyer: {
            ...(profile.buyer || {}),
            ...(updatedData.buyer || {}),
            ...(hasBuyerKeys
              ? {
                  name: updatedData.name ?? profile.buyer?.name ?? profile.name,
                  phone: updatedData.phone ?? profile.buyer?.phone ?? profile.phone,
                  address: updatedData.address ?? profile.buyer?.address ?? profile.address,
                  avatar: updatedData.avatar ?? profile.buyer?.avatar ?? profile.avatar,
                }
              : {}),
          },
          sellerStore: {
            ...(profile.sellerStore || {}),
            ...(updatedData.sellerStore || {}),
            ...(hasSellerKeys
              ? {
                  storeName:
                    updatedData.storeName ??
                    profile.sellerStore?.storeName ??
                    profile.storeName,
                  storeBio:
                    updatedData.storeBio ??
                    profile.sellerStore?.storeBio ??
                    profile.storeBio,
                  storeAddress:
                    updatedData.storeAddress ??
                    profile.sellerStore?.storeAddress ??
                    profile.storeAddress,
                  storePhone:
                    updatedData.storePhone ??
                    profile.sellerStore?.storePhone ??
                    profile.storePhone,
                  storeLogo:
                    updatedData.storeLogo ??
                    profile.sellerStore?.storeLogo ??
                    profile.storeLogo,
                  storeAnchorLat:
                    updatedData.storeAnchorLat ??
                    profile.sellerStore?.storeAnchorLat ??
                    profile.storeAnchorLat,
                  storeAnchorLng:
                    updatedData.storeAnchorLng ??
                    profile.sellerStore?.storeAnchorLng ??
                    profile.storeAnchorLng,
                  storeLat:
                    updatedData.storeLat ??
                    profile.sellerStore?.storeLat ??
                    profile.storeLat,
                  storeLng:
                    updatedData.storeLng ??
                    profile.sellerStore?.storeLng ??
                    profile.storeLng,
                  sellerSetupCompleted:
                    updatedData.sellerSetupCompleted ??
                    profile.sellerStore?.sellerSetupCompleted ??
                    profile.sellerSetupCompleted,
                  totalProducts:
                    updatedData.totalProducts ??
                    profile.sellerStore?.totalProducts ??
                    profile.totalProducts,
                }
              : {}),
          },
          email: user.email,
          ownerEmail: user.email,
        },
        user
      );

      try {
        if (key) localStorage.setItem(key, JSON.stringify(merged));
      } catch {}

      setProfile(merged);

      if (updateAuthSession) {
        const authPatch = {};
        if (hasBuyerKeys && typeof merged.buyer.name === "string" && merged.buyer.name !== user.nama) {
          authPatch.nama = merged.buyer.name;
        }
        if (hasBuyerKeys && typeof merged.buyer.phone === "string" && merged.buyer.phone !== (user.telepon || "")) {
          authPatch.telepon = merged.buyer.phone;
        }
        if (hasSellerKeys && typeof merged.sellerStore.storeName === "string" && merged.sellerStore.storeName !== (user.storeName || "")) {
          authPatch.storeName = merged.sellerStore.storeName;
        }
        if (Object.keys(authPatch).length > 0) {
          updateAuthSession(authPatch);
        }
      }
    },
    [profile, user, updateAuthSession]
  );

  const toggleSellerMode = useCallback(
    (status) => {
      updateProfile({ isSellerActive: Boolean(status) });
    },
    [updateProfile]
  );

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  return (
    <ProfileContext.Provider
      value={{
        profile,
        updateProfile,
        toggleSellerMode,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile harus dipakai di dalam <ProfileProvider>");
  return ctx;
}