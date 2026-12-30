"use client";

import React from "react";
import ReactCrop from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { fraunces } from "@/lib/fonts";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

export default function EditAvatarCropModal({
  selectedImageForCrop,
  crop,
  setCrop,
  setCompletedCrop,
  imgRef,
  onImageLoad,
  onCancel,
  onSaveCrop,
}) {
  if (!selectedImageForCrop) return null;

  return (
    <div  className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sesuaikan Foto Profil"
        className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl"
      >
        <h3 className={`${fraunces.className} mb-2 text-lg font-extrabold text-stone-900`}>
          Sesuaikan Foto Profil
        </h3>
        <p className="mb-4 text-xs text-stone-500">
          Geser atau ubah ukuran kotak untuk memotong foto sesuai keinginanmu.
        </p>

        <div className="flex max-h-[60vh] justify-center overflow-auto rounded-xl bg-stone-100 p-2">
          <ReactCrop
            crop={crop}
            onChange={(c) => setCrop(c)}
            onComplete={(c) => setCompletedCrop(c)}
            aspect={1}
            circularCrop
          >
            <img
              ref={imgRef}
              alt="Crop preview"
              src={selectedImageForCrop}
              onLoad={onImageLoad}
              style={{ maxHeight: "50vh" }}
            />
          </ReactCrop>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className={`rounded-full border-[1.5px] border-stone-300 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 ${focusRing}`}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onSaveCrop}
            className={`rounded-full bg-stone-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D85834] ${focusRing}`}
          >
            Potong &amp; Simpan
          </button>
        </div>
      </div>
    </div>
  );
}