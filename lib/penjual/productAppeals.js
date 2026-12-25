"use client";

import { useCallback, useEffect, useState } from "react";

const EVT = "reown:product-appeals";

async function upload(dataUrl) {
  const form = new FormData();
  form.append("file", await (await fetch(dataUrl)).blob(), "bukti.jpg");
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Gagal mengunggah foto.");
  return data.url;
}

export async function submitProductAppeal({ productId, message, evidence = [] }) {
  try {
    const urls = await Promise.all(evidence.map(upload));
    const res = await fetch("/api/appeals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, message, evidence: urls }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || "Gagal mengirim banding." };
    window.dispatchEvent(new Event(EVT));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export function useProductAppeals() {
  const [list, setList] = useState([]);

  useEffect(() => {
    const load = () =>
      fetch("/api/appeals", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setList(d.appeals))
        .catch(() => {});
    load();
    window.addEventListener("focus", load);
    window.addEventListener(EVT, load);
    return () => {
      window.removeEventListener("focus", load);
      window.removeEventListener(EVT, load);
    };
  }, []);

  // daftar sudah urut dari yang terbaru
  const appealFor = useCallback((id) => list.find((a) => String(a.productId) === String(id)) || null, [list]);
  return { appeals: list, appealFor };
}