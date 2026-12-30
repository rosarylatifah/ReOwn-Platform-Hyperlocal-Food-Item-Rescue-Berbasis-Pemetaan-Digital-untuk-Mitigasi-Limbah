"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { centerCrop, makeAspectCrop } from "react-image-crop";
import { useSellerProfile } from "@/app/context/sellerProfile";
import {
  DEFAULT_STORE_ANCHOR,
  STORE_RADIUS_LIMIT_M,
  getInitialStorePin,
  clampToStoreRadius,
  distanceBetweenMeters,
} from "@/lib/locationPrivacy";
import { geocodeAddressToCoord } from "@/lib/penjual/geocodeAddress";

const DEFAULT_LOGO =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E";

const INITIAL_CROP = {
  unit: "%",
  width: 80,
  height: 80,
  x: 10,
  y: 10,
};

function getCroppedDataUrl(image, completedCrop) {
  if (!image || !completedCrop?.width || !completedCrop?.height) return null;

  const natW = image.naturalWidth || image.width;
  const natH = image.naturalHeight || image.height;
  const dispW = image.width || natW;
  const dispH = image.height || natH;
  if (!natW || !natH || !dispW || !dispH) return null;

  const scaleX = natW / dispW;
  const scaleY = natH / dispH;

  const outputSize = 320;
  const canvas = document.createElement("canvas");
  canvas.width = outputSize;
  canvas.height = outputSize;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    image,
    completedCrop.x * scaleX,
    completedCrop.y * scaleY,
    completedCrop.width * scaleX,
    completedCrop.height * scaleY,
    0,
    0,
    outputSize,
    outputSize
  );

  return canvas.toDataURL("image/jpeg", 0.9);
}

export function useEditSellerProfileDrawer() {
  const { sellerProfile, updateSellerProfile, isDrawerOpen, closeDrawer } = useSellerProfile();

  const fileInputRef = useRef(null);
  const imgRef = useRef(null);
  const toastTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  const [form, setForm] = useState({
    email: "",
    storeName: "",
    storeBio: "",
    storePhone: "",
    storeAddress: "Batam, Indonesia",
    storeLogo: DEFAULT_LOGO,
  });
  const [anchor, setAnchor] = useState(DEFAULT_STORE_ANCHOR);
  const [pin, setPin] = useState(() => {
    const init = getInitialStorePin(DEFAULT_STORE_ANCHOR, "seller-init", STORE_RADIUS_LIMIT_M);
    return {
      lat: init.lat,
      lng: init.lng,
      distanceMeters: init.distanceMeters,
      clamped: false,
    };
  });
  const [errorMsg, setErrorMsg] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  const [selectedImageForCrop, setSelectedImageForCrop] = useState(null);
  const [crop, setCrop] = useState(INITIAL_CROP);
  const [completedCrop, setCompletedCrop] = useState(null);

  const resetCropState = useCallback(() => {
    setSelectedImageForCrop(null);
    setCrop(INITIAL_CROP);
    setCompletedCrop(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;

    setForm({
      email: sellerProfile.email,
      storeName: sellerProfile.storeName,
      storeBio: sellerProfile.storeBio,
      storePhone: sellerProfile.storePhone,
      storeAddress: sellerProfile.storeAddress,
      storeLogo: sellerProfile.storeLogo || DEFAULT_LOGO,
    });
    setErrorMsg("");
    setSavedNotice(false);
    resetCropState();

    let active = true;
    async function syncMap() {
      const savedAnchor =
        typeof sellerProfile.storeAnchorLat === "number" &&
        typeof sellerProfile.storeAnchorLng === "number"
          ? { lat: sellerProfile.storeAnchorLat, lng: sellerProfile.storeAnchorLng }
          : await geocodeAddressToCoord(sellerProfile.storeAddress, DEFAULT_STORE_ANCHOR);

      if (!active) return;
      setAnchor(savedAnchor);

      if (
        typeof sellerProfile.storeLat === "number" &&
        typeof sellerProfile.storeLng === "number"
      ) {
        const clamped = clampToStoreRadius(
          savedAnchor,
          { lat: sellerProfile.storeLat, lng: sellerProfile.storeLng },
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
          savedAnchor,
          sellerProfile.email || sellerProfile.storeName || "seller-pin",
          STORE_RADIUS_LIMIT_M
        );
        setPin({
          lat: initial.lat,
          lng: initial.lng,
          distanceMeters: Math.round(distanceBetweenMeters(savedAnchor, initial)),
          clamped: false,
        });
      }
    }

    syncMap();
    return () => {
      active = false;
    };
  }, [isDrawerOpen, sellerProfile, resetCropState]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const prevOverflow = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (selectedImageForCrop) resetCropState();
      else closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isDrawerOpen, selectedImageForCrop, resetCropState, closeDrawer]);

  const handleImageChange = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Pilih file gambar (JPG, PNG, atau WEBP).");
      e.target.value = "";
      return;
    }

    setErrorMsg("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSelectedImageForCrop(reader.result);
        setCrop(INITIAL_CROP);
        setCompletedCrop(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }, []);

  const onImageLoad = useCallback((e) => {
    const { width, height } = e.currentTarget;
    if (!width || !height) return;
    const initialCrop = centerCrop(
      makeAspectCrop({ unit: "%", width: 80 }, 1, width, height),
      width,
      height
    );
    setCrop(initialCrop);
    setCompletedCrop(initialCrop);
  }, []);

  const handleSaveCroppedImage = useCallback(() => {
    const croppedUrl = getCroppedDataUrl(imgRef.current, completedCrop || crop);
    if (!croppedUrl) return;
    setForm((prev) => ({ ...prev, storeLogo: croppedUrl }));
    resetCropState();
  }, [completedCrop, crop, resetCropState]);

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      const trimmedName = form.storeName.trim();
      const trimmedAddress = form.storeAddress.trim();

      if (!trimmedName) {
        setErrorMsg("Nama toko wajib diisi sebelum menyimpan perubahan.");
        return;
      }
      if (!trimmedAddress) {
        setErrorMsg("Alamat toko wajib diisi sebelum menyimpan perubahan.");
        return;
      }

      setErrorMsg("");
      const finalPin = clampToStoreRadius(anchor, pin, STORE_RADIUS_LIMIT_M);

      updateSellerProfile({
        storeName: trimmedName,
        storeBio: form.storeBio.trim(),
        storePhone: form.storePhone.trim(),
        storeAddress: trimmedAddress,
        storeLogo: form.storeLogo || DEFAULT_LOGO,
        storeAnchorLat: anchor.lat,
        storeAnchorLng: anchor.lng,
        storeLat: finalPin.lat,
        storeLng: finalPin.lng,
      });

      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);

      setSavedNotice(true);
      setToastOpen(true);

      closeTimerRef.current = setTimeout(() => {
        setSavedNotice(false);
        closeDrawer();
      }, 550);

      toastTimerRef.current = setTimeout(() => setToastOpen(false), 2600);
    },
    [anchor, closeDrawer, form, pin, updateSellerProfile]
  );

  return {
    isDrawerOpen,
    closeDrawer,
    fileInputRef,
    imgRef,
    form,
    setForm,
    anchor,
    pin,
    setPin,
    errorMsg,
    clearError: () => setErrorMsg(""),
    savedNotice,
    toastOpen,
    selectedImageForCrop,
    crop,
    setCrop,
    setCompletedCrop,
    resetCropState,
    handleImageChange,
    onImageLoad,
    handleSaveCroppedImage,
    handleSubmit,
  };
}