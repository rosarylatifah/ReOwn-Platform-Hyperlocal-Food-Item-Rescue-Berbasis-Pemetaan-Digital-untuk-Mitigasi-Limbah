"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { useAuth } from "@/lib/auth";
import { getSellerProducts, saveSellerProducts } from "@/lib/productHelper";
import {
  DEFAULT_SELLER_PROFILE,
  readRawProfileRecord,
  writeRoleProfilePatch,
  isSellerIdentityComplete,
  profileStorageKey,
} from "@/lib/profileStorage";
import { loadProfiles, saveProfile } from "@/lib/profileApi";

const SellerProfileContext = createContext(null);

export function SellerProfileProvider({ children }) {
  const { user, hydrated, switchRole, updateProfile: updateAuthSession } = useAuth();
  const [sellerProfile, setSellerProfile] = useState(DEFAULT_SELLER_PROFILE);
  const [hasSellerIdentity, setHasSellerIdentity] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const loadSeller = useCallback(() => {
    if (!user?.email) {
      setSellerProfile(DEFAULT_SELLER_PROFILE);
      setHasSellerIdentity(false);
      setIsDrawerOpen(false);
      return;
    }

    const saved = readRawProfileRecord(user.email);
    const store = saved?.sellerStore || {};
    const buyer = saved?.buyer || {};
    const baseName = buyer.name ?? saved?.name ?? user.nama ?? "";

    const nextSeller = {
      email: user.email,
      showLocation: !!store.showLocation,
      storeName:
        store.storeName ??
        saved?.storeName ??
        user.storeName ??
        (baseName ? `${baseName}'s Store` : "Toko Saya"),
      storeBio: store.storeBio ?? saved?.storeBio ?? saved?.bio ?? "",
      storeAddress:
        store.storeAddress ?? saved?.storeAddress ?? buyer.address ?? "Batam, Indonesia",
      storePhone: store.storePhone ?? saved?.storePhone ?? buyer.phone ?? "",
      storeLogo: store.storeLogo ?? saved?.storeLogo ?? "",
      storeAnchorLat: store.storeAnchorLat ?? saved?.storeAnchorLat ?? null,
      storeAnchorLng: store.storeAnchorLng ?? saved?.storeAnchorLng ?? null,
      storeLat: store.storeLat ?? saved?.storeLat ?? null,
      storeLng: store.storeLng ?? saved?.storeLng ?? null,
      storeBanner: store.storeBanner ?? "",
      showPhone: !!store.showPhone,
      showAddress: !!store.showAddress,
      sellerSetupCompleted: Boolean(
        store.sellerSetupCompleted ?? saved?.sellerSetupCompleted
      ),
      totalProducts: Number(store.totalProducts ?? saved?.totalProducts ?? 0),
    };

    setSellerProfile(nextSeller);
    setHasSellerIdentity(isSellerIdentityComplete(nextSeller, buyer));
  }, [user]);

  useEffect(() => {
    if (!hydrated) return;
    loadSeller();
  }, [hydrated, loadSeller]);

  useEffect(() => {
    if (!hydrated || !user?.email) return;
    const key = profileStorageKey(user.email);

    const onStorage = (e) => {
      if (!e?.key || e.key === key) loadSeller();
    };
    const onCustom = (e) => {
      if (!e?.detail?.email || e.detail.email === user.email.toLowerCase()) {
        loadSeller();
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("reown:profile-updated", onCustom);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("reown:profile-updated", onCustom);
    };
  }, [hydrated, user?.email, loadSeller]);

  const updateSellerProfile = useCallback(
    (patch = {}, { syncProducts = true, activateSeller = true } = {}) => {
      if (!user?.email) return;

      const nextStore = {
        ...sellerProfile,
        ...patch,
        email: user.email,
        sellerSetupCompleted:
          patch.sellerSetupCompleted !== undefined
            ? Boolean(patch.sellerSetupCompleted)
            : true,
      };

      const merged = writeRoleProfilePatch(user.email, "seller", nextStore, {
        ...(activateSeller ? { isSellerActive: true } : {}),
      });

      setSellerProfile(nextStore);
      saveProfile(user.email, "penjual", {
        showLocation: nextStore.showLocation,
        nama: nextStore.storeName, telepon: nextStore.storePhone, alamat: nextStore.storeAddress,
        bio: nextStore.storeBio, avatar: nextStore.storeLogo,
        lat: nextStore.storeLat, lng: nextStore.storeLng,
        anchorLat: nextStore.storeAnchorLat, anchorLng: nextStore.storeAnchorLng,
        banner: nextStore.storeBanner, showPhone: nextStore.showPhone, showAddress: nextStore.showAddress,
      });
      setHasSellerIdentity(isSellerIdentityComplete(nextStore, merged?.buyer || {}));

      if (activateSeller && switchRole) {
        switchRole({
          role: "penjual",
          storeName: nextStore.storeName,
          storeBio: nextStore.storeBio,
          storePhone: nextStore.storePhone,
          storeAddress: nextStore.storeAddress,
        });
      }

      if (updateAuthSession && nextStore.storeName !== (user.storeName || "")) {
        updateAuthSession({ storeName: nextStore.storeName });
      }

      if (syncProducts) {
        const products = getSellerProducts();
        const updated = products.map((item) => {
          const isOwner =
            String(item.storeId || item.sellerEmail || "").toLowerCase() ===
            user.email.toLowerCase();
          if (!isOwner) return item;
          return {
            ...item,
            store: nextStore.storeName,
            sellerName: nextStore.storeName,
            storeBio: nextStore.storeBio,
            storePhone: nextStore.storePhone,
            storeLogo: nextStore.storeLogo,
            location: nextStore.storeAddress,
            lat: nextStore.storeLat ?? item.lat,
            lng: nextStore.storeLng ?? item.lng,
          };
        });
        saveSellerProducts(updated);
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("reown:store-updated", { detail: nextStore }));
      }
    },
    [sellerProfile, switchRole, updateAuthSession, user]
  );


    useEffect(() => {
    if (user?.email) loadProfiles(user.email);
  }, [user?.email]);
  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const value = useMemo(
    () => ({
      sellerProfile,
      hasSellerIdentity,
      updateSellerProfile,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
    }),
    [sellerProfile, hasSellerIdentity, updateSellerProfile, isDrawerOpen, openDrawer, closeDrawer]
  );

  return (
    <SellerProfileContext.Provider value={value}>
      {children}
    </SellerProfileContext.Provider>
  );
}

export function useSellerProfile() {
  const ctx = useContext(SellerProfileContext);
  if (!ctx) {
    throw new Error("useSellerProfile harus dipakai di dalam <SellerProfileProvider>");
  }
  return ctx;
}