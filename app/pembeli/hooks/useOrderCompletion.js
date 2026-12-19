import { useEffect, useCallback } from "react";
import { useOrders } from "@/lib/ordersStore";
import { useNotification } from "@/app/context/notification";
import { getSellerProducts } from "@/lib/productHelper";

const AUTO_COMPLETE_LIMIT_MS = 24 * 60 * 60 * 1000;

function getOrderExpiryMs(order, sellerProducts) {
  const rawOrderExpiry = order?.expiryAt || order?.deadline || "";
  if (rawOrderExpiry) {
    const ts = new Date(rawOrderExpiry).getTime();
    if (Number.isFinite(ts)) return ts;
  }

  const matchedProduct = sellerProducts.find(
    (p) =>
      (order?.productId != null && String(p.id) === String(order.productId)) ||
      (order?.productName &&
        String(p.name || "").trim().toLowerCase() ===
          String(order.productName || "").trim().toLowerCase())
  );

  const rawProdExpiry = matchedProduct?.expiryAt || matchedProduct?.deadline || "";
  if (!rawProdExpiry) return null;

  const ts = new Date(rawProdExpiry).getTime();
  return Number.isFinite(ts) ? ts : null;
}

export function useOrderCompletion() {
  const { orders, setOrders } = useOrders();
  const { addNotification } = useNotification();

  const checkOrdersLifecycle = useCallback(() => {
    if (!orders || orders.length === 0) return;

    const sellerProducts = getSellerProducts();
    const now = Date.now();
    let isUpdated = false;
    const newlyExpiredOrders = [];

    const updatedOrders = orders.map((order) => {
      const statusLower = String(order?.status || "").toLowerCase().trim();
      const isAlreadyDone = statusLower === "selesai" || order?.statusType === "completed";
      const isAlreadyCancelled =
        statusLower === "dibatalkan" || order?.statusType === "cancelled";

      // 1) Auto-cancel jika pesanan masih aktif tapi produk sudah melewati batas kadaluarsa
      if (!isAlreadyDone && !isAlreadyCancelled) {
        const expiryMs = getOrderExpiryMs(order, sellerProducts);
        if (expiryMs !== null && now >= expiryMs) {
          isUpdated = true;
          const cancelled = {
            ...order,
            status: "Dibatalkan",
            statusType: "cancelled",
            cancelledBy: "expired",
            cancelReason: "Produk telah melewati batas kadaluarsa.",
            canceledAt: new Date(now).toLocaleString("id-ID"),
            expiredNotified: true,
          };
          if (!order?.expiredNotified) {
            newlyExpiredOrders.push(cancelled);
          }
          return cancelled;
        }
      }

      // 2) Auto-complete 24 jam setelah penjual klik "Serah Terima Produk"
      if (!isAlreadyDone && !isAlreadyCancelled && order?.handedOver && order?.handedOverAt) {
        const handedOverTs = new Date(order.handedOverAt).getTime();

        if (!Number.isNaN(handedOverTs) && now - handedOverTs >= AUTO_COMPLETE_LIMIT_MS) {
          isUpdated = true;
          return {
            ...order,
            status: "Selesai",
            statusType: "completed",
            completedAt: order.completedAt || new Date(now).toISOString(),
            isAutoCompleted: true,
          };
        }
      }

      return order;
    });

    if (isUpdated) {
      setOrders(updatedOrders);
    }

    // Kirim notif ke pembeli & penjual untuk tiap pesanan yang baru otomatis dibatalkan
    newlyExpiredOrders.forEach((order) => {
      const prodName = order?.productName || order?.name || "produk";

      addNotification({
        role: "pembeli",
        orderId: order.id,
        title: "Pesanan Dibatalkan Otomatis",
        message: `Pesanan ${prodName} otomatis dibatalkan karena produk sudah melewati batas kadaluarsa.`,
        type: "expired",
        link: `/pembeli/pesanan?tab=batal&orderId=${encodeURIComponent(order.id)}`,
      });

      addNotification({
        role: "penjual",
        orderId: order.id,
        title: "Pesanan Dibatalkan Otomatis",
        message: `Pesanan ${prodName} dari ${order?.buyerName || "Pembeli"} dibatalkan otomatis karena produk sudah kadaluarsa.`,
        type: "expired",
        link: `/penjual/pesanan?tab=Dibatalkan&orderId=${encodeURIComponent(order.id)}`,
      });
    });
  }, [orders, setOrders, addNotification]);

  useEffect(() => {
    checkOrdersLifecycle();
    const timer = setInterval(checkOrdersLifecycle, 15000);
    return () => clearInterval(timer);
  }, [checkOrdersLifecycle]);

  // Pembeli klik "Pesanan Diterima" -> pastikan status Selesai & completedAt tercatat
  const handleConfirmCompletion = (orderId, productName) => {
    if (window.confirm(`Konfirmasi bahwa kamu telah menerima pesanan "${productName}"?`)) {
      const target = orders.find((o) => o.id === orderId);
      const nowIso = new Date().toISOString();

      setOrders((prev) =>
        prev.map((order) => {
          if (order.id === orderId) {
            return {
              ...order,
              status: "Selesai",
              statusType: "completed",
              receivedByBuyer: true,
              receivedAt: nowIso,
              completedAt: order.completedAt || nowIso,
            };
          }
          return order;
        })
      );

      addNotification({
        role: "penjual",
        orderId,
        title: "Pesanan Selesai!",
        message: `${target?.buyerName || "Pembeli"} telah mengonfirmasi penerimaan ${productName}.`,
        type: "success",
        link: `/penjual/pesanan?tab=Selesai&orderId=${encodeURIComponent(orderId)}`,
      });

      alert(`Terima kasih! Pesanan ${productName} telah diselesaikan.`);
    }
  };

  return {
    handleConfirmCompletion,
  };
}