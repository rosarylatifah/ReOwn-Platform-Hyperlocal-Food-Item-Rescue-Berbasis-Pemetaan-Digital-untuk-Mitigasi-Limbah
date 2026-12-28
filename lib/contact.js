"use client";

import { useAuth } from "@/lib/auth";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/* ============================================================================
   PESAN DARI HALAMAN HUBUNGI  ->  PANEL ADMIN

   File ini adalah PENGGANTI BACKEND sementara: pesan disimpan di localStorage
   browser, jadi hanya terlihat oleh admin yang membuka panel di browser yang sama.
   ============================================================================ */

export const KIND_LABEL = {
  pertanyaan: "Pertanyaan",
  saran: "Saran",
  kendala: "Kendala",
};

export const KIND_HINT = {
  pertanyaan: "Ada yang ingin kamu ketahui",
  saran: "Ide untuk membuat ReOwn lebih baik",
  kendala: "Ada yang tidak berjalan semestinya",
};

export const STATUS_LABEL = {
  baru: "Terkirim",
  dibaca: "Dibaca admin",
  dibalas: "Sudah dibalas",
  selesai: "Selesai",
};

export const MAX_BODY = 2000;

/* ------------------------------- Penyimpanan ------------------------------- */
const EMPTY = [];

function makeStore(url) {
  let data = EMPTY, timer;
  const subs = new Set();
  const load = async () => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok && r.status !== 401) return;
      data = r.ok ? (await r.json()).messages : EMPTY;
      subs.forEach((f) => f());
    } catch {}
  };
  const subscribe = (cb) => {
    subs.add(cb);
    if (subs.size === 1) timer = setInterval(load, 15000);
    load();
    return () => { subs.delete(cb); if (!subs.size) clearInterval(timer); };
  };
  return { load, subscribe, get: () => data };
}

const userStore = makeStore("/api/contact");
const adminStore = makeStore("/api/admin/pesan");

export function useMessages() {
  const store = usePathname()?.startsWith("/admin") ? adminStore : userStore;
  const messages = useSyncExternalStore(store.subscribe, store.get, () => EMPTY);
  return { messages };
}

async function request(url, method, body) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Gagal terhubung ke server.");
  return data;
}

export async function sendMessage(input) {
  const msg = await request("/api/contact", "POST", input);
  await userStore.load();
  return msg;
}

const patch = async (body) => {
  await request("/api/admin/pesan", "PATCH", body);
  await adminStore.load();
};
export const markRead = (id) => patch({ id, action: "read" });
export const replyTo = (id, text) => patch({ id, action: "reply", text });
export const setMessageStatus = (id, status) => patch({ id, action: "status", status });
/* ------------------------------ Sesi pengguna ------------------------------ */
/** Membaca user yang sedang login dari lib/auth.jsx. */
export function useContactUser() {
  const { user, hydrated } = useAuth();
  return {
    ready: hydrated,
    user: user ? { name: user.nama, email: user.email } : null,
  };
}