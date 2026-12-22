import { useOrders } from "@/lib/ordersStore";

export function useOrderCompletion() {
  const { completeOrder } = useOrders();

  const handleConfirmCompletion = async (orderId, productName) => {
    if (!window.confirm(`Konfirmasi bahwa kamu telah menerima pesanan "${productName}"?`)) return;
    if (await completeOrder(orderId)) {
      alert(`Terima kasih! Pesanan ${productName} telah diselesaikan.`);
    }
  };

  return { handleConfirmCompletion };
}