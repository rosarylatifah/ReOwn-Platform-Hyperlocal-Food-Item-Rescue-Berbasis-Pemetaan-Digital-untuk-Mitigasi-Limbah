"use client";

import React, { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { X, Check, Lock, MapPin, Info, CheckCircle2, AlertCircle } from "lucide-react";
import { fraunces } from "@/lib/fonts";
import { useProfile } from "@/app/context/profile";
import { useAuth } from "@/lib/auth";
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
    <div className="grid h-[220px] place-items-center rounded-2xl border border-stone-200 bg-stone-100 text-xs font-medium text-stone-500">
      Memuat peta radius ±500m...
    </div>
  ),
});

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

const lockedInputClass =
  "w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-sm text-stone-500 outline-none";

const PROFILE_STORAGE_PREFIX = "reown_user_profile:";

function broadcastStoreUpdate(email, payload) {
  if (typeof window === "undefined") return;
  try {
    if (email) {
      const key = `${PROFILE_STORAGE_PREFIX}${String(email).trim().toLowerCase()}`;
      const existingRaw = window.localStorage.getItem(key);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      window.localStorage.setItem(key, JSON.stringify({ ...existing, ...payload }));
    }
    window.dispatchEvent(new CustomEvent("reown:store-updated", { detail: payload }));
    window.dispatchEvent(new Event("storage"));
  } catch {
    // Abaikan error penyimpanan browser
  }
}

