"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Package, Store, ShieldAlert, CheckCircle, Clock } from "lucide-react";

const NotificationContext = createContext(null);

const STYLES = {
  order: { iconName: "Package", icon: Package, bgColor: "#EBF8FF", color: "#2563EB" },
  success: { iconName: "CheckCircle", icon: CheckCircle, bgColor: "#DCFCE7", color: "#16A34A" },
  warning: { iconName: "ShieldAlert", icon: ShieldAlert, bgColor: "#FEE2E2", color: "#DC2626" },
  admin: { iconName: "ShieldAlert", icon: ShieldAlert, bgColor: "#FEE2E2", color: "#DC2626" },
  expired: { iconName: "Clock", icon: Clock, bgColor: "#FEF3C7", color: "#D97706" },
  cancel: { iconName: "Clock", icon: Clock, bgColor: "#FEF3C7", color: "#D97706" },
  info: { iconName: "Store", icon: Store, bgColor: "#FFF3ED", color: "#D95A36" },
};

function toView(n) {
  const createdAt = new Date(n.createdAt).getTime();
  const time =
    new Date(createdAt)
      .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" })
      .replace(/:/g, ".") + " WIB";
  return { ...n, createdAt, time, ...(STYLES[n.type] || STYLES.info) };
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export function NotificationProvider({ children }) {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const list = res.ok ? (await res.json()).notifications.map(toView) : [];
      setNotifications((prev) =>
        JSON.stringify(prev.map((n) => [n.id, n.unread])) === JSON.stringify(list.map((n) => [n.id, n.unread]))
          ? prev
          : list
      );
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 10000);
    window.addEventListener("focus", load);
    window.addEventListener("reown:auth-changed", load);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", load);
      window.removeEventListener("reown:auth-changed", load);
    };
  }, [load]);

  const patch = (body) =>
    fetch("/api/notifications", { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(body) }).catch(() => {});

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    patch({ action: "readAll" });
  }, []);

  const markAllAsReadByRole = useCallback((role) => {
    setNotifications((prev) =>
      prev.map((n) => (n.role === role || n.role === "semua" ? { ...n, unread: false } : n))
    );
    patch({ action: "readAll", role });
  }, []);

  const handleNotificationClick = useCallback(
    (id, link, onClose) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
      patch({ action: "read", id });
      if (onClose) onClose();
      if (link) router.push(link);
    },
    [router]
  );

  // Notifikasi sekarang dibuat oleh server. Panggilan lama dari halaman lain tidak berefek.
  const addNotification = useCallback(() => {}, []);

  return (
    <NotificationContext.Provider
      value={{ notifications, markAllAsRead, markAllAsReadByRole, handleNotificationClick, addNotification }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotification harus di dalam NotificationProvider");
  return ctx;
}