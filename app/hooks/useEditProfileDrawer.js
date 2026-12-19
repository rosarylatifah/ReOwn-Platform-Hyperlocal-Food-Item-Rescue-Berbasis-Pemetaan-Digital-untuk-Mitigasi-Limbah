"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useProfile } from "@/app/context/profile";

const INITIAL_CROP = {
  unit: "%",
  width: 80,
  height: 80,
  x: 10,
  y: 10,
};

function getCroppedDataUrl(image, completedCrop) {
  if (!image || !completedCrop?.width || !completedCrop?.height) return null;

  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;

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

export function useEditProfileDrawer() {
  const { profile, updateProfile, isDrawerOpen, closeDrawer } = useProfile();
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const fileInputRef = useRef(null);
  const imgRef = useRef(null);
  const toastTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    avatar: "",
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  const [selectedImageForCrop, setSelectedImageForCrop] = useState(null);
  const [crop, setCrop] = useState(INITIAL_CROP);
  const [completedCrop, setCompletedCrop] = useState(null);

  const resetCropState = useCallback(() => {
    setSelectedImageForCrop(null);
    setCrop(INITIAL_CROP);
    setCompletedCrop(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const current = profileRef.current || {};
    const buyer = current.buyer || {};

    setForm({
      name: buyer.name ?? current.name ?? "",
      email: buyer.email ?? current.email ?? "",
      phone: buyer.phone ?? current.phone ?? "",
      address: buyer.address ?? current.address ?? "Batam, Indonesia",
      avatar: buyer.avatar ?? current.avatar ?? "",
    });
    setSavedNotice(false);
    resetCropState();
  }, [isDrawerOpen, resetCropState]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const prevOverflow = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (selectedImageForCrop) {
        resetCropState();
      } else {
        closeDrawer();
      }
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
    setCompletedCrop({
      unit: "px",
      x: width * 0.1,
      y: height * 0.1,
      width: Math.min(width, height) * 0.8,
      height: Math.min(width, height) * 0.8,
    });
  }, []);

  const handleSaveCroppedImage = useCallback(() => {
    const croppedUrl = getCroppedDataUrl(imgRef.current, completedCrop);
    if (!croppedUrl) return;
    setForm((prev) => ({ ...prev, avatar: croppedUrl }));
    resetCropState();
  }, [completedCrop, resetCropState]);

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      const trimmedName = form.name.trim();
      const trimmedPhone = form.phone.trim();
      const trimmedAddress = form.address.trim() || "Batam, Indonesia";

      updateProfile({
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
        avatar: form.avatar,
        buyer: {
          ...(profileRef.current?.buyer || {}),
          name: trimmedName,
          phone: trimmedPhone,
          address: trimmedAddress,
          avatar: form.avatar,
        },
      });

      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);

      setSavedNotice(true);
      setToastOpen(true);

      closeTimerRef.current = setTimeout(() => {
        setSavedNotice(false);
        closeDrawer();
      }, 550);

      toastTimerRef.current = setTimeout(() => {
        setToastOpen(false);
      }, 2600);
    },
    [form, updateProfile, closeDrawer]
  );

  return {
    isDrawerOpen,
    closeDrawer,
    fileInputRef,
    imgRef,
    form,
    setForm,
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