export default function ProfileDrawer() {
  const { profile, isDrawerOpen, closeDrawer, updateProfile } = useProfile();
  const { user, switchRole } = useAuth();

  const isSeller = Boolean(profile.isSellerActive);
  const sellerName = profile.name || user?.nama || "";
  const sellerEmail = profile.email || user?.email || "";
  const sellerPhone = profile.phone || user?.telepon || "";
  const sellerAddress = profile.address || "Batam, Indonesia";

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    storeName: "",
    storeBio: "",
  });

  const [anchor, setAnchor] = useState(DEFAULT_STORE_ANCHOR);
  const [pin, setPin] = useState(() => {
    const init = getInitialStorePin(DEFAULT_STORE_ANCHOR, "drawer-init", STORE_RADIUS_LIMIT_M);
    return {
      lat: init.lat,
      lng: init.lng,
      distanceMeters: init.distanceMeters,
      clamped: false,
    };
  });
  const [errorMsg, setErrorMsg] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(""), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    setErrorMsg("");
    setToastMessage("");
    setForm({
      name: sellerName,
      email: sellerEmail,
      phone: sellerPhone,
      address: sellerAddress,
      storeName:
        profile.storeName ||
        user?.storeName ||
        (sellerName ? `${sellerName}'s Store` : ""),
      storeBio: profile.storeBio || "",
    });

    if (!isSeller) return;

    let active = true;
    async function syncSellerMap() {
      const addressChanged =
        profile.storeAddress &&
        sellerAddress.trim().toLowerCase() !==
          String(profile.storeAddress).trim().toLowerCase();

      const resolvedAnchor =
        !addressChanged &&
        typeof profile.storeAnchorLat === "number" &&
        typeof profile.storeAnchorLng === "number"
          ? { lat: profile.storeAnchorLat, lng: profile.storeAnchorLng }
          : await geocodeAddressToCoord(sellerAddress, {
              lat: DEFAULT_STORE_ANCHOR.lat,
              lng: DEFAULT_STORE_ANCHOR.lng,
            });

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
          sellerEmail || sellerName || "seller-pin",
          STORE_RADIUS_LIMIT_M
        );
        setPin({
          lat: initial.lat,
          lng: initial.lng,
          distanceMeters: Math.round(distanceBetweenMeters(resolvedAnchor, initial)),
          clamped: false,
        });
      }
    }

    syncSellerMap();
    return () => {
      active = false;
    };
  }, [
    isDrawerOpen,
    isSeller,
    sellerName,
    sellerEmail,
    sellerPhone,
    sellerAddress,
    profile.storeName,
    profile.storeBio,
    profile.storeAddress,
    profile.storeAnchorLat,
    profile.storeAnchorLng,
    profile.storeLat,
    profile.storeLng,
    user?.storeName,
  ]);

  const handlePinChange = useCallback((nextPin) => {
    setPin(nextPin);
  }, []);

  if (!isDrawerOpen && !toastMessage) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!isSeller) {
      updateProfile({
        name: form.name.trim() || sellerName,
        phone: form.phone.trim(),
        address: form.address.trim() || sellerAddress,
      });
      setToastMessage("Profil berhasil diperbarui!");
      setTimeout(() => {
        closeDrawer();
      }, 650);
      return;
    }

    const trimmedStoreName = form.storeName.trim();
    const trimmedBio = form.storeBio.trim();

    if (!trimmedStoreName) {
      setErrorMsg("Nama toko wajib diisi sebelum menyimpan perubahan.");
      return;
    }

    const finalPin = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);

    const storePayload = {
      storeName: trimmedStoreName,
      storeBio: trimmedBio,
      storeAddress: sellerAddress,
      storeAnchorLat: anchor.lat,
      storeAnchorLng: anchor.lng,
      storeLat: finalPin.lat,
      storeLng: finalPin.lng,
      sellerSetupCompleted: true,
      isSellerActive: true,
    };

    updateProfile(storePayload);

    if (switchRole) {
      switchRole({
        role: "penjual",
        storeName: trimmedStoreName,
        storeBio: trimmedBio,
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
          store: trimmedStoreName,
          sellerName: trimmedStoreName,
          storeBio: trimmedBio,
          location: sellerAddress,
          lat: finalPin.lat,
          lng: finalPin.lng,
        };
      });
      saveSellerProducts(updated);
    }

    broadcastStoreUpdate(sellerEmail, storePayload);
    setToastMessage("Profil toko & radius ±500m berhasil disimpan!");

    setTimeout(() => {
      closeDrawer();
    }, 650);
  };

  return (
    <>
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[1200] flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900 shadow-lg"
        >
          <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
          <span>{toastMessage}</span>
        </div>
      )}

      {isDrawerOpen && (
        <>
          <div
            onClick={closeDrawer}
            aria-hidden
            className="fixed inset-0 z-[1050] bg-stone-900/35 backdrop-blur-[2px]"
          />

          <aside
            role="dialog"
            aria-label={isSeller ? "Pengaturan Profil Toko" : "Pengaturan Profil"}
            className="fixed bottom-0 right-0 top-0 z-[1060] flex w-full max-w-md flex-col overflow-y-auto border-l border-stone-200 bg-[#FFF7E9] p-6 shadow-2xl max-sm:inset-0 max-sm:h-[100dvh] max-sm:w-screen max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:p-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
              <div>
                <h2 className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>
                  {isSeller ? "Pengaturan Profil Toko" : "Pengaturan Profil"}
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {isSeller
                    ? "Kelola nama toko, bio (opsional), dan radius lokasi ±500m."
                    : "Kelola data akun kamu di ReOwn"}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Tutup"
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-transparent text-stone-500 transition-colors hover:bg-stone-100/70 hover:text-stone-900 ${focusRing}`}
              >
                <X size={18} />
              </button>
            </div>

            {isSeller && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs text-stone-700">
                <Info size={15} className="mt-0.5 shrink-0 text-[#D85834]" />
                <span>
                  Nama pembeli, email, telepon, dan alamat dikunci saat di mode penjual. Untuk mengubah alamat, switch ke mode <b>Pembeli</b> dulu.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 flex flex-1 flex-col justify-between space-y-4">
              <div className="space-y-4">
                {isSeller ? (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-800">
                        Nama Toko <span className="text-[#D85834]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.storeName}
                        onChange={(e) => {
                          if (errorMsg) setErrorMsg("");
                          setForm((f) => ({ ...f, storeName: e.target.value }));
                        }}
                        placeholder="Masukkan nama toko"
                        className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D85834]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-800">
                        Bio Toko <span className="font-normal text-stone-400">(Opsional)</span>
                      </label>
                      <textarea
                        rows={2}
                        maxLength={220}
                        value={form.storeBio}
                        onChange={(e) => setForm((f) => ({ ...f, storeBio: e.target.value }))}
                        placeholder="Ceritakan tentang toko atau produk rescue kamu (boleh dikosongkan)..."
                        className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D85834]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                        Nama Pembeli <Lock size={12} className="text-stone-400" />
                      </label>
                      <input type="text" value={form.name} disabled readOnly className={lockedInputClass} />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                        Email <Lock size={12} className="text-stone-400" />
                      </label>
                      <input type="email" value={form.email} disabled readOnly className={lockedInputClass} />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                        Nomor Telepon <Lock size={12} className="text-stone-400" />
                      </label>
                      <input type="text" value={form.phone || "-"} disabled readOnly className={lockedInputClass} />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                        Alamat Terkunci <Lock size={12} className="text-stone-400" />
                      </label>
                      <input type="text" value={form.address} disabled readOnly className={lockedInputClass} />
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                        <MapPin size={14} className="text-[#D85834]" />
                        Pin Lokasi Toko (~{pin.distanceMeters ?? 0} m / maks. {STORE_RADIUS_LIMIT_M} m)
                      </label>
                      <StoreRadiusMap
                        anchor={anchor}
                        pin={pin}
                        onPinChange={handlePinChange}
                        radiusMeters={STORE_RADIUS_LIMIT_M}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-800">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D85834]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-600">
                        Email <Lock size={12} className="text-stone-400" />
                      </label>
                      <input type="email" value={form.email} disabled readOnly className={lockedInputClass} />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-800">
                        Nomor Telepon
                      </label>
                      <input
                        type="text"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D85834]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-stone-800">
                        Alamat
                      </label>
                      <input
                        type="text"
                        value={form.address}
                        onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                        className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D85834]"
                      />
                    </div>
                  </>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
                  >
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  className={`flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#D85834] ${focusRing}`}
                >
                  <Check size={16} />
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </aside>
        </>
      )}
    </>
  );
}