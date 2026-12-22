"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { areaOf } from "@/lib/locationPrivacy";
import { refreshProducts } from "@/lib/productHelper";

const OrdersContext = createContext(null);
const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=400";

const rupiah = (n) => (Number(n) > 0 ? "Rp. " + Number(n).toLocaleString("id-ID") : "Gratis");

const fmt = (v) => {
  const d = v ? new Date(v) : null;
  if (!d || isNaN(d)) return "";
  return d.toLocaleString("id-ID", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
};

const STATUS_TYPE = {
  "Menunggu Konfirmasi": "warning",
  "Dalam Proses": "process",
  Selesai: "completed",
  Dibatalkan: "cancelled",
};
const CANCEL_BY = { pembeli: "buyer", penjual: "seller", sistem: "expired" };

// Ubah data API ke bentuk yang dipakai tampilan
function toView(o) {
  return {
    ...o,
    image: o.image || DEFAULT_IMAGE,
    totalPrice: rupiah(o.totalPrice),
    price: rupiah(o.totalPrice),
    statusType: STATUS_TYPE[o.status] || "warning",
    cancelledBy: CANCEL_BY[o.cancelledBy],
    createdAtISO: o.createdAt,
    createdAt: fmt(o.createdAt),
    confirmDate: o.confirmedAt,
    handedOver: !!o.handedOverAt,
    pickupArea: areaOf(o.pickupLocation || "Batam"),
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const JSON_HEADERS = { "Content-Type": "application/json" };

export function OrdersProvider({ children }) {
  const [orders, setOrders] = useState([]);
  const [sellerOrders, setSellerOrders] = useState([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/orders?role=seller", { cache: "no-store" }),
      ]);
      const mine = b.ok ? (await b.json()).orders.map(toView) : [];
      const incoming = s.ok ? (await s.json()).orders.map(toView) : [];
      setOrders((prev) => (same(prev, mine) ? prev : mine));
      setSellerOrders((prev) => (same(prev, incoming) ? prev : incoming));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 10000);
    const onChange = () => load();
    window.addEventListener("focus", onChange);
    window.addEventListener("reown:auth-changed", onChange);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onChange);
      window.removeEventListener("reown:auth-changed", onChange);
    };
  }, [load]);

  const placeOrders = useCallback(
    async (items) => {
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ items }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, error: data.error || "Gagal mengirim permintaan." };
        await Promise.all([load(), refreshProducts()]);
        return { ok: true, orders: data.orders };
      } catch {
        return { ok: false, error: "Tidak bisa terhubung ke server." };
      }
    },
    [load]
  );

  const orderAction = useCallback(
    async (code, action) => {
      try {
        const res = await fetch("/api/orders/" + encodeURIComponent(code), {
          method: "PATCH",
          headers: JSON_HEADERS,
          body: JSON.stringify({ action }),
        });
        const data = await res.json().catch(() => ({}));
        await Promise.all([load(), refreshProducts()]);
        if (!res.ok) {
          alert(data.error || "Terjadi kesalahan. Coba lagi.");
          return false;
        }
        return true;
      } catch {
        alert("Tidak bisa terhubung ke server.");
        return false;
      }
    },
    [load]
  );

  const value = useMemo(
    () => ({
      orders,
      sellerOrders,
      ready,
      reload: load,
      placeOrders,
      orderAction,
      cancelOrder: (code) => orderAction(code, "batal"),
      completeOrder: (code) => orderAction(code, "diterima"),
    }),
    [orders, sellerOrders, ready, load, placeOrders, orderAction]
  );

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>;
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error("useOrders harus dipakai di dalam <OrdersProvider>");
  return ctx;
}