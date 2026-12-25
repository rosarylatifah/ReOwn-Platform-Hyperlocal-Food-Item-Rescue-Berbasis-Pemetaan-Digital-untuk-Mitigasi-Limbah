"use client";

const OPTIONS = [
  ["showPhone", "Tampilkan nomor HP di profil toko"],
  ["showAddress", "Tampilkan alamat di profil toko"],
];

export default function StoreDisplayFields({ form, setForm }) {
  return (
    <div className="space-y-3 text-xs font-bold text-stone-800">
      {OPTIONS.map(([key, label]) => (
        <label key={key} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={!!form[key]}
            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
            className="accent-[#D85834]"
          />
          {label}
        </label>
      ))}
    </div>
  );
}
