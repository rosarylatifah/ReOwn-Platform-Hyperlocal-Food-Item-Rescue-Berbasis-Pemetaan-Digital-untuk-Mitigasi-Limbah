"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Store, MapPin, Check, ArrowLeft, Search, Phone } from "lucide-react";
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
    <div className="grid h-[280px] place-items-center rounded-2xl border border-stone-200 bg-stone-100 text-xs font-medium text-stone-500">
      Memuat peta radius ±600m...
    </div>
  ),
});

export default function SetupTokoPage() {
  const router = useRouter();
  const { profile, updateProfile, toggleSellerMode } = useProfile();
  const { user, switchRole } = useAuth();
  const { location: buyerLocation } = useUserLocation();

  const sellerStore = profile.sellerStore || {};
  const buyer = profile.buyer || {};
  const sellerEmail = buyer.email || profile.email || user?.email || "";
  const fallbackName = buyer.name || profile.name || user?.nama || "Toko Baru";

  const [storeName, setStoreName] = useState("");
  const [storeBio, setStoreBio] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [storePhone, setStorePhone] = useState("");
  const [anchor, setAnchor] = useState(DEFAULT_STORE_ANCHOR);
  const [pin, setPin] = useState(() => {
    const init = getInitialStorePin(DEFAULT_STORE_ANCHOR, "init-store", STORE_RADIUS_LIMIT_M);
    return {
      lat: init.lat,
      lng: init.lng,
      distanceMeters: init.distanceMeters,
      clamped: false,
    };
  });
  const [locating, setLocating] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [clampNotice, setClampNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const initialName =
      sellerStore.storeName ||
      profile.storeName ||
      user?.storeName ||
      `${fallbackName}'s Store`;
    const initialBio = sellerStore.storeBio ?? profile.storeBio ?? profile.bio ?? "";
    const initialAddress =
      sellerStore.storeAddress ||
      profile.storeAddress ||
      buyer.address ||
      profile.address ||
      "Batam, Indonesia";
    const initialPhone =
      sellerStore.storePhone ??
      profile.storePhone ??
      buyer.phone ??
      profile.phone ??
      user?.telepon ??
      "";

    setStoreName(initialName);
    setStoreBio(initialBio);
    setStoreAddress(initialAddress);
    setStorePhone(initialPhone);
  }, [
    sellerStore.storeName,
    sellerStore.storeBio,
    sellerStore.storeAddress,
    sellerStore.storePhone,
    profile.storeName,
    profile.storeBio,
    profile.bio,
    profile.storeAddress,
    profile.storePhone,
    profile.address,
    profile.phone,
    buyer.address,
    buyer.phone,
    user?.storeName,
    user?.telepon,
    fallbackName,
  ]);

  useEffect(() => {
    let active = true;

    async function initLocation() {
      setLocating(true);
      const savedAnchorLat = sellerStore.storeAnchorLat ?? profile.storeAnchorLat;
      const savedAnchorLng = sellerStore.storeAnchorLng ?? profile.storeAnchorLng;
      const savedLat = sellerStore.storeLat ?? profile.storeLat;
      const savedLng = sellerStore.storeLng ?? profile.storeLng;
      const initialAddress =
        sellerStore.storeAddress ||
        profile.storeAddress ||
        buyer.address ||
        profile.address ||
        "Batam, Indonesia";

      const savedAnchor =
        typeof savedAnchorLat === "number" && typeof savedAnchorLng === "number"
          ? { lat: savedAnchorLat, lng: savedAnchorLng }
          : null;

      const resolvedAnchor =
        savedAnchor || (await geocodeAddressToCoord(initialAddress, buyerLocation));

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
        const seed = sellerEmail || fallbackName || "reown-seller";
        const initialPin = getInitialStorePin(
          resolvedAnchor,
          seed,
          STORE_RADIUS_LIMIT_M
        );
        setPin({
          lat: initialPin.lat,
          lng: initialPin.lng,
          distanceMeters: initialPin.distanceMeters,
          clamped: false,
        });
      }

      setLocating(false);
    }

    initLocation();
    return () => {
      active = false;
    };
  }, [
    sellerStore.storeAnchorLat,
    sellerStore.storeAnchorLng,
    sellerStore.storeLat,
    sellerStore.storeLng,
    sellerStore.storeAddress,
    profile.storeAnchorLat,
    profile.storeAnchorLng,
    profile.storeLat,
    profile.storeLng,
    profile.storeAddress,
    profile.address,
    buyer.address,
    sellerEmail,
    fallbackName,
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
    if (nextPin.clamped) {
      setClampNotice(true);
      setTimeout(() => setClampNotice(false), 2400);
    }
  }, []);

  const handleResetToAutoRadius = useCallback(() => {
    const seed = `${sellerEmail || fallbackName}-${Date.now()}-${Math.random()}`;
    const initialPin = getInitialStorePin(anchor, seed, STORE_RADIUS_LIMIT_M);
    setPin({
      lat: initialPin.lat,
      lng: initialPin.lng,
      distanceMeters: Math.round(distanceBetweenMeters(anchor, initialPin)),
      clamped: false,
    });
  }, [anchor, sellerEmail, fallbackName]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedStore = storeName.trim();
    const trimmedBio = storeBio.trim();
    const trimmedAddress = storeAddress.trim();
    const trimmedPhone = storePhone.trim();

    if (!trimmedStore) {
      setErrorMsg("Nama toko wajib diisi sebelum mengaktifkan mode penjual.");
      return;
    }
    if (!trimmedAddress) {
      setErrorMsg("Alamat toko wajib diisi sebelum mengaktifkan mode penjual.");
      return;
    }

    setSaving(true);
    setErrorMsg("");

    const finalClamped = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);

    updateProfile({
      storeName: trimmedStore,
      storeBio: trimmedBio,
      storeAddress: trimmedAddress,
      storePhone: trimmedPhone,
      storeAnchorLat: anchor.lat,
      storeAnchorLng: anchor.lng,
      storeLat: finalClamped.lat,
      storeLng: finalClamped.lng,
      isSellerActive: true,
      sellerSetupCompleted: true,
      sellerStore: {
        ...sellerStore,
        storeName: trimmedStore,
        storeBio: trimmedBio,
        storeAddress: trimmedAddress,
        storePhone: trimmedPhone,
        storeAnchorLat: anchor.lat,
        storeAnchorLng: anchor.lng,
        storeLat: finalClamped.lat,
        storeLng: finalClamped.lng,
        sellerSetupCompleted: true,
      },
    });

    if (switchRole) {
      switchRole({
        role: "penjual",
        storeName: trimmedStore,
        storeBio: trimmedBio,
        storeAddress: trimmedAddress,
        storePhone: trimmedPhone,
      });
    }

    if (sellerEmail) {
      const currentProducts = getSellerProducts();
      const updatedProducts = currentProducts.map((item) => {
        const ownerMatch =
          String(item.storeId || item.sellerEmail || "").toLowerCase() ===
          sellerEmail.toLowerCase();
        if (!ownerMatch) return item;
        return {
          ...item,
          store: trimmedStore,
          sellerName: trimmedStore,
          storeBio: trimmedBio,
          storePhone: trimmedPhone,
          location: trimmedAddress,
          lat: finalClamped.lat,
          lng: finalClamped.lng,
        };
      });
      saveSellerProducts(updatedProducts);
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("reown:store-updated"));
    }

    router.push("/penjual/beranda");
  };

  const handleBackToBuyer = () => {
    toggleSellerMode(false);
    if (switchRole) {
      switchRole({ role: "pembeli" });
    }
    router.push("/pembeli/produk");
  };

  return (
    <main className="min-h-screen bg-[#FFF7E9] px-4 py-8 text-stone-900 sm:px-6">
      <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200/80 bg-white p-6 shadow-[0_18px_45px_rgba(60,30,10,0.08)] sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-stone-100 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBE9E2] px-3 py-1 text-xs font-bold text-[#D85834]">
              <Store size={14} /> Setup Profil Toko (Sekali Saja)
            </span>
            <h1 className={`${fraunces.className} mt-2 text-2xl font-extrabold text-stone-900 sm:text-3xl`}>
              Lengkapi Informasi Toko Kamu
            </h1>
            <p className="mt-1 text-xs text-stone-500 sm:text-sm">
              Identitas toko dikelola terpisah dari profil pembeli. Titik oren diacak otomatis di area ±{STORE_RADIUS_LIMIT_M}m dari titik hitam untuk menjaga privasi.
            </p>
          </div>

          <button
            type="button"
            onClick={handleBackToBuyer}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50"
          >
            <ArrowLeft size={14} /> Kembali
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-stone-800">
              Nama Toko (Publik) <span className="text-[#D85834]">*</span>
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="Contoh: Dapur Mama Zara"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-[#D85834]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-stone-800">
              Bio Toko
            </label>
            <textarea
              rows={3}
              maxLength={220}
              value={storeBio}
              onChange={(e) => setStoreBio(e.target.value)}
              placeholder="Ceritakan singkat tentang toko atau produk rescue yang kamu tawarkan..."
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-[#D85834]"
            />
            <div className="mt-1 text-right text-[11px] text-stone-400">
              {storeBio.length}/220
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Phone size={13} className="text-[#D85834]" /> Nomor HP Toko
            </label>
            <input
              type="tel"
              value={storePhone}
              onChange={(e) => setStorePhone(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-[#D85834]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-stone-800">
              Alamat Toko (Bisa Dicari) <span className="text-[#D85834]">*</span>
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
                className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-[#D85834]"
              />
              <button
                type="button"
                onClick={handleSearchAddress}
                disabled={searchingAddress}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#D85834] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#C44A28] disabled:opacity-60"
              >
                <Search size={14} /> {searchingAddress ? "Mencari..." : "Cari"}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <MapPin size={14} className="text-[#D85834]" />
                  Titik Lokasi Toko di Peta (Batas Radius ±{STORE_RADIUS_LIMIT_M}m)
                </label>
                <p className="text-xs text-stone-500">
                  {locating
                    ? "Menyesuaikan koordinat dari alamat toko..."
                    : `Jarak pin oren saat ini: ~${pin.distanceMeters ?? 0} m dari titik hitam (maks. ${STORE_RADIUS_LIMIT_M} m). Geser titik hitam atau klik peta.`}
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetToAutoRadius}
                className="rounded-full border border-[#D85834]/30 bg-[#FBE9E2] px-3 py-1 text-xs font-semibold text-[#D85834] transition-colors hover:bg-[#D85834] hover:text-white"
              >
                Acak Ulang ±{STORE_RADIUS_LIMIT_M}m
              </button>
            </div>

            {clampNotice && (
              <div className="mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                Titik otomatis disesuaikan agar tetap berada dalam radius maksimal {STORE_RADIUS_LIMIT_M}m dari titik hitam.
              </div>
            )}

            <StoreRadiusMap
              anchor={anchor}
              pin={pin}
              onAnchorChange={handleAnchorChange}
              onPinChange={handlePinChange}
              radiusMeters={STORE_RADIUS_LIMIT_M}
            />
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600">
              {errorMsg}
            </p>
          )}

          <div className="pt-3">
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#D85834] disabled:opacity-60"
            >
              <Check size={16} />
              {saving ? "Menyimpan Toko..." : "Simpan & Masuk Mode Penjual"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}