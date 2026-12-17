"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth";

const ProfileContext = createContext(null);

const PROFILE_STORAGE_PREFIX = "reown_user_profile";
const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80";

const DEFAULT_PROFILE = {
  name: "",
  email: "",
  phone: "",
  address: "Batam, Indonesia",
  avatar: DEFAULT_AVATAR,
  isSellerActive: false,
  storeName: "",
  storeAddress: "",
  storeLogo: "",
  totalProducts: 0,
};

function profileKeyFor(email) {
  const clean = String(email || "").trim().toLowerCase();
  return clean ? `${PROFILE_STORAGE_PREFIX}:${clean}` : null;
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

      if (saved && (saved.ownerEmail || saved.email || "").toLowerCase() === user.email.toLowerCase()) {
        setProfile({
          ...DEFAULT_PROFILE,
          ...saved,
          name: saved.name || user.nama || "",
          email: user.email,
          phone: saved.phone || user.telepon || "",
          storeName: saved.storeName || user.storeName || `${user.nama || "Toko"}'s Store`,
        });
      } else {
        setProfile({
          ...DEFAULT_PROFILE,
          name: user.nama || "",
          email: user.email,
          phone: user.telepon || "",
          storeName: user.storeName || `${user.nama || "Toko"}'s Store`,
        });
      }
    } catch (e) {
      console.error("Gagal load data profil:", e);
    }
  }, [user?.email, user?.nama, user?.telepon, user?.storeName, hydrated]);

  const updateProfile = useCallback(
    (updatedData) => {
      if (!user?.email) return;
      const key = profileKeyFor(user.email);

      const nextProfile = {
        ...profile,
        ...updatedData,
        email: user.email,
        ownerEmail: user.email,
      };

      try {
        if (key) localStorage.setItem(key, JSON.stringify(nextProfile));
      } catch {}

      setProfile(nextProfile);

      if (updateAuthSession) {
        const authPatch = {};
        if (typeof updatedData.name === "string" && updatedData.name !== user.nama) {
          authPatch.nama = updatedData.name;
        }
        if (typeof updatedData.phone === "string" && updatedData.phone !== (user.telepon || "")) {
          authPatch.telepon = updatedData.phone;
        }
        if (
          typeof updatedData.storeName === "string" &&
          updatedData.storeName !== (user.storeName || "")
        ) {
          authPatch.storeName = updatedData.storeName;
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