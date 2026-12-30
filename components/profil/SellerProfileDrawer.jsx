"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { centerCrop, makeAspectCrop } from "react-image-crop";
import { X, Check, CheckCircle2, AlertCircle } from "lucide-react";
import { fraunces } from "@/lib/fonts";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
import { useAuth } from "@/lib/auth";
import {
  DEFAULT_STORE_ANCHOR,
  STORE_RADIUS_LIMIT_M,
  getInitialStorePin,
  clampToStoreRadius,
  distanceBetweenMeters,
} from "@/lib/locationPrivacy";
import { geocodeAddressToCoord } from "@/lib/penjual/geocodeAddress";
import EditAvatarCropModal from "@/components/profil/edit/EditAvatarCropModal";
import SellerStoreForm from "@/components/profil/edit/SellerProfileForm";
import Link from "next/link";
import { askConfirm } from "@/components/ui/askConfirm";

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

function getCroppedDataUrl(img, completedCrop, maxSize = 400, quality = 0.85) {
  if (!img) return null;

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return null;

  const scaleX = natW / (img.width || natW);
  const scaleY = natH / (img.height || natH);

  let sx = 0;
  let sy = 0;
  let sw = natW;
  let sh = natH;

  if (completedCrop && completedCrop.width > 0 && completedCrop.height > 0) {
    if (completedCrop.unit === "%") {
      sx = (completedCrop.x / 100) * natW;
      sy = (completedCrop.y / 100) * natH;
      sw = (completedCrop.width / 100) * natW;
      sh = (completedCrop.height / 100) * natH;
    } else {
      sx = completedCrop.x * scaleX;
      sy = completedCrop.y * scaleY;
      sw = completedCrop.width * scaleX;
      sh = completedCrop.height * scaleY;
    }
  }

  const outScale = Math.min(1, maxSize / Math.max(sw || 1, sh || 1));
  const outW = Math.max(1, Math.round(sw * outScale));
  const outH = Math.max(1, Math.round(sh * outScale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  return canvas.toDataURL("image/jpeg", quality);
}

export default function SellerProfileDrawer({ isOpen: isOpenProp, onClose: onCloseProp }) {
  const {
    sellerProfile,
    updateSellerProfile,
    isDrawerOpen,
    closeDrawer,
  } = useSellerProfile();
  const { user } = useAuth();

  const isOpen = typeof isOpenProp === "boolean" ? isOpenProp : isDrawerOpen;
  const onClose = onCloseProp || closeDrawer;

  const fileInputRef = useRef(null);
  const imgRef = useRef(null);

  const accountEmail = sellerProfile.email || user?.email || "";
  const buyerName = user?.nama || "";
  const buyerPhone = user?.telepon || "";

  const initialStoreName =
    sellerProfile.storeName ||
    user?.storeName ||
    (buyerName ? `${buyerName}'s Store` : "");
  const initialStoreBio = sellerProfile.storeBio ?? "";
  const initialStorePhone = sellerProfile.storePhone ?? buyerPhone;
  const initialStoreAddress = sellerProfile.storeAddress || "Batam, Indonesia";
  const initialStoreLogo = sellerProfile.storeLogo || DEFAULT_AVATAR;

  const [form, setForm] = useState({
    email: "",
    storeName: "",
    storeBio: "",
    storePhone: "",
    storeAddress: "",
    storeLogo: DEFAULT_AVATAR,
  });

  const [selectedImageForCrop, setSelectedImageForCrop] = useState(null);
  const [crop, setCrop] = useState();
  const [completedCrop, setCompletedCrop] = useState(null);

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
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");
    setToastMessage("");
    setSelectedImageForCrop(null);
    setCrop(undefined);
    setCompletedCrop(null);

    setForm({
      email: accountEmail,
      storeName: initialStoreName,
      storeBio: initialStoreBio,
      storePhone: initialStorePhone,
      storeAddress: initialStoreAddress,
      storeLogo: initialStoreLogo,
      storeBanner: sellerProfile.storeBanner || "",
      showPhone: !!sellerProfile.showPhone,
      showAddress: !!sellerProfile.showAddress,
      showLocation: !!sellerProfile.showLocation,
    });

    let active = true;
    async function syncSellerMap() {
      const savedAnchorLat = sellerProfile.storeAnchorLat;
      const savedAnchorLng = sellerProfile.storeAnchorLng;
      const savedLat = sellerProfile.storeLat;
      const savedLng = sellerProfile.storeLng;

      const resolvedAnchor =
        typeof savedAnchorLat === "number" && typeof savedAnchorLng === "number"
          ? { lat: savedAnchorLat, lng: savedAnchorLng }
          : await geocodeAddressToCoord(initialStoreAddress, {
              lat: DEFAULT_STORE_ANCHOR.lat,
              lng: DEFAULT_STORE_ANCHOR.lng,
            });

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
          accountEmail || buyerName || "seller-pin",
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
    isOpen,
    buyerName,
    accountEmail,
    initialStoreName,
    initialStoreBio,
    initialStorePhone,
    initialStoreAddress,
    initialStoreLogo,
    sellerProfile.storeAnchorLat,
    sellerProfile.storeAnchorLng,
    sellerProfile.storeLat,
    sellerProfile.storeLng,
  ]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Pilih file gambar (JPG, PNG, atau WEBP).");
      return;
    }

    setErrorMsg("");
    const reader = new FileReader();
    reader.onload = () => {
      setCrop(undefined);
      setCompletedCrop(null);
      setSelectedImageForCrop(String(reader.result || ""));
    };
    reader.onerror = () => setErrorMsg("Gagal membaca file gambar.");
    reader.readAsDataURL(file);
  };

  const handleCropImageLoad = (e) => {
    const { width, height } = e.currentTarget;
    const initialCrop = centerCrop(
      makeAspectCrop({ unit: "%", width: 80 }, 1, width, height),
      width,
      height
    );
    setCrop(initialCrop);
    setCompletedCrop(initialCrop);
  };

  const handleCancelCrop = () => {
    setSelectedImageForCrop(null);
    setCrop(undefined);
    setCompletedCrop(null);
  };

  const handleSaveCrop = () => {
    const cropped = getCroppedDataUrl(imgRef.current, completedCrop || crop);
    if (cropped) {
      setForm((prev) => ({ ...prev, storeLogo: cropped }));
    }
    handleCancelCrop();
  };

  const handleAnchorChange = useCallback((nextAnchor) => {
    setAnchor(nextAnchor);
  }, []);

  const handlePinChange = useCallback((nextPin) => {
    setPin(nextPin);
  }, []);

  const clearError = useCallback(() => setErrorMsg(""), []);

  if (!isOpen && !toastMessage && !selectedImageForCrop) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedStoreName = form.storeName.trim();
    const trimmedBio = form.storeBio.trim();
    const trimmedPhone = form.storePhone.trim();
    const trimmedAddress = form.storeAddress.trim() || initialStoreAddress;
    const nextLogo = form.storeLogo || DEFAULT_AVATAR;

    if (!trimmedStoreName) {
      setErrorMsg("Nama toko wajib diisi sebelum menyimpan perubahan.");
      return;
    }
    if (!trimmedAddress) {
      setErrorMsg("Alamat toko wajib diisi sebelum menyimpan perubahan.");
      return;
    }

    const finalPin = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);
    if (!(await askConfirm("Simpan perubahan profil toko?"))) return;
    updateSellerProfile(
      {
        storeName: trimmedStoreName,
        storeBio: trimmedBio,
        storePhone: trimmedPhone,
        storeAddress: trimmedAddress,
        storeLogo: nextLogo,
        storeAnchorLat: anchor.lat,
        storeAnchorLng: anchor.lng,
        storeLat: finalPin.lat,
        storeLng: finalPin.lng,
        sellerSetupCompleted: true,
        storeBanner: form.storeBanner,
        showPhone: form.showPhone,
        showAddress: form.showAddress,
        showLocation: form.showLocation,
      },
      { syncProducts: true, activateSeller: true }
    );

    setToastMessage(`Profil toko "${trimmedStoreName}" berhasil disimpan!`);
    setTimeout(() => onClose(), 650);
  };

  return (
    <>
      <EditAvatarCropModal
        selectedImageForCrop={selectedImageForCrop}
        crop={crop}
        setCrop={setCrop}
        setCompletedCrop={setCompletedCrop}
        imgRef={imgRef}
        onImageLoad={handleCropImageLoad}
        onCancel={handleCancelCrop}
        onSaveCrop={handleSaveCrop}
      />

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

      {isOpen && (
        <>
          <div
            onClick={onClose}
            aria-hidden
            className="fixed inset-0 z-[1050] bg-stone-900/35 backdrop-blur-[2px]"
          />

          <aside
            role="dialog"
            aria-label="Pengaturan Profil Toko"
            className="fixed bottom-0 right-0 top-0 z-[1060] flex w-full max-w-md flex-col overflow-y-auto border-l border-stone-200 bg-[#FFF7E9] p-6 shadow-2xl max-sm:inset-0 max-sm:h-[100dvh] max-sm:w-screen max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:p-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
              <div>
                <h2 className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>
                  Pengaturan Profil Toko
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Identitas penjual terpisah dari pembeli · radius ±{STORE_RADIUS_LIMIT_M}m.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-transparent text-stone-500 transition-colors hover:bg-stone-100/70 hover:text-stone-900 ${focusRing}`}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 flex flex-1 flex-col justify-between space-y-4">
              <div className="space-y-4">
                <SellerStoreForm
                  form={form}
                  setForm={setForm}
                  fileInputRef={fileInputRef}
                  onImageChange={handleImageChange}
                  onClearError={clearError}
                  anchor={anchor}
                  pin={pin}
                  onAnchorChange={handleAnchorChange}
                  onPinChange={handlePinChange}
                  radiusMeters={STORE_RADIUS_LIMIT_M}
                />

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
                <Link
                  href="/penjual/toko"
                  onClick={onClose}
                  className="mb-2 block rounded-full border border-[#D85834] bg-white px-5 py-3 text-center text-sm font-bold text-[#D85834] hover:bg-[#FBE9E2]"
                >
                  Lihat Tampilan Toko
                </Link>
                <button
                  type="submit"
                  className={`flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#D85834] ${focusRing}`}
                >
                  <Check size={16} />
                  Simpan Profil Toko
                </button>
              </div>
            </form>
          </aside>
        </>
      )}
    </>
  );
}