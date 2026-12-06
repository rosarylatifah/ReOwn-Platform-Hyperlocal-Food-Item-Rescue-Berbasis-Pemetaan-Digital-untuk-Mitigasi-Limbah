"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Store, Lock, MapPin, Check, ArrowLeft } from "lucide-react";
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
      Memuat peta radius ±500m...
    </div>
  ),
});

const lockedInputClass =
  "w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-sm text-stone-500 outline-none";

export default function SetupTokoPage() {
  const router = useRouter();
  const { profile, updateProfile, toggleSellerMode } = useProfile();
  const { user, switchRole } = useAuth();
  const { location: buyerLocation } = useUserLocation();

  const [storeName, setStoreName] = useState("");
  const [storeBio, setStoreBio] = useState("");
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
  const [clampNotice, setClampNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const sellerName = profile.name || user?.nama || "";
  const sellerEmail = profile.email || user?.email || "";
  const sellerPhone = profile.phone || user?.telepon || "";
  const sellerAddress = profile.address || "Batam, Indonesia";

  useEffect(() => {
    setStoreName(
      profile.storeName ||
        user?.storeName ||
        (sellerName ? `${sellerName}'s Store` : "Toko Baru")
    );
    setStoreBio(profile.storeBio || profile.bio || "");
  }, [profile.storeName, profile.storeBio, profile.bio, user?.storeName, sellerName]);

  useEffect(() => {
    let active = true;

    async function initLocation() {
      setLocating(true);
      const savedAnchor =
        typeof profile.storeAnchorLat === "number" &&
        typeof profile.storeAnchorLng === "number"
          ? { lat: profile.storeAnchorLat, lng: profile.storeAnchorLng }
          : null;

      const resolvedAnchor =
        savedAnchor ||
        (await geocodeAddressToCoord(sellerAddress, buyerLocation));

      if (!active) return;
      setAnchor(resolvedAnchor);

      if (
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
        const seed = sellerEmail || sellerName || "reown-seller";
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
    sellerAddress,
    sellerEmail,
    sellerName,
    profile.storeAnchorLat,
    profile.storeAnchorLng,
    profile.storeLat,
    profile.storeLng,
    buyerLocation,
  ]);

  const handlePinChange = useCallback((nextPin) => {
    setPin(nextPin);
    if (nextPin.clamped) {
      setClampNotice(true);
      setTimeout(() => setClampNotice(false), 2400);
    }
  }, []);

  const handleResetToAutoRadius = useCallback(() => {
    const seed = `${sellerEmail || sellerName}-${Date.now()}`;
    const initialPin = getInitialStorePin(anchor, seed, STORE_RADIUS_LIMIT_M);
    setPin({
      lat: initialPin.lat,
      lng: initialPin.lng,
      distanceMeters: Math.round(distanceBetweenMeters(anchor, initialPin)),
      clamped: false,
    });
  }, [anchor, sellerEmail, sellerName]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedStore = storeName.trim();
    const trimmedBio = storeBio.trim();
    if (!trimmedStore) {
      setErrorMsg("Nama toko wajib diisi sebelum mengaktifkan mode penjual.");
      return;
    }

    setSaving(true);
    setErrorMsg("");

    const finalClamped = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);

    updateProfile({
      storeName: trimmedStore,
      storeBio: trimmedBio,
      storeAddress: sellerAddress,
      storeAnchorLat: anchor.lat,
      storeAnchorLng: anchor.lng,
      storeLat: finalClamped.lat,
      storeLng: finalClamped.lng,
      isSellerActive: true,
      sellerSetupCompleted: true,
    });

    if (switchRole) {
      switchRole({ role: "penjual", storeName: trimmedStore, storeBio: trimmedBio });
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
          location: sellerAddress,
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
              Data pribadi mengikuti akun pembelimu. Titik toko otomatis ditempatkan di area ±500m dari alamat asli untuk menjaga privasi.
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700">
                Nama Pembeli <Lock size={12} className="text-stone-400" />
              </label>
              <input type="text" value={sellerName} disabled readOnly className={lockedInputClass} />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700">
                Nomor Telepon <Lock size={12} className="text-stone-400" />
              </label>
              <input type="text" value={sellerPhone || "-"} disabled readOnly className={lockedInputClass} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700">
                Email <Lock size={12} className="text-stone-400" />
              </label>
              <input type="email" value={sellerEmail} disabled readOnly className={lockedInputClass} />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700">
                Alamat Asli <Lock size={12} className="text-stone-400" />
              </label>
              <input type="text" value={sellerAddress} disabled readOnly className={lockedInputClass} />
            </div>
          </div>

          <div className="pt-2">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <MapPin size={14} className="text-[#D85834]" />
                  Titik Lokasi Toko di Peta (Batas Radius ±500m)
                </label>
                <p className="text-xs text-stone-500">
                  {locating
                    ? "Menyesuaikan koordinat dari alamat asli..."
                    : `Jarak pin saat ini: ~${pin.distanceMeters ?? 0} m dari titik alamat asli (maks. ${STORE_RADIUS_LIMIT_M} m). Klik atau geser pin di peta.`}
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetToAutoRadius}
                className="rounded-full border border-[#D85834]/30 bg-[#FBE9E2] px-3 py-1 text-xs font-semibold text-[#D85834] transition-colors hover:bg-[#D85834] hover:text-white"
              >
                Acak Ulang ±500m
              </button>
            </div>

            {clampNotice && (
              <div className="mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                Titik otomatis disesuaikan agar tetap berada dalam radius maksimal 500m dari alamat asli.
              </div>
            )}

            <StoreRadiusMap
              anchor={anchor}
              pin={pin}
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