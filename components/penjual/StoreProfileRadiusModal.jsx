"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { MapPin, Store, Check, X, Search, Phone } from "lucide-react";
import { fraunces } from "@/lib/fonts";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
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
    <div className="grid h-[280px] place-items-center rounded-2xl border border-stone-200 bg-stone-100 text-xs font-medium text-stone-500">
      Memuat peta radius ±600m...
    </div>
  ),
});

export default function StoreProfileRadiusModal({ isOpen, onClose }) {
  const { sellerProfile: profile, updateProfile } = useSellerProfile();
  const { user, switchRole } = useAuth();
  const { location: buyerLocation } = useUserLocation();

  const sellerStore = profile.sellerStore || {};
  const sellerEmail = profile.buyer?.email || profile.email || user?.email || "";
  const fallbackName = profile.buyer?.name || profile.name || user?.nama || "Toko Saya";

  const [storeName, setStoreName] = useState("");
  const [storeBio, setStoreBio] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [storePhone, setStorePhone] = useState("");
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
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");

    const initialName =
      sellerStore.storeName ||
      profile.storeName ||
      user?.storeName ||
      `${fallbackName}'s Store`;
    const initialBio = sellerStore.storeBio ?? profile.storeBio ?? profile.bio ?? "";
    const initialAddress =
      sellerStore.storeAddress ||
      profile.storeAddress ||
      profile.buyer?.address ||
      profile.address ||
      "Batam, Indonesia";
    const initialPhone =
      sellerStore.storePhone ??
      profile.storePhone ??
      profile.buyer?.phone ??
      profile.phone ??
      user?.telepon ??
      "";

    setStoreName(initialName);
    setStoreBio(initialBio);
    setStoreAddress(initialAddress);
    setStorePhone(initialPhone);

    let active = true;
    async function syncAnchorAndPin() {
      setLocating(true);

      const savedAnchorLat = sellerStore.storeAnchorLat ?? profile.storeAnchorLat;
      const savedAnchorLng = sellerStore.storeAnchorLng ?? profile.storeAnchorLng;
      const savedLat = sellerStore.storeLat ?? profile.storeLat;
      const savedLng = sellerStore.storeLng ?? profile.storeLng;

      const resolvedAnchor =
        typeof savedAnchorLat === "number" && typeof savedAnchorLng === "number"
          ? { lat: savedAnchorLat, lng: savedAnchorLng }
          : await geocodeAddressToCoord(initialAddress, buyerLocation);

      if (!active) return;
      setAnchor(resolvedAnchor);

      if (typeof savedLat === "number" && typeof savedLng === "number") {
        const clamped = clampToStoreRadius(
          resolvedAnchor,
          { lat: savedLat, lng: savedLng },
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
          sellerEmail || initialName || "store-pin",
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
    profile.sellerStore,
    profile.storeName,
    profile.storeBio,
    profile.bio,
    profile.storeAddress,
    profile.storePhone,
    profile.storeAnchorLat,
    profile.storeAnchorLng,
    profile.storeLat,
    profile.storeLng,
    profile.buyer?.address,
    profile.buyer?.phone,
    profile.address,
    profile.phone,
    user?.storeName,
    user?.telepon,
    fallbackName,
    sellerEmail,
    buyerLocation,
  ]);

  const handleSearchAddress = async () => {
    const query = storeAddress.trim();
    if (!query) {
      setErrorMsg("Masukkan alamat toko terlebih dahulu untuk mencari lokasi.");
      return;
    }

    setErrorMsg("");
    setSearchingAddress(true);
    try {
      const nextAnchor = await geocodeAddressToCoord(query, anchor || buyerLocation);
      if (!nextAnchor || typeof nextAnchor.lat !== "number" || typeof nextAnchor.lng !== "number") {
        setErrorMsg("Alamat tidak ditemukan. Coba tulis lebih spesifik (misal: Batam Centre, Batam).");
        return;
      }

      setAnchor(nextAnchor);
      const randomizedPin = getInitialStorePin(
        nextAnchor,
        `search-${Date.now()}-${Math.random()}`,
        STORE_RADIUS_LIMIT_M
      );
      setPin({
        lat: randomizedPin.lat,
        lng: randomizedPin.lng,
        distanceMeters: randomizedPin.distanceMeters,
        clamped: false,
      });
    } catch {
      setErrorMsg("Gagal mencari alamat. Periksa koneksi lalu coba lagi.");
    } finally {
      setSearchingAddress(false);
    }
  };

  const handleAnchorChange = useCallback((nextAnchor) => {
    setAnchor(nextAnchor);
  }, []);

  const handlePinChange = useCallback((nextPin) => {
    setPin(nextPin);
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    const trimmedName = storeName.trim();
    const trimmedBio = storeBio.trim();
    const trimmedAddress = storeAddress.trim();
    const trimmedPhone = storePhone.trim();

    if (!trimmedName) {
      setErrorMsg("Nama toko tidak boleh kosong.");
      return;
    }
    if (!trimmedAddress) {
      setErrorMsg("Alamat toko tidak boleh kosong.");
      return;
    }

    const finalPin = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);

    updateProfile({
      storeName: trimmedName,
      storeBio: trimmedBio,
      storeAddress: trimmedAddress,
      storePhone: trimmedPhone,
      storeAnchorLat: anchor.lat,
      storeAnchorLng: anchor.lng,
      storeLat: finalPin.lat,
      storeLng: finalPin.lng,
      sellerSetupCompleted: true,
      isSellerActive: true,
      sellerStore: {
        ...sellerStore,
        storeName: trimmedName,
        storeBio: trimmedBio,
        storeAddress: trimmedAddress,
        storePhone: trimmedPhone,
        storeAnchorLat: anchor.lat,
        storeAnchorLng: anchor.lng,
        storeLat: finalPin.lat,
        storeLng: finalPin.lng,
        sellerSetupCompleted: true,
      },
    });

    if (switchRole) {
      switchRole({
        role: "penjual",
        storeName: trimmedName,
        storeBio: trimmedBio,
        storeAddress: trimmedAddress,
        storePhone: trimmedPhone,
      });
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
          store: trimmedName,
          sellerName: trimmedName,
          storeBio: trimmedBio,
          storePhone: trimmedPhone,
          location: trimmedAddress,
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
                Pengaturan Profil Toko
              </h3>
              <p className="text-xs text-stone-500">
                Kelola identitas toko terpisah dari profil pembeli & batas radius ±{STORE_RADIUS_LIMIT_M}m.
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

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-800">
              Nama Toko *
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
              Bio Toko (Opsional)
            </label>
            <textarea
              rows={2}
              maxLength={220}
              value={storeBio}
              onChange={(e) => setStoreBio(e.target.value)}
              placeholder="Ceritakan tentang toko atau produk rescue kamu..."
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#D85834]"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Phone size={13} className="text-[#D85834]" /> Nomor HP Toko
            </label>
            <input
              type="tel"
              value={storePhone}
              onChange={(e) => setStorePhone(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#D85834]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-800">
              Alamat Toko (Bisa Dicari) *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearchAddress();
                  }
                }}
                placeholder="Cari jalan, kawasan, atau kelurahan di Batam..."
                className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#D85834]"
              />
              <button
                type="button"
                onClick={handleSearchAddress}
                disabled={searchingAddress}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#D85834] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#C44A28] disabled:opacity-60"
              >
                <Search size={14} /> {searchingAddress ? "Mencari..." : "Cari"}
              </button>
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
              onAnchorChange={handleAnchorChange}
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