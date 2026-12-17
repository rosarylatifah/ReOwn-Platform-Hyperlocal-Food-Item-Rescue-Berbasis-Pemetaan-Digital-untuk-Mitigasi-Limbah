"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { Lock, MapPin, Store, Check, X, Info } from "lucide-react";
import { fraunces } from "@/lib/fonts";
import { useProfile } from "@/app/context/profile";
import { useAuth } from "@/lib/auth";
import { useUserLocation } from "@/lib/locationStore";
import {
  DEFAULT_STORE_ANCHOR,
  STORE_RADIUS_LIMIT_M,
  getInitialStorePin,
  clampToStoreRadius,
  distanceBetweenMeters,
} from "@/lib/locationPrivacy";
import { geocodeAddressToCoord } from "@/lib/penjual/geocodeAddress";
import { getSellerProducts, saveSellerProducts } from "@/lib/productHelper";

const StoreRadiusMap = dynamic(() => import("@/components/penjual/StoreRadiusMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[240px] place-items-center rounded-2xl border border-stone-200 bg-stone-100 text-xs font-medium text-stone-500">
      Memuat peta radius ±500m...
    </div>
  ),
});

const lockedInputClass =
  "w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2 text-sm text-stone-500 outline-none";

export default function StoreProfileRadiusModal({ isOpen, onClose }) {
  const { profile, updateProfile } = useProfile();
  const { user, switchRole } = useAuth();
  const { location: buyerLocation } = useUserLocation();

  const sellerName = profile.name || user?.nama || "";
  const sellerEmail = profile.email || user?.email || "";
  const sellerPhone = profile.phone || user?.telepon || "";
  const sellerAddress = profile.address || "Batam, Indonesia";

  const [storeName, setStoreName] = useState("");
  const [storeBio, setStoreBio] = useState("");
  const [anchor, setAnchor] = useState(DEFAULT_STORE_ANCHOR);
  const [pin, setPin] = useState(() => {
    const init = getInitialStorePin(DEFAULT_STORE_ANCHOR, "init", STORE_RADIUS_LIMIT_M);
    return {
      lat: init.lat,
      lng: init.lng,
      distanceMeters: init.distanceMeters,
      clamped: false,
    };
  });
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");
    setStoreName(
      profile.storeName ||
        user?.storeName ||
        (sellerName ? `${sellerName}'s Store` : "Toko Saya")
    );
    setStoreBio(profile.storeBio || profile.bio || "");

    let active = true;
    async function syncAnchorAndPin() {
      setLocating(true);
      const addressChanged =
        profile.storeAddress &&
        sellerAddress.trim().toLowerCase() !==
          String(profile.storeAddress).trim().toLowerCase();

      const resolvedAnchor =
        !addressChanged &&
        typeof profile.storeAnchorLat === "number" &&
        typeof profile.storeAnchorLng === "number"
          ? { lat: profile.storeAnchorLat, lng: profile.storeAnchorLng }
          : await geocodeAddressToCoord(sellerAddress, buyerLocation);

      if (!active) return;
      setAnchor(resolvedAnchor);

      if (
        !addressChanged &&
        typeof profile.storeLat === "number" &&
        typeof profile.storeLng === "number"
      ) {
        const clamped = clampToStoreRadius(
          resolvedAnchor,
          { lat: profile.storeLat, lng: profile.storeLng },
          STORE_RADIUS_LIMIT_M
        );
        setPin({
          lat: clamped.lat,
          lng: clamped.lng,
          distanceMeters: clamped.distanceMeters,
          clamped: clamped.clamped,
        });
      } else {
        const initial = getInitialStorePin(
          resolvedAnchor,
          sellerEmail || sellerName || "store-pin",
          STORE_RADIUS_LIMIT_M
        );
        setPin({
          lat: initial.lat,
          lng: initial.lng,
          distanceMeters: Math.round(distanceBetweenMeters(resolvedAnchor, initial)),
          clamped: false,
        });
      }
      setLocating(false);
    }

    syncAnchorAndPin();
    return () => {
      active = false;
    };
  }, [
    isOpen,
    profile.storeName,
    profile.storeBio,
    profile.bio,
    profile.storeAddress,
    profile.storeAnchorLat,
    profile.storeAnchorLng,
    profile.storeLat,
    profile.storeLng,
    user?.storeName,
    sellerName,
    sellerEmail,
    sellerAddress,
    buyerLocation,
  ]);

  const handlePinChange = useCallback((nextPin) => {
    setPin(nextPin);
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    const trimmed = storeName.trim();
    const trimmedBio = storeBio.trim();
    if (!trimmed) {
      setErrorMsg("Nama toko tidak boleh kosong.");
      return;
    }

    const finalPin = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);

    updateProfile({
      storeName: trimmed,
      storeBio: trimmedBio,
      storeAddress: sellerAddress,
      storeAnchorLat: anchor.lat,
      storeAnchorLng: anchor.lng,
      storeLat: finalPin.lat,
      storeLng: finalPin.lng,
      sellerSetupCompleted: true,
      isSellerActive: true,
    });

    if (switchRole) {
      switchRole({ role: "penjual", storeName: trimmed, storeBio: trimmedBio });
    }

    if (sellerEmail) {
      const products = getSellerProducts();
      const updated = products.map((item) => {
        const isOwner =
          String(item.storeId || item.sellerEmail || "").toLowerCase() ===
          sellerEmail.toLowerCase();
        if (!isOwner) return item;
        return {
          ...item,
          store: trimmed,
          sellerName: trimmed,
          storeBio: trimmedBio,
          location: sellerAddress,
          lat: finalPin.lat,
          lng: finalPin.lng,
        };
      });
      saveSellerProducts(updated);
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("reown:store-updated"));
    }

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1100] grid place-items-center bg-stone-900/45 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#FBE9E2] text-[#D85834]">
              <Store size={18} />
            </span>
            <div>
              <h3 className={`${fraunces.className} text-lg font-extrabold text-stone-900`}>
                Pengaturan Toko & Radius
              </h3>
              <p className="text-xs text-stone-500">
                Ubah nama toko, bio, atau geser titik lokasi dalam batas ±500m.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded-full bg-transparent text-stone-500 transition-colors hover:bg-stone-100/70 hover:text-stone-900"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 flex items-start gap-2 rounded-xl border border-stone-200 bg-[#FFF7E9] px-3.5 py-2.5 text-xs text-stone-700">
          <Info size={15} className="mt-0.5 shrink-0 text-[#D85834]" />
          <span>
            Nama pembeli dan alamat dikunci di mode penjual. Untuk mengubah alamat, switch ke mode <b>Pembeli</b> terlebih dahulu.
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-800">
              Nama Toko (Bisa Diedit)
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#D85834]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-800">
              Bio Toko (Bisa Diedit)
            </label>
            <textarea
              rows={2}
              maxLength={220}
              value={storeBio}
              onChange={(e) => setStoreBio(e.target.value)}
              placeholder="Tulis deskripsi atau info singkat toko..."
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#D85834]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                Nama Pembeli <Lock size={12} className="text-stone-400" />
              </label>
              <input type="text" value={sellerName} disabled readOnly className={lockedInputClass} />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                No. Telepon <Lock size={12} className="text-stone-400" />
              </label>
              <input type="text" value={sellerPhone || "-"} disabled readOnly className={lockedInputClass} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                Email <Lock size={12} className="text-stone-400" />
              </label>
              <input type="email" value={sellerEmail} disabled readOnly className={lockedInputClass} />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                Alamat Terkunci <Lock size={12} className="text-stone-400" />
              </label>
              <input type="text" value={sellerAddress} disabled readOnly className={lockedInputClass} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <MapPin size={14} className="text-[#D85834]" />
              {locating
                ? "Menyinkronkan koordinat..."
                : `Pin Lokasi Toko (~${pin.distanceMeters ?? 0} m / maks. ${STORE_RADIUS_LIMIT_M} m)`}
            </label>
            <StoreRadiusMap
              anchor={anchor}
              pin={pin}
              onPinChange={handlePinChange}
              radiusMeters={STORE_RADIUS_LIMIT_M}
            />
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2 text-xs font-bold text-white hover:bg-[#D85834]"
            >
              <Check size={14} /> Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}