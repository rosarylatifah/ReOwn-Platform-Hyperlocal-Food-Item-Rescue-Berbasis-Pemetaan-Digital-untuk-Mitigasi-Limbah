"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, ShieldAlert, X } from "lucide-react";
import { compressImage } from "@/lib/productsStore";
import { submitProductAppeal } from "@/lib/penjual/productAppeals";
import { fraunces } from "@/lib/fonts";

const MAX_PHOTOS = 3;

export default function ProductAppealModal({ product, reason, onClose, onSubmitted }) {
  const [message, setMessage] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const addPhotos = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, MAX_PHOTOS - photos.length);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    try {
      const done = await Promise.all(files.map((f) => compressImage(f, 800, 0.7)));
      setPhotos((p) => [...p, ...done].slice(0, MAX_PHOTOS));
      setError("");
    } catch {
      setError("Foto gagal dibaca. Coba file lain.");
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (message.trim().length < 10) {
      setError("Jelaskan alasanmu minimal 10 karakter.");
      return;
    }
    const res = await submitProductAppeal({
      productId: product.id,
      productName: product.name,
      message,
      evidence: photos,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSent(true);
    onSubmitted?.(product);
  };

  return (
    <div
      className="fixed inset-0 z-[1000] grid place-items-center bg-stone-900/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ajukan banding produk"
        className="flex max-h-[92vh] w-full max-w-[480px] flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.25)]"
      >
        <div className="flex items-start justify-between gap-3 px-6 pb-2 pt-6">
          <h2 className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>Ajukan banding</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-2">
          {sent ? (
            <div role="status" className="rounded-2xl bg-green-50 px-4 py-4 text-sm text-green-800">
              <b>Banding terkirim.</b>
              <p className="mt-1">
                Admin akan meninjau bandingmu untuk produk “{product.name}”. Statusnya bisa dilihat di kartu produk ini.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-snug text-red-700">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert size={14} /> {product.name}
                </p>
                <p className="mt-1">
                  <b>Alasan takedown:</b> {reason}
                </p>
              </div>

              <label htmlFor="appeal-msg" className="mt-4 block text-[13px] font-bold text-stone-900">
                Jelaskan kenapa kamu merasa ini keliru
              </label>
              <textarea
                id="appeal-msg"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setError("");
                }}
                placeholder="Contoh: foto sudah saya ganti dan tanggal kedaluwarsa sudah diperbarui."
                className="mt-1 w-full resize-y rounded-xl border border-stone-200 bg-[#FBF9F7] px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#FF7A1A] focus:outline-none focus:ring-2 focus:ring-[#FF7A1A]/30"
              />

              <p className="mt-4 text-[13px] font-bold text-stone-900">
                Bukti <span className="font-normal text-stone-500">(opsional, maksimal {MAX_PHOTOS} foto)</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {photos.map((src, i) => (
                  <div key={i} className="relative h-20 w-20 overflow-hidden rounded-xl ring-1 ring-stone-200">
                    <img src={src} alt={`Bukti ${i + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((p) => p.filter((_, k) => k !== i))}
                      aria-label={`Hapus bukti ${i + 1}`}
                      className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-stone-900/70 text-white"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="grid h-20 w-20 place-items-center rounded-xl border-2 border-dashed border-stone-300 text-stone-500 transition-colors hover:border-[#FF7A1A] hover:text-[#FF7A1A] disabled:opacity-50"
                  >
                    <ImagePlus size={22} />
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={addPhotos} />
              </div>

              {error && (
                <p role="alert" className="mt-3 text-xs font-medium text-red-600">
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 pb-6 pt-4">
          {sent ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#FF7A1A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF6200]"
            >
              Tutup
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-stone-300 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={send}
                disabled={busy}
                className="rounded-xl bg-[#FF7A1A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF6200] disabled:opacity-60"
              >
                Kirim banding
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}