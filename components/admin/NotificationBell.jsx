"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell, Clock, Flag, MessageSquare, Package, UserPlus, X } from "lucide-react";
import { fmtDateTime } from "@/lib/admin/format";
import { KIND_LABEL, useMessages } from "@/lib/contact";

const READ_KEY = "reown:admin-notif-read:v1";
const DAY = 86_400_000;
const KEEP_READ_DAYS = 30;

const CATS = [
  { id: "semua", label: "Semua" },
  { id: "laporan", label: "Laporan" },
  { id: "pesan", label: "Pesan" },
  { id: "produk", label: "Produk" },
  { id: "pengguna", label: "Pengguna" },
];

const STATUS = [
  { id: "semua", label: "Semua" },
  { id: "belum", label: "Belum Dibaca" },
  { id: "sudah", label: "Sudah Dibaca" },
];

const EMPTY = {
  semua: "Belum ada notifikasi.",
  belum: "Semua sudah dibaca.",
  sudah: "Belum ada notifikasi yang dibaca.",
};

const CAT_STYLE = {
  laporan: { Icon: Flag, bg: "#FEE2E2", color: "#DC2626" },
  pesan: { Icon: MessageSquare, bg: "#EBF8FF", color: "#2563EB" },
  produk: { Icon: Package, bg: "#FFF3ED", color: "#D95A36" },
  pengguna: { Icon: UserPlus, bg: "#DCFCE7", color: "#16A34A" },
};

function loadRead() {
  try {
    const v = JSON.parse(localStorage.getItem(READ_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function timeAgo(iso, now) {
  const min = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "Baru saja";
  if (min < 60) return `${min} menit lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} jam lalu`;
  const d = Math.floor(hr / 24);
  if (d === 1) return "Kemarin";
  if (d < 7) return `${d} hari lalu`;
  return `${fmtDateTime(iso)} WIB`;
}

const startOfDay = (ts) => {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

function dateLabel(iso, now) {
  const diff = Math.round((startOfDay(now) - startOfDay(new Date(iso).getTime())) / DAY);
  if (diff <= 0) return "Hari Ini";
  if (diff === 1) return "Kemarin";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

const tabStyle = (active, small) => ({
  padding: small ? "5px 12px" : "6px 14px",
  borderRadius: "20px",
  border: active ? "1px solid rgba(217, 90, 54, 0.3)" : "1px solid transparent",
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
  flexShrink: 0,
  backgroundColor: active ? "#FFF3ED" : "#F5F5F5",
  color: active ? "#D95A36" : "#666",
});

export default function NotificationBell() {
  const router = useRouter();
  const { messages } = useMessages();
  const [serverNotifs, setServerNotifs] = useState([]);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [cat, setCat] = useState("semua");
  const [status, setStatus] = useState("semua");
  const [readIds, setReadIds] = useState([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setMounted(true);
    setReadIds(loadRead());

    const fetchNotifs = async () => {
      try {
        const res = await fetch("/api/admin/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const d = await res.json();
        if (Array.isArray(d.notifications)) setServerNotifs(d.notifications);
      } catch {}
    };

    fetchNotifs();
    const poll = setInterval(fetchNotifs, 30_000);

    const onStorage = (e) => {
      if (e.key === READ_KEY) setReadIds(loadRead());
    };
    window.addEventListener("storage", onStorage);
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      clearInterval(poll);
      window.removeEventListener("storage", onStorage);
      clearInterval(t);
    };
  }, []);

  // Kunci scroll halaman dan tutup dengan Esc saat panel terbuka
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const persist = (ids) => {
    const next = Array.from(new Set(ids));
    setReadIds(next);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {}
  };

  const items = useMemo(() => {
    const read = new Set(readIds);
    const fromMessages = messages.map((m) => ({
      id: "msg-" + m.id,
      cat: "pesan",
      text: `Pesan ${(KIND_LABEL[m.kind] ?? "baru").toLowerCase()} baru: ${m.subject}`,
      actor: m.userName,
      at: m.createdAt,
      href: "/admin/pesan",
      seen: m.status !== "baru",
    }));
    return [...serverNotifs, ...fromMessages]
      .map((n) => ({ ...n, unread: !n.seen && !read.has(n.id) }))
      .filter((n) => n.unread || now - new Date(n.at).getTime() <= KEEP_READ_DAYS * DAY)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [serverNotifs, messages, readIds, now]);

  const unreadCount = items.filter((n) => n.unread).length;
  const unreadBy = (id) => items.filter((n) => n.unread && (id === "semua" || n.cat === id)).length;
  const inCat = items.filter((n) => cat === "semua" || n.cat === cat);
  const shown = inCat.filter((n) => (status === "belum" ? n.unread : status === "sudah" ? !n.unread : true));

  const markAll = () => persist([...readIds, ...inCat.map((n) => n.id)]);

  const openItem = (n) => {
    if (n.unread) persist([...readIds, n.id]);
    setOpen(false);
    if (n.href) router.push(n.href);
  };

  const panel = (
    <>
      <div
        onClick={() => setOpen(false)}
        style={{
          position: "fixed", inset: 0, zIndex: 998,
          backgroundColor: "rgba(0,0,0,0.25)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)",
        }}
      />
      <div
        role="dialog"
        aria-label="Notifikasi"
        className="reown-admin-notif"
        style={{
          position: "fixed", top: "80px", right: "24px", width: "420px", maxWidth: "calc(100vw - 24px)",
          height: "560px", maxHeight: "calc(100dvh - 100px)", backgroundColor: "#FFFFFF", borderRadius: "20px",
          boxShadow: "0 20px 40px rgba(0,0,0,0.18), 0 4px 12px rgba(217,90,54,0.08)",
          border: "1px solid rgba(217,90,54,0.12)", zIndex: 999, display: "flex", flexDirection: "column", overflow: "hidden",
        }}
      >
        <style jsx global>{`
          @media (max-width: 640px) {
            .reown-admin-notif {
              top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important;
              width: 100vw !important; max-width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important;
              border-radius: 0 !important;
            }
          }
        `}</style>

        <div style={{ padding: "18px 20px 14px", borderBottom: "1px solid #F0F0F0", display: "flex", flexDirection: "column", gap: "12px", flexShrink: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontFamily: "var(--adm-display, Fraunces, serif)", fontSize: "20px", fontWeight: 700, color: "#1A1A1A", margin: 0 }}>
              Notifikasi
            </h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              style={{ border: "none", backgroundColor: "#F5F5F5", borderRadius: "50%", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#666" }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {CATS.map((c) => {
              const n = unreadBy(c.id);
              return (
                <button key={c.id} type="button" onClick={() => setCat(c.id)} style={tabStyle(cat === c.id)}>
                  {c.label}{n > 0 ? ` (${n})` : ""}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
            <div style={{ display: "flex", gap: "6px" }}>
              {STATUS.map((s) => (
                <button key={s.id} type="button" onClick={() => setStatus(s.id)} style={tabStyle(status === s.id, true)}>
                  {s.label}
                </button>
              ))}
            </div>
            {unreadBy(cat) > 0 && (
              <button
                type="button"
                onClick={markAll}
                style={{ border: "none", background: "none", color: "#D95A36", fontSize: "11px", fontWeight: 600, cursor: "pointer", padding: 0, whiteSpace: "nowrap" }}
              >
                Tandai dibaca
              </button>
            )}
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" }}>
          {shown.length === 0 ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 20px", textAlign: "center", minHeight: "200px" }}>
              <Clock size={36} color="#CCC" style={{ marginBottom: "8px" }} />
              <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#1A1A1A" }}>{EMPTY[status]}</p>
              <p style={{ fontSize: "11px", color: "#666", margin: "4px 0 0" }}>
                Laporan, banding, pesan, dan perubahan produk terbaru akan muncul di sini.
              </p>
            </div>
          ) : (
            (() => {
              let last = null;
              return shown.map((n) => {
                const label = dateLabel(n.at, now);
                const header = label !== last;
                last = label;
                const { Icon, bg, color } = CAT_STYLE[n.cat] ?? CAT_STYLE.produk;
                return (
                  <div key={n.id}>
                    {header && (
                      <div style={{ padding: "8px 20px 4px", fontSize: "10px", fontWeight: "bold", color: "#999", backgroundColor: "#FAFAFA", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        {label}
                      </div>
                    )}
                    <div
                      onClick={() => openItem(n)}
                      style={{ padding: "12px 20px", display: "flex", alignItems: "flex-start", gap: "12px", cursor: "pointer", backgroundColor: n.unread ? "#FFF8F6" : "#FFFFFF", borderBottom: "1px solid #F7F7F7", transition: "background-color 0.2s ease", boxSizing: "border-box" }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#FFF0EB")}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = n.unread ? "#FFF8F6" : "#FFFFFF")}
                    >
                      <div style={{ backgroundColor: bg, color, padding: "10px", borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Icon size={18} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: "0 0 3px", fontSize: "13px", fontWeight: n.unread ? 700 : 600, color: "#1A1A1A", lineHeight: 1.4 }}>
                          {n.text}
                        </p>
                        <p style={{ margin: 0, fontSize: "11px", color: "#888" }}>
                          @{n.actor} · {timeAgo(n.at, now)}
                        </p>
                      </div>
                      {n.unread && (
                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#D95A36", marginTop: "6px", flexShrink: 0 }} />
                      )}
                    </div>
                  </div>
                );
              });
            })()
          )}
        </div>

        <div style={{ padding: "10px 20px", borderTop: "1px solid #F0F0F0", backgroundColor: "#FAFAFA", textAlign: "center", flexShrink: 0 }}>
          <span style={{ fontSize: "11px", color: "#888" }}>Laporan, banding, pesan, dan aktivitas produk terbaru</span>
        </div>
      </div>
    </>
  );

  return (
    <div className="adm-bell-wrap">
      <button
        type="button"
        className="adm-bell"
        aria-label={`Notifikasi, ${unreadCount} belum dibaca`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={20} />
        {unreadCount > 0 && <span className="adm-bell-dot">{unreadCount}</span>}
      </button>
      {open && mounted && createPortal(panel, document.body)}
    </div>
  );
}