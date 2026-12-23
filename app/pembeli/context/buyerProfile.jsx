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
import {
  DEFAULT_AVATAR,
  DEFAULT_BUYER_PROFILE,
  readRawProfileRecord,
  writeRoleProfilePatch,
  profileStorageKey,
} from "@/lib/profileStorage";
import { loadProfiles, saveProfile } from "@/lib/profileApi";

const BuyerProfileContext = createContext(null);

export function BuyerProfileProvider({ children }) {
  const { user, hydrated, updateProfile: updateAuthSession } = useAuth();
  const [buyerProfile, setBuyerProfile] = useState(DEFAULT_BUYER_PROFILE);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const loadBuyer = useCallback(() => {
    if (!user?.email) {
      setBuyerProfile(DEFAULT_BUYER_PROFILE);
      setIsDrawerOpen(false);
      return;
    }

    const saved = readRawProfileRecord(user.email);
    const rawBuyer = saved?.buyer || {};

    setBuyerProfile({
      name: rawBuyer.name ?? saved?.name ?? user.nama ?? "",
      email: user.email,
      phone: rawBuyer.phone ?? saved?.phone ?? user.telepon ?? "",
      address: rawBuyer.address ?? saved?.address ?? "Batam, Indonesia",
      avatar: rawBuyer.avatar ?? saved?.avatar ?? DEFAULT_AVATAR,
    });
  }, [user]);

  useEffect(() => {
    if (!hydrated) return;
    loadBuyer();
  }, [hydrated, loadBuyer]);

  useEffect(() => {
    if (!hydrated || !user?.email) return;
    const key = profileStorageKey(user.email);

    const onStorage = (e) => {
      if (!e?.key || e.key === key) loadBuyer();
    };
    const onCustom = (e) => {
      if (!e?.detail?.email || e.detail.email === user.email.toLowerCase()) {
        loadBuyer();
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("reown:profile-updated", onCustom);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("reown:profile-updated", onCustom);
    };
  }, [hydrated, user?.email, loadBuyer]);

  const updateBuyerProfile = useCallback(
    (patch = {}) => {
      if (!user?.email) return;

      const next = {
        name: patch.name !== undefined ? patch.name : buyerProfile.name,
        phone: patch.phone !== undefined ? patch.phone : buyerProfile.phone,
        address: patch.address !== undefined ? patch.address : buyerProfile.address,
        avatar: patch.avatar !== undefined ? patch.avatar : buyerProfile.avatar || DEFAULT_AVATAR,
      };

      writeRoleProfilePatch(user.email, "buyer", next, { isSellerActive: false });
      setBuyerProfile({ ...next, email: user.email });
      saveProfile(user.email, "pembeli", {
        nama: next.name, telepon: next.phone, alamat: next.address, avatar: next.avatar,
      });

      if (updateAuthSession) {
        const authPatch = {};
        if (next.name !== user.nama) authPatch.nama = next.name;
        if (next.phone !== (user.telepon || "")) authPatch.telepon = next.phone;
        if (Object.keys(authPatch).length > 0) updateAuthSession(authPatch);
      }
    },
    [buyerProfile, updateAuthSession, user]
  );

    useEffect(() => {
    if (user?.email) loadProfiles(user.email);
  }, [user?.email]);
  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const value = useMemo(
    () => ({
      buyerProfile,
      updateBuyerProfile,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
    }),
    [buyerProfile, updateBuyerProfile, isDrawerOpen, openDrawer, closeDrawer]
  );

  return (
    <BuyerProfileContext.Provider value={value}>
      {children}
    </BuyerProfileContext.Provider>
  );
}

export function useBuyerProfile() {
  const ctx = useContext(BuyerProfileContext);
  if (!ctx) {
    throw new Error("useBuyerProfile harus dipakai di dalam <BuyerProfileProvider>");
  }
  return ctx;
}