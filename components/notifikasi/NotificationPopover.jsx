"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useNotification } from "@/app/context/notification";
import NotificationList from "@/components/notifikasi/NotificationList";
import { useAuth } from "@/lib/auth";

export default function NotificationPopover({ isOpen, onClose, role: explicitRole }) {
  const [activeTab, setActiveTab] = useState("semua");
  const [detail, setDetail] = useState(null);
  const pathname = usePathname();
  const { notifications, markAllAsReadByRole, handleNotificationClick } = useNotification();
  const { user } = useAuth();

  const resolvedRole =
    explicitRole || (pathname?.startsWith("/penjual") ? "seller" : "buyer");
  const isSeller = resolvedRole === "seller" || resolvedRole === "penjual";

  useEffect(() => {
    if (!isOpen) return;
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const myEmail = String(user?.email || "").toLowerCase();
  const roleNotifications = notifications.filter((item) => {
    if (item.ownerEmail && item.ownerEmail !== myEmail) return false;
    if (item.role === "semua") return true;
    return isSeller
      ? item.role === "penjual" || item.role === "seller"
      : item.role === "pembeli" || item.role === "buyer" || !item.role;
  });
  const unreadCount = roleNotifications.filter((item) => item.unread).length;
  const markReadRole = isSeller ? "penjual" : "pembeli";

  const tabStyle = (isActive) => ({
    padding: "6px 14px",
    borderRadius: "20px",
    border: isActive ? "1px solid rgba(217, 90, 54, 0.3)" : "1px solid transparent",
    fontSize: "12px",
    fontWeight: "600",
    cursor: "pointer",
    backgroundColor: isActive ? "#FFF3ED" : "#F5F5F5",
    color: isActive ? "#D95A36" : "#666",
  });

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 998,
          backgroundColor: "rgba(0, 0, 0, 0.25)",
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
        }}
      />

      <div
        style={{
          position: "fixed",
          top: "80px",
          right: "24px",
          width: "380px",
          height: "560px",
          maxHeight: "560px",
          backgroundColor: "#FFFFFF",
          borderRadius: "20px",
          boxShadow: "0 20px 40px rgba(0, 0, 0, 0.18), 0 4px 12px rgba(217, 90, 54, 0.08)",
          border: "1px solid rgba(217, 90, 54, 0.12)",
          zIndex: 999,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          fontFamily: "Inter, sans-serif",
        }}
        className="reown-notification-popover"
      >
        <style jsx global>{`
          @media (max-width: 640px) {
            .reown-notification-popover {
              top: 0 !important;
              left: 0 !important;
              right: 0 !important;
              bottom: 0 !important;
              width: 100vw !important;
              height: 100vh !important;
              max-height: 100vh !important;
              border-radius: 0 !important;
            }
          }
        `}</style>

        <div
          style={{
            padding: "18px 20px 14px 20px",
            borderBottom: "1px solid #F0F0F0",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            backgroundColor: "#FFF",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ fontFamily: "Fraunces, serif", fontSize: "20px", fontWeight: "700", color: "#1A1A1A", margin: 0 }}>
              {isSeller ? "Notifikasi Toko" : "Notifikasi Pembeli"}
            </h3>
            <button
              type="button"
              onClick={onClose}
              style={{
                border: "none",
                backgroundColor: "#F5F5F5",
                borderRadius: "50%",
                width: "28px",
                height: "28px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#666",
              }}
            >
              <X size={16} />
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" onClick={() => setActiveTab("semua")} style={tabStyle(activeTab === "semua")}>
                Semua ({roleNotifications.length})
              </button>

              <button type="button" onClick={() => setActiveTab("unread")} style={tabStyle(activeTab === "unread")}>
                Belum Dibaca ({unreadCount})
              </button>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsReadByRole(markReadRole)}
                style={{
                  border: "none",
                  background: "none",
                  color: "#D95A36",
                  fontSize: "11px",
                  fontWeight: "600",
                  cursor: "pointer",
                  padding: 0,
                  whiteSpace: "nowrap",
                }}
              >
                Tandai dibaca
              </button>
            )}
          </div>
        </div>

        <NotificationList
          notifications={roleNotifications}
          activeTab={activeTab}
          onClose={onClose}
          onNotificationClick={(id) => {
  setDetail(roleNotifications.find((n) => n.id === id));
  handleNotificationClick(id);
}}
        />
      </div>
      {detail && (
  <div
    onClick={() => setDetail(null)}
    className="fixed inset-0 z-[1001] flex items-center justify-center bg-black/50 p-4"
  >
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.stopPropagation()}
      className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl"
    >
      <h3 className="break-words text-lg font-bold text-stone-900">{detail.title}</h3>
      <p className="mt-1 text-xs text-stone-500">
        {new Date(detail.createdAt).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB
      </p>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800">{detail.message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={() => setDetail(null)} className="rounded-full border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-800">
          Tutup
        </button>
        {detail.link && (
          <button
            type="button"
            onClick={() => { setDetail(null); handleNotificationClick(detail.id, detail.link, onClose); }}
            className="rounded-full bg-[#D95A36] px-4 py-2 text-sm font-semibold text-white"
          >
            Buka halaman
          </button>
        )}
      </div>
    </div>
  </div>
)}
    </>
  );
}