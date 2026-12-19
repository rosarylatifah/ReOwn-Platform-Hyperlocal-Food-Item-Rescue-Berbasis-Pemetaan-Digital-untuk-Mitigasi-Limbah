"use client";

import { useCallback, useEffect, useState } from "react";

// Penyimpanan banding produk VERSI DUMMY (localStorage).
// TODO backend: ganti isi submitProductAppeal dengan POST /api/seller/product-appeals,
// dan useProductAppeals dengan GET. Komponen tidak perlu diubah.
const KEY = "reown:product-appeals:v1";
const EVT = "reown:product-appeals";

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVT));
  return true;
}

const latestOf = (list, productId) =>
  list
    .filter((a) => String(a.productId) === String(productId))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] || null;

/** Status: "menunggu" | "diterima" | "ditolak". adminNote diisi admin saat memutuskan. */
export function submitProductAppeal({ productId, productName, message, evidence = [] }) {
  const current = latestOf(read(), productId);
  if (current?.status === "menunggu") {
    return { ok: false, error: "Bandingmu untuk produk ini masih ditinjau admin." };
  }
  const appeal = {
    id: "pa" + Date.now().toString(36),
    productId,
    productName,
    message: message.trim(),
    evidence,
    status: "menunggu",
    adminNote: "",
    createdAt: new Date().toISOString(),
  };
  if (!write([appeal, ...read()])) {
    return { ok: false, error: "Penyimpanan penuh. Kurangi jumlah foto bukti." };
  }
  return { ok: true, appeal };
}

export function useProductAppeals() {
  const [list, setList] = useState([]);

  useEffect(() => {
    const load = () => setList(read());
    load();
    window.addEventListener("storage", load);
    window.addEventListener(EVT, load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener(EVT, load);
    };
  }, []);

  const appealFor = useCallback((productId) => latestOf(list, productId), [list]);
  return { appeals: list, appealFor };
}