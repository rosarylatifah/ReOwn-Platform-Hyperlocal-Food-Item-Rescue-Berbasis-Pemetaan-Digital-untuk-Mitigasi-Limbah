"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Pencil, Trash2, X } from "lucide-react";

export default function AvatarPreviewModal({
  isOpen,
  src,
  title,
  hasCustomImage,
  onClose,
  onEdit,
  onRemove,
}) {
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || "Foto Profil"}
    >
      <div
        className="w-full max-w-[320px] overflow-hidden rounded-2xl bg-stone-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-square w-full bg-stone-800">
          <img
            src={src}
            alt={title || "Foto Profil"}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 via-black/35 to-transparent px-4 py-3">
            <p className="truncate text-sm font-semibold text-white">
              {title || "Foto Profil"}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup preview foto"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/90 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-stone-200 bg-white">
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onEdit?.();
            }}
            className="flex items-center justify-center gap-2 py-3.5 text-sm font-semibold text-[#D85834] transition-colors hover:bg-[#FBE9E2]/60"
          >
            <Pencil size={16} /> Edit
          </button>
          <button
            type="button"
            disabled={!hasCustomImage}
            onClick={() => {
              onRemove?.();
              onClose?.();
            }}
            className={`flex items-center justify-center gap-2 py-3.5 text-sm font-semibold transition-colors ${
              hasCustomImage
                ? "text-red-600 hover:bg-red-50"
                : "cursor-not-allowed text-stone-300"
            }`}
          >
            <Trash2 size={16} /> Hapus
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}