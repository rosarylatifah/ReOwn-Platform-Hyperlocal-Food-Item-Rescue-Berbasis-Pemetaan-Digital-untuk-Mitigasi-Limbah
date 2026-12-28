"use client";

import { useEffect, useState } from "react";

const compress = (file) => new Promise((resolve, reject) => {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    resolve(c.toDataURL("image/jpeg", 0.8));
  };
  img.onerror = reject;
  img.src = url;
});

export default function SellerSanction() {
  const [info, setInfo] = useState(null);
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [images, setImages] = useState([]);
const pick = async (e) => {
  const list = [...e.target.files];
  e.target.value = "";
  if (images.length + list.length > 3) return setError("Maksimal 3 foto.");
  if (list.some((f) => !f.type.startsWith("image/") || f.size > 5 * 1024 * 1024))
    return setError("Hanya foto, maksimal 5 MB per file.");
  try {
    const out = await Promise.all(list.map(compress));
    setImages((x) => [...x, ...out]);
    setError("");
  } catch {
    setError("Foto tidak bisa dibaca.");
  }
};

  const load = () =>
    fetch("/api/seller-appeal", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null)).then(setInfo).catch(() => {});

  useEffect(() => {
    load();
    const show = (e) => { setNotice(String(e.detail)); load(); };
    window.addEventListener("reown:notice", show);
    return () => window.removeEventListener("reown:notice", show);
  }, []);

  const send = async () => {
    const r = await fetch("/api/seller-appeal", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, images })
    });
    if (!r.ok) return setError((await r.json().catch(() => ({}))).error || "Gagal mengirim.");
    setOpen(false);
    load();
  };

  const overlay = "fixed inset-0 z-[1001] flex items-center justify-center bg-black/50 p-4";
  const box = "w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl";
  const primary = "rounded-full bg-[#D95A36] px-4 py-2 text-sm font-semibold text-white";

  return (
    <>
      {info?.blocked && (
        <div className="fixed inset-x-4 bottom-4 z-[900] mx-auto flex max-w-xl flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-800">{info.blocked}</p>
          {info.pending
            ? <span className="shrink-0 text-sm font-semibold text-stone-600">Banding diproses</span>
            : <button type="button" onClick={() => setOpen(true)} className={`${primary} shrink-0`}>Ajukan banding</button>}
        </div>
      )}

      {open && (
        <div className={overlay}>
          <div role="dialog" aria-modal="true" className={box}>
            <h3 className="text-lg font-bold text-stone-900">Ajukan banding</h3>
            <textarea rows={5} maxLength={900} value={text} onChange={(e) => { setText(e.target.value); setError(""); }}
              placeholder="Jelaskan kenapa sanksi ini perlu ditinjau ulang."
              className="mt-3 w-full rounded-xl border border-stone-300 p-3 text-sm text-stone-900" />
            <p className="mt-3 text-xs font-semibold text-stone-600">Bukti foto ({images.length}/3)</p>
<div className="mt-1 flex flex-wrap gap-2">
  {images.map((src, i) => (
    <button key={i} type="button" aria-label="Hapus foto" onClick={() => setImages((x) => x.filter((_, n) => n !== i))} className="relative">
      <img src={src} alt={`Bukti ${i + 1}`} className="h-16 w-16 rounded-lg object-cover" />
      <span className="absolute -right-1 -top-1 rounded-full bg-stone-900 px-1.5 text-xs text-white">×</span>
    </button>
  ))}
</div>
{images.length < 3 && <input type="file" accept="image/*" multiple onChange={pick} className="mt-2 w-full text-sm text-stone-700" />}
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm font-semibold text-stone-700">Batal</button>
              <button type="button" onClick={send} className={primary}>Kirim</button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className={overlay}>
          <div role="alertdialog" aria-modal="true" className={`${box} text-center`}>
            <p className="text-sm text-stone-800">{notice}</p>
            {info?.blocked && !info.pending && (
  <button type="button" onClick={() => { setNotice(""); setOpen(true); }} className={`${primary} mr-2 mt-4`}>
    Ajukan banding
  </button>
)}
            <button type="button" onClick={() => setNotice("")} className={`${primary} mt-4`}>Mengerti</button>
          </div>
        </div>
      )}
    </>
  );
}