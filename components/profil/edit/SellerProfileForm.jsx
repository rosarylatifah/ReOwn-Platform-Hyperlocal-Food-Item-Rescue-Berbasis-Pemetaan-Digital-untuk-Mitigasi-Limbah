"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Camera, Lock, Mail, Phone, Store, MapPin } from "lucide-react";
import StoreDisplayFields from "@/components/profil/edit/StoreDisplayFields";

const StoreRadiusMap = dynamic(() => import("@/components/penjual/StoreRadiusMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[220px] place-items-center rounded-2xl border border-stone-200 bg-stone-100 text-xs font-medium text-stone-500">
      Memuat peta radius...
    </div>
  ),
});

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

const inputClass =
  "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-[#D85834]";

const lockedInputClass =
  "w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-sm text-stone-500 outline-none";

export default function SellerStoreForm({
  form,
  setForm,
  fileInputRef,
  onImageChange,
  onClearError,
  anchor,
  pin,
  onAnchorChange,
  onPinChange,
  radiusMeters,
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 pb-1">
        <img
          src={form.storeLogo || DEFAULT_AVATAR}
          alt={form.storeName || "Logo Toko"}
          className="h-16 w-16 shrink-0 rounded-full border-2 border-[#D85834] object-cover"
        />
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={onImageChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-2 rounded-full border border-[#D85834] bg-white px-4 py-2 text-xs font-bold text-[#D85834] transition-colors hover:bg-[#FBE9E2] ${focusRing}`}
          >
            <Camera size={14} /> Ubah &amp; Crop Logo Toko
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-700">
          <Mail size={13} className="text-stone-500" /> Email Akun
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-stone-400">
            <Lock size={11} /> Terkunci
          </span>
        </label>
        <input
          type="email"
          value={form.email || "-"}
          disabled
          readOnly
          className={lockedInputClass}
        />
      </div>

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <Store size={13} className="text-[#D85834]" /> Nama Toko (Publik){" "}
          <span className="text-[#D85834]">*</span>
        </label>
        <input
          type="text"
          required
          value={form.storeName}
          onChange={(e) => {
            onClearError?.();
            setForm((f) => ({ ...f, storeName: e.target.value }));
          }}
          placeholder="Contoh: Dapur Mama Zara"
          className={inputClass}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-stone-800">
          Bio Toko <span className="font-normal text-stone-400">(Opsional)</span>
        </label>
        <textarea
          rows={3}
          maxLength={220}
          value={form.storeBio}
          onChange={(e) => setForm((f) => ({ ...f, storeBio: e.target.value }))}
          placeholder="Ceritakan singkat tentang toko atau produk rescue yang kamu tawarkan..."
          className={`${inputClass} resize-none`}
        />
        <div className="mt-1 text-right text-[11px] text-stone-400">
          {form.storeBio.length}/220
        </div>
      </div>

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <Phone size={13} className="text-[#D85834]" /> Nomor HP Toko
        </label>
        <input
          type="tel"
          value={form.storePhone}
          onChange={(e) => setForm((f) => ({ ...f, storePhone: e.target.value }))}
          placeholder="Contoh: 081234567890"
          className={inputClass}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-stone-800">
          Alamat Toko <span className="text-[#D85834]">*</span>
        </label>
        <input
          type="text"
          required
          value={form.storeAddress}
          onChange={(e) => {
            onClearError?.();
            setForm((f) => ({ ...f, storeAddress: e.target.value }));
          }}
          placeholder="Kota / Kecamatan, Batam"
          className={inputClass}
        />
      </div>

      <StoreDisplayFields form={form} setForm={setForm} />

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <MapPin size={14} className="text-[#D85834]" />
          Pin Lokasi Toko (~{pin.distanceMeters ?? 0} m / maks. {radiusMeters} m)
        </label>
        <p className="mb-2 text-[11px] text-stone-500">
          Geser <b>titik hitam</b> atau klik peta untuk memindahkan area toko. <b>Pin oren</b> otomatis diacak sistem dalam radius {radiusMeters} m.
        </p>
        <StoreRadiusMap
          anchor={anchor}
          pin={pin}
          onAnchorChange={onAnchorChange}
          onPinChange={onPinChange}
          radiusMeters={radiusMeters}
        />
      </div>
    </div>
  );
}