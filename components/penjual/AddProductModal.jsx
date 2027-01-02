"use client";

import React, { useEffect, useState } from "react";
import { X, MapPin } from "lucide-react";
import { fraunces } from "@/lib/fonts";
import { compressImage } from "@/lib/productHelper";
import { validateExpiry } from "@/lib/pembeli/productExpiry";
import dynamic from "next/dynamic";
import Dropdown from "@/components/ui/Dropdown";

const LocationPicker = dynamic(() => import("@/components/penjual/LocationPicker"), {
  ssr: false,
  loading: () => <div className="h-[260px] rounded-xl bg-stone-100" />,
});

const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600";
const fieldClass =
  "box-border w-full rounded-xl border-2 border-stone-200 bg-white px-3 py-2.5 text-[13px] text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-[#F23A10] focus-visible:ring-4 focus-visible:ring-[#16A34A]/30 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500";
const errClass = "mt-1 text-xs font-medium text-red-600";

export default function ProductModal({
  isOpen,
  onClose,
  editingProductId,
  formData,
  setFormData,
  onSubmit,
}) {
  const [uploadMsg, setUploadMsg] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  // Kunci scroll halaman belakang selama modal terbuka
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Bersihkan status upload saat modal dibuka/ditutup
  useEffect(() => {
    if (!isOpen) {
      setUploadMsg("");
      setIsUploading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isFood = formData.category === "Makanan";
  const segeraAt = formData.segeraAt ?? "";
  const urgencyAt = formData.urgencyAt ?? "";
  const expiryAt = formData.expiryAt ?? "";

  const errors = validateExpiry(formData);
  const expiryErr = expiryAt ? errors.expiryAt : null;
  const urgencyErr = urgencyAt ? errors.urgencyAt : null;
  const segeraErr =
    isFood && segeraAt && urgencyAt && new Date(segeraAt) >= new Date(urgencyAt)
      ? "Waktu mulai Segera harus sebelum waktu masuk Mendesak."
      : null;

  const useCustomMap = !!formData.useCustomMap;

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center overflow-y-auto bg-black/50 p-5 backdrop-blur-sm">
      <div className="relative my-auto w-full max-w-[480px] rounded-[22px] bg-white p-6 shadow-[8px_10px_8px_-2px_rgba(0,0,0,0.35)]">
        <div className="mb-5 flex items-center justify-between">
          <h3 className={`${fraunces.className} m-0 text-lg font-extrabold uppercase tracking-tight text-stone-900`}>
            {editingProductId ? "Edit Produk" : "Tambah Produk Baru"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex rounded-full p-1.5 text-stone-500 transition-colors hover:bg-[#95F57C] hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#16A34A]"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
          <div>
            <label className={labelClass}>Nama Produk</label>
            <input
              type="text"
              placeholder="Misal: Roti Donat Surplus / Baju Preloved"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass}>Deskripsi Produk</label>
            <textarea
              rows="2"
              placeholder="Misal: Roti masih empuk, sisa panggangan sore ini."
              value={formData.description || ""}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className={fieldClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Kategori</label>
              <Dropdown
                variant="field"
                value={formData.category}
                onChange={(v) => setFormData({ ...formData, category: v })}
                label="Kategori"
                options={[{ value: "Makanan", label: "Makanan" }, { value: "Barang", label: "Barang" }]}
              />
            </div>
            <div>
              <label className={labelClass}>Status Produk</label>
              <Dropdown
                variant="field"
                value={formData.status || "Aktif"}
                onChange={(v) => setFormData({ ...formData, status: v })}
                label="Status produk"
                options={[{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }]}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Harga Normal (Rp)</label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="15000"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value.replace(/[^0-9]/g, "") })}
              className={fieldClass}
            />
          </div>

          {isFood && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Harga Diskon Segera (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="8000"
                  value={formData.discountPrice || ""}
                  onChange={(e) => setFormData({ ...formData, discountPrice: e.target.value.replace(/[^0-9]/g, "") })}
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Stok</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="5"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value.replace(/[^0-9]/g, "") })}
                  className={fieldClass}
                />
              </div>
            </div>
          )}

          {!isFood && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Urgensi</label>
                <Dropdown
                  variant="field"
                  value={formData.urgency}
                  onChange={(v) => setFormData({ ...formData, urgency: v })}
                  label="Urgensi"
                  options={[
                    { value: "Normal", label: "Normal" },
                    { value: "Segera", label: "Segera" },
                    { value: "Mendesak", label: "Mendesak" },
                  ]}
                />
              </div>
              <div>
                <label className={labelClass}>Stok</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="5"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value.replace(/[^0-9]/g, "") })}
                  className={fieldClass}
                />
              </div>
            </div>
          )}

          {!isFood && (
            <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-[#FFF7E9] p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-stone-800">
                <input
                  type="checkbox"
                  checked={!!formData.autoSchedule}
                  onChange={(e) => setFormData({ ...formData, autoSchedule: e.target.checked })}
                  className="h-4 w-4 accent-[#F23A10]"
                />
                Ubah status otomatis sesuai jadwal (opsional)
              </label>

              {formData.autoSchedule && (
                <>
                  <div>
                    <label className={labelClass}>Harga Diskon Segera (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Kosongkan = 50% dari harga normal"
                      value={formData.discountPrice || ""}
                      onChange={(e) => setFormData({ ...formData, discountPrice: e.target.value.replace(/[^0-9]/g, "") })}
                      className={fieldClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Mulai Segera (diskon)</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="date" value={formData.segeraDate || ""}
                        onChange={(e) => setFormData({ ...formData, segeraDate: e.target.value })} className={fieldClass} />
                      <input type="time" value={formData.segeraTime || ""}
                        onChange={(e) => setFormData({ ...formData, segeraTime: e.target.value })} className={fieldClass} />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Mulai Mendesak (gratis)</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="date" value={formData.mendesakDate || ""}
                        onChange={(e) => setFormData({ ...formData, mendesakDate: e.target.value })} className={fieldClass} />
                      <input type="time" value={formData.mendesakTime || ""}
                        onChange={(e) => setFormData({ ...formData, mendesakTime: e.target.value })} className={fieldClass} />
                    </div>
                  </div>

                  <p className="text-xs text-stone-600">
                    Jam boleh dikosongkan, otomatis jam 00.00 di tanggal itu. Salah satu tahap boleh dilewati.
                    Status manual dikunci selama opsi ini aktif.
                  </p>
                </>
              )}
            </div>
          )}

          {isFood && (
            <div className="flex flex-col gap-3.5 rounded-2xl border border-amber-200 bg-[#FFF7E9] p-3.5">
              <div>
                <label className={labelClass} htmlFor="pm-segera">Mulai Segera (Diskon)</label>
                <input
                  id="pm-segera"
                  type="datetime-local"
                  value={segeraAt}
                  onChange={(e) => setFormData({ ...formData, segeraAt: e.target.value })}
                  aria-invalid={segeraErr ? true : undefined}
                  className={fieldClass}
                />
                {segeraErr && <p className={errClass} role="alert">{segeraErr}</p>}
                <p className="mt-1 text-xs text-stone-600">
                  Opsional. Sebelum waktu ini status <b>Normal</b> (harga normal). Kosongkan untuk otomatis <b>12 jam sebelum Mendesak</b>.
                </p>
              </div>

              <div>
                <label className={labelClass} htmlFor="pm-urgency">Mulai Mendesak (Gratis)</label>
                <input
                  id="pm-urgency"
                  type="datetime-local"
                  value={urgencyAt}
                  onChange={(e) => setFormData({ ...formData, urgencyAt: e.target.value })}
                  aria-invalid={urgencyErr ? true : undefined}
                  className={fieldClass}
                />
                {urgencyErr && <p className={errClass} role="alert">{urgencyErr}</p>}
                <p className="mt-1 text-xs text-stone-600">
                  Opsional. Saat batas ini tercapai, status jadi <b>Mendesak (Gratis)</b>. Kosongkan untuk otomatis <b>8 jam sebelum kadaluarsa</b>.
                </p>
              </div>

              <div>
                <label className={labelClass} htmlFor="pm-expiry">Batas Kadaluarsa</label>
                <input
                  id="pm-expiry"
                  type="datetime-local"
                  required
                  value={expiryAt}
                  onChange={(e) => setFormData({ ...formData, expiryAt: e.target.value })}
                  aria-invalid={expiryErr ? true : undefined}
                  className={fieldClass}
                />
                {expiryErr && <p className={errClass} role="alert">{expiryErr}</p>}
                <p className="mt-1 text-xs text-stone-600">
                  Produk yang sudah melewati batas ini otomatis di-takedown dari etalase pembeli.
                </p>
              </div>
            </div>
          )}

          {/* LOKASI OPSIONAL: default pakai lokasi Profil Toko */}
          <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-stone-800">
              <input
                type="checkbox"
                checked={useCustomMap}
                onChange={(e) =>
                  setFormData((f) => ({
                    ...f,
                    useCustomMap: e.target.checked,
                    ...(e.target.checked ? {} : { geoSource: "profile", gpsLat: null, gpsLng: null }),
                  }))
                }
                className="h-4 w-4 accent-[#F23A10]"
              />
              Atur lokasi khusus di peta (opsional)
            </label>

            {!useCustomMap ? (
              <p className="flex items-start gap-2 text-xs text-stone-600">
                <MapPin size={14} className="mt-0.5 shrink-0 text-[#F23A10]" />
                <span>
                  Otomatis menggunakan lokasi asli dari <b>Profil Toko</b> kamu. Centang opsi di atas jika produk ini berada di titik lokasi yang berbeda.
                </span>
              </p>
            ) : (
              <LocationPicker
                labelClass={labelClass}
                fieldClass={fieldClass}
                location={formData.location}
                point={formData.gpsLat != null ? { lat: formData.gpsLat, lng: formData.gpsLng } : null}
                onText={(t) => setFormData((f) => ({ ...f, location: t }))}
                onPick={(p, name) =>
                  setFormData((f) => ({
                    ...f,
                    geoSource: "gps",
                    gpsLat: p.lat,
                    gpsLng: p.lng,
                    ...(name ? { location: name } : {}),
                  }))
                }
              />
            )}
          </div>

          <div>
            <label className={labelClass}>Gambar Produk (Opsional)</label>
            <input
              type="file"
              accept="image/*"
              disabled={isUploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploadMsg("");
                setIsUploading(true);
                try {
                  const dataUrl = await compressImage(file);
                  const blob = await (await fetch(dataUrl)).blob();
                  const fd = new FormData();
                  fd.append("file", blob, "foto.jpg");
                  const res = await fetch("/api/upload", { method: "POST", body: fd });
                  const body = await res.json().catch(() => ({}));
                  if (!res.ok || !body.url) {
                    setUploadMsg(body.error || "Gagal mengunggah foto.");
                    return;
                  }
                  setFormData((f) => ({ ...f, image: body.url }));
                } catch {
                  setUploadMsg("Gagal mengunggah foto.");
                } finally {
                  setIsUploading(false);
                }
              }}
              className={fieldClass}
            />

            {isUploading && (
              <p className="mt-1.5 text-xs font-semibold text-amber-700">
                Mengunggah foto, mohon tunggu sebentar...
              </p>
            )}
            {uploadMsg && <p className={errClass} role="alert">{uploadMsg}</p>}
            {formData.image && (
              <img src={formData.image} alt="Pratinjau" className="mt-2 h-24 w-24 rounded-xl object-cover" />
            )}
          </div>

          <button
            type="submit"
            disabled={isUploading}
            className="mt-2.5 rounded-xl bg-[#F23A10] px-3 py-3 text-[13px] font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#95F57C] hover:text-stone-900 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:bg-[#F23A10] disabled:hover:text-white"
          >
            {isUploading
              ? "Mengunggah foto..."
              : editingProductId
                ? "Simpan Perubahan"
                : "Publikasi Produk"}
          </button>
        </form>
      </div>
    </div>
  );
}