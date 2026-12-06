import { useEffect } from "react";
import { useCart } from "@/app/pembeli/context/cart";
import { useNotification } from "@/app/context/notification";

const AUTO_COMPLETE_LIMIT_MS = 24 * 60 * 60 * 1000;

export function useOrderCompletion() {
  const { orders, saveOrdersToStorage } = useCart();
  const { addNotification } = useNotification();

  // Auto-complete 24 jam hanya berjalan setelah penjual klik "Serah Terima Produk" (handedOver === true)
  useEffect(() => {
    if (!orders || orders.length === 0) return;

    let isUpdated = false;
    const now = Date.now();

    const updatedOrders = orders.map((order) => {
      const isAlreadyDone =
        String(order?.status || "").toLowerCase() === "selesai" ||
        order?.statusType === "completed";

      if (!isAlreadyDone && order?.handedOver && order?.handedOverAt) {
        const handedOverTs = new Date(order.handedOverAt).getTime();

        if (!Number.isNaN(handedOverTs) && now - handedOverTs >= AUTO_COMPLETE_LIMIT_MS) {
          isUpdated = true;
          return {
            ...order,
            status: "Selesai",
            statusType: "completed",
            completedAt: order.completedAt || new Date().toISOString(),
            isAutoCompleted: true,
          };
        }
      }

      return order;
    });

    if (isUpdated && saveOrdersToStorage) {
      saveOrdersToStorage(updatedOrders);
    }
  }, [orders, saveOrdersToStorage]);

  // Pembeli klik "Pesanan Diterima" -> pastikan status Selesai & completedAt tercatat
  const handleConfirmCompletion = (orderId, productName) => {
    if (window.confirm(`Konfirmasi bahwa kamu telah menerima pesanan "${productName}"?`)) {
      const target = orders.find((o) => o.id === orderId);
      const nowIso = new Date().toISOString();

      const updatedOrders = orders.map((order) => {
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
      });

      if (saveOrdersToStorage) {
        saveOrdersToStorage(updatedOrders);
      } else {
        localStorage.setItem("reown_orders", JSON.stringify(updatedOrders));
        window.location.reload();
      }

      addNotification({
        role: "penjual",
        title: "Pesanan Selesai!",
        message: `${target?.buyerName || "Pembeli"} telah mengonfirmasi penerimaan ${productName}.`,
        type: "success",
        link: "/penjual/pesanan?tab=Selesai",
      });

      alert(`Terima kasih! Pesanan ${productName} telah diselesaikan.`);
    }
  };

  return {
    handleConfirmCompletion,
  };
}