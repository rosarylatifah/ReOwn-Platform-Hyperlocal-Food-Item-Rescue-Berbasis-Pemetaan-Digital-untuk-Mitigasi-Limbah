"use client";

import React from "react";
import { Camera } from "lucide-react";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

const inputClass =
  "w-full rounded-xl border-[1.5px] border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-[#D85834] focus:outline-none disabled:bg-stone-100 disabled:text-stone-500";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80";

export default function EditProfileFormFields({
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
          alt={form.name || "Foto Profil"}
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
            <Camera size={14} /> Ubah Foto Profil
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold text-stone-800">
          Nama Lengkap
        </label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="Nama lengkap kamu"
          required
          className={inputClass}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold text-stone-800">
          Email
        </label>
        <input
          type="email"
          value={form.email}
          disabled
          className={inputClass}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold text-stone-800">
          Nomor Telepon
        </label>
        <input
          type="tel"
          value={form.phone}
          onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
          placeholder="08xxxxxxxxxx"
          className={inputClass}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold text-stone-800">
          Alamat
        </label>
        <input
          type="text"
          value={form.address}
          onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
          placeholder="Kota / Kecamatan, Batam"
          className={inputClass}
        />
      </div>
    </div>
  );
}