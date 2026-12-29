"use client";

import { useAuth } from "@/lib/auth";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { seedActivities, seedAppeals, seedProducts, seedReports, seedUsers } from "./data";
import { SANCTION_LABEL } from "./labels";
import {
  ADMIN_STATE_KEY, SELLER_APPEALS_KEY, SELLER_PRODUCTS_KEY,
  notifySeller, pushAppealResult, pushSellerStatus,
  readAdminState, syncSellerProducts, writeAdminState, notifyUser,
} from "./persist";

export const ADMIN = { name: "Admin", email: "admin@reown.org" };

const DAY = 86_400_000;
const uid = () => Math.random().toString(36).slice(2, 9);
const nowISO = () => new Date().toISOString();

const Ctx = createContext(null);

export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdmin harus dipakai di dalam <AdminProvider>");
  return v;
}

export function AdminProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [activities, setActivities] = useState(seedActivities);
  const [toast, setToast] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const timer = useRef(null);

  const { adminUser } = useAuth();
  const load = async () => {
    const res = await fetch("/api/admin/laporan", { cache: "no-store" });
    if (!res.ok) return;
    const d = await res.json();
    setUsers(d.users);
    setProducts(d.products);
    setReports(d.reports);
    setAppeals(d.appeals);
  };
  useEffect(() => { load(); }, [adminUser]);

  const notify = (msg) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3200);
  };

  const log = (text, href, refs, note) =>
    setActivities((p) => [
      { id: uid(), at: nowISO(), actor: ADMIN.name, actorEmail: ADMIN.email, actorKind: "admin", text, status: "Selesai", href, refs, note: note || undefined },
      ...p,
    ]);

  const getUser = (id) => users.find((u) => u.id === id);
  const getProduct = (id) => products.find((p) => p.id === id);
  const handle = (id) => getUser(id)?.username ?? "pengguna";

  // Notifikasi email: SIMULASI (dicatat di Riwayat Aktivitas). Ganti dengan pemanggilan API email nanti.
  const mailUser = (id, label) => {
    const u = getUser(id);
    if (u) log(`Notifikasi email ${label} dikirim ke ${u.email}`, "/admin/pengguna", { userId: id });
  };

  /* ---------- helper internal (tanpa log) ---------- */
  const removeProducts = (match, reason, source) => {
    products
      .filter((p) => p.status === "aktif" && match(p))
      .forEach((p) => {
        pushSellerStatus(p, true, reason);
        if (p.source === "seller" && (source === "langsung" || source === "laporan")) {
          notifyUser({
            email: getUser(p.sellerId)?.email,
            title: "Produk Di-takedown Admin",
            message: `Produkmu “${p.name}” diturunkan: ${reason}. Kamu bisa mengajukan banding.`,
            type: "warning",
          });
        }
      });
    setProducts((prev) =>
      prev.map((p) =>
        p.status === "aktif" && match(p)
          ? { ...p, status: "diturunkan", removal: { reason, by: ADMIN.name, at: nowISO(), source } }
          : p,
      ),
    );
  };

  // days > 0 hanya berlaku untuk suspend; 0 = tanpa batas waktu
  const applyUserStatus = (id, status, reason, days = 0) => {
    const until = status === "suspend" && days > 0 ? new Date(Date.now() + days * DAY).toISOString() : undefined;
    setUsers((prev) =>
      prev.map((u) =>
        u.id !== id
          ? u
          : {
              ...u,
              status,
              warnings: status === "peringatan" ? u.warnings + 1 : u.warnings,
              sanction: status === "aktif" ? undefined : { reason, at: nowISO(), until },
            },
      ),
    );
    if (status === "suspend" || status === "banned") {
      removeProducts(
        (p) => p.sellerId === id,
        status === "banned" ? "Akun diban" : "Akun disuspend",
        status === "banned" ? "ban" : "akun",
      );
    }
    if (status === "aktif") {
      products
        .filter((p) => p.sellerId === id && p.removal?.source === "akun")
        .forEach((p) => pushSellerStatus(p, false));
      setProducts((prev) =>
        prev.map((p) =>
          p.sellerId === id && p.removal?.source === "akun" ? { ...p, status: "aktif", removal: undefined } : p,
        ),
      );
    }
  };

  /* ---------- produk ---------- */
  const takedownProduct = (id, reason) => {
    const p = getProduct(id);
    if (!p || p.status !== "aktif") return;
    removeProducts((x) => x.id === id, reason, "langsung");
    log(`Admin menurunkan produk “${p.name}” (${reason})`, "/admin/dihapus", { productId: id, userId: p.sellerId }, reason);
    notify("Produk diturunkan. Penjual akan diberi tahu.");
  };

  const restoreProduct = (id) => {
    const p = getProduct(id);
    if (!p || p.status !== "diturunkan") return;
    pushSellerStatus(p, false);
    if (p.source === "seller") {
      notifySeller({ email: getUser(p.sellerId)?.email, title: "Produk Dipulihkan", message: `Produkmu “${p.name}” sudah dipulihkan admin.`, type: "success" });
    }
    setProducts((prev) => prev.map((x) => (x.id === id ? { ...x, status: "aktif", removal: undefined } : x)));
    log(`Admin memulihkan produk “${p.name}”`, "/admin/produk", { productId: id, userId: p.sellerId });
    notify("Produk dipulihkan.");
  };

  const decide = async (body, ok) => {
    const res = await fetch("/api/admin/laporan", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    await load();
    if (ok) notify(res.ok ? ok : d.error || "Gagal menyimpan.");
  };
  const startReview = (id) => decide({ id, action: "review" });
  const acceptReport = (id, sanction, note) => decide({ id, action: "terima", sanction, note }, "Laporan diterima.");
  const rejectReport = (id, note) => decide({ id, action: "tolak", note }, "Laporan ditolak.");
  const acceptAppeal = (id, note) => decide({ id, action: "terima", note }, "Banding diterima.");
  const rejectAppeal = (id, note) => decide({ id, action: "tolak", note }, "Banding ditolak.");

  /* ---------- pengguna ---------- */
  const changeUserStatus = async (id, status, reason, days = 0) => {
    const u = getUser(id);
    if (!u) return;

    const res = await fetch("/api/admin/pengguna", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reason, days }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      notify(d.error || "Gagal menyimpan tindakan.");
      return;
    }

    await load();

    const verb = {
      peringatan: "memberi peringatan kepada",
      suspend: "men-suspend",
      banned: "mem-ban",
      aktif: "memulihkan akun",
    };
    const lama = status === "suspend" ? (days > 0 ? ` selama ${days} hari` : " tanpa batas waktu") : "";
    log(
      status === "aktif"
        ? `Admin memulihkan akun @${u.username}`
        : `Admin ${verb[status]} @${u.username}${lama} (${reason})`,
      "/admin/pengguna",
      { userId: id },
      reason,
    );
    notify(status === "aktif" ? "Akun dipulihkan." : "Tindakan berhasil disimpan.");
  };

  const newReports = reports.filter((r) => r.status === "baru").length;
  const openReports = reports.filter((r) => r.status !== "selesai").length;
  const pendingAppeals = appeals.filter((a) => a.status === "menunggu").length;

  const value = {
    products, users, reports, appeals, activities, toast,
    counts: { newReports, openReports, pendingAppeals, inbox: openReports + pendingAppeals },
    getUser, getProduct, takedownProduct, restoreProduct, startReview,
    acceptReport, rejectReport, acceptAppeal, rejectAppeal, changeUserStatus,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}