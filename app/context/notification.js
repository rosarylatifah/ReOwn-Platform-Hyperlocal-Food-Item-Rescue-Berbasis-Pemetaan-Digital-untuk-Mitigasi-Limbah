"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Package, Store, ShieldAlert, AlertTriangle, CheckCircle, Clock, Tag } from "lucide-react";

const NotificationContext = createContext(null);
const NOTIF_STORAGE_KEY = "reown:notifications:v5";

const iconMap = {
  Package,
  Store,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  Clock,
  Tag,
};

function hydrateNotifications(rawList) {
  return (Array.isArray(rawList) ? rawList : []).map((n) => ({
    ...n,
    createdAt: n.createdAt || Date.now(),
    icon: iconMap[n.iconName] || Store,
  }));
}

function persistNotifications(list) {
  try {
    const serializable = list.map(({ icon, ...rest }) => rest);
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(serializable));
  } catch (e) {
    console.error(e);
  }
}

export function NotificationProvider({ children }) {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
      if (raw) {
        setNotifications(hydrateNotifications(JSON.parse(raw)));
      } else {
        setNotifications([]);
      }
    } catch (e) {
      console.error(e);
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== NOTIF_STORAGE_KEY) return;
      try {
        const parsed = e.newValue ? JSON.parse(e.newValue) : [];
        setNotifications(hydrateNotifications(parsed));
      } catch (err) {
        console.error(err);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const updateNotifications = useCallback((updater) => {
    setNotifications((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      persistNotifications(next);
      return next;
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    updateNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, [updateNotifications]);

  const markAllAsReadByRole = useCallback(
    (role) => {
      updateNotifications((prev) =>
        prev.map((n) => (n.role === role ? { ...n, unread: false } : n))
      );
    },
    [updateNotifications]
  );

  const handleNotificationClick = useCallback(
    (id, link, onClose) => {
      updateNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
      );
      if (onClose) onClose();
      if (link) router.push(link);
    },
    [router, updateNotifications]
  );

  const addNotification = useCallback(
    ({
      role = "pembeli",
      ownerEmail,
      title,
      message,
      type = "info",
      link = "/pembeli/pesanan",
      orderId = null,
    }) => {
      const now = new Date();
      const createdAt = now.getTime();

      const formattedTime = now
        .toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
        .replace(/:/g, ".");

      const timeNow = `${formattedTime} WIB`;

      let iconName = "Store";
      let icon = Store;
      let bgColor = "#FFF3ED";
      let color = "#D95A36";

      if (type === "order") {
        iconName = "Package";
        icon = Package;
        bgColor = "#EBF8FF";
        color = "#2563EB";
      } else if (type === "success") {
        iconName = "CheckCircle";
        icon = CheckCircle;
        bgColor = "#DCFCE7";
        color = "#16A34A";
      } else if (type === "warning" || type === "admin") {
        iconName = "ShieldAlert";
        icon = ShieldAlert;
        bgColor = "#FEE2E2";
        color = "#DC2626";
      } else if (type === "expired" || type === "cancel") {
        iconName = "Clock";
        icon = Clock;
        bgColor = "#FEF3C7";
        color = "#D97706";
      }

      let finalLink = link;
      if (orderId && finalLink && !finalLink.includes("orderId=")) {
        const sep = finalLink.includes("?") ? "&" : "?";
        finalLink = `${finalLink}${sep}orderId=${encodeURIComponent(orderId)}`;
      }

      const newNotif = {
        id: `${createdAt}_${Math.random().toString(36).slice(2, 8)}`,
        role,
        title,
        message,
        time: timeNow,
        createdAt,
        unread: true,
        link: finalLink,
        orderId,
        iconName,
        icon,
        bgColor,
        color,
      };

      updateNotifications((prev) => [newNotif, ...prev]);
    },
    [updateNotifications]
  );

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        markAllAsRead,
        markAllAsReadByRole,
        handleNotificationClick,
        addNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("useNotification harus di dalam NotificationProvider");
  return context;
}