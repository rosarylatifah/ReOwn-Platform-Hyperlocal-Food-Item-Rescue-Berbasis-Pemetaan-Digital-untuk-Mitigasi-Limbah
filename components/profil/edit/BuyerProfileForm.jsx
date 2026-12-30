"use client";

import React from "react";
import { Camera, Lock, Mail, Phone, MapPin, User } from "lucide-react";

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

const inputClass =
  "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-[#D85834]";

const lockedInputClass =
  "w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-sm text-stone-500 outline-none";

export default function BuyerProfileForm({
  form,
  setForm,
  fileInputRef,
  onImageChange,
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 pb-1">
        <img
          src={form.avatar || DEFAULT_AVATAR}
          alt={form.name || "Foto Profil Pembeli"}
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
            <Camera size={14} /> Ubah &amp; Crop Foto Profil
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <User size={13} className="text-[#D85834]" /> Nama Lengkap
        </label>
        <input
          type="text"
          required
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="Nama lengkap kamu"
          className={inputClass}
        />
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
          <Phone size={13} className="text-[#D85834]" /> Nomor Telepon
        </label>
        <input
          type="tel"
          value={form.phone}
          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
          placeholder="08xxxxxxxxxx"
          className={inputClass}
        />
      </div>

      <div>
        <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <MapPin size={13} className="text-[#D85834]" /> Alamat
        </label>
        <input
          type="text"
          value={form.address}
          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          placeholder="Kota / Kecamatan, Batam"
          className={inputClass}
        />
      </div>
    </div>
  );
}