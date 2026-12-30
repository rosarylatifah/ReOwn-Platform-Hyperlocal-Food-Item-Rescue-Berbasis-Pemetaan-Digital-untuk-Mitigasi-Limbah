"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { centerCrop, makeAspectCrop } from "react-image-crop";
import { useBuyerProfile } from "@/app/context/buyerProfile";

const DEFAULT_AVATAR =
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

export function useEditBuyerProfileDrawer() {
  const { buyerProfile, updateBuyerProfile, isDrawerOpen, closeDrawer } = useBuyerProfile();

  const fileInputRef = useRef(null);
  const imgRef = useRef(null);
  const toastTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "Batam, Indonesia",
    avatar: DEFAULT_AVATAR,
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
      name: buyerProfile.name,
      email: buyerProfile.email,
      phone: buyerProfile.phone,
      address: buyerProfile.address,
      avatar: buyerProfile.avatar || DEFAULT_AVATAR,
    });
    setErrorMsg("");
    setSavedNotice(false);
    resetCropState();
  }, [isDrawerOpen, buyerProfile, resetCropState]);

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
    setForm((prev) => ({ ...prev, avatar: croppedUrl }));
    resetCropState();
  }, [completedCrop, crop, resetCropState]);

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      setErrorMsg("");

      updateBuyerProfile({
        name: form.name.trim() || buyerProfile.name,
        phone: form.phone.trim(),
        address: form.address.trim() || "Batam, Indonesia",
        avatar: form.avatar || DEFAULT_AVATAR,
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
    [buyerProfile.name, closeDrawer, form, updateBuyerProfile]
  );

  return {
    isDrawerOpen,
    closeDrawer,
    fileInputRef,
    imgRef,
    form,
    setForm,
    errorMsg,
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