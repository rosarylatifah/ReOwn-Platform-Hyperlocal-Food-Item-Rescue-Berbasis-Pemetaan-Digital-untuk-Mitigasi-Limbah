"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useOrders } from "@/lib/ordersStore";
import { getSharedProducts } from "@/lib/productHelper";

const CartContext = createContext();
const CART_KEY = "reown_cart";

const toPayload = (item) => ({
  productId: item.id,
  quantity: item.quantity || 1,
  deliveryOption: item.deliveryOption,
});

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const { orders, placeOrders, cancelOrder: cancelOrderInStore } = useOrders();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      if (saved) setCart(JSON.parse(saved));
    } catch (e) {
      console.error(e);
    }
  }, []);

  const updateCart = (fn) =>
    setCart((prev) => {
      const next = fn(prev);
      try {
        localStorage.setItem(CART_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

  // Stok terbaru dari database (sudah dikurangi pesanan yang masuk)
  const getProductStock = (product) => {
    const fresh = getSharedProducts().find((p) => String(p.id) === String(product.id));
    return fresh ? Number(fresh.stock) || 0 : Number(product.stock) || 0;
  };

  const addToCart = (product, quantity = 1) => {
    const currentStock = getProductStock(product);
    const inCart = cart.find((i) => String(i.id) === String(product.id));
    if ((inCart ? inCart.quantity : 0) + quantity > currentStock) {
      alert(`Maaf, sisa stok toko ini tidak mencukupi! Stok tersedia: ${currentStock}`);
      return false;
    }
    updateCart((prev) => {
      const i = prev.findIndex((x) => String(x.id) === String(product.id));
      if (i > -1) {
        const copy = [...prev];
        copy[i] = { ...copy[i], quantity: copy[i].quantity + quantity };
        return copy;
      }
      return [
        {
          ...product,
          quantity,
          deliveryOption: product.deliveryOption || "Ambil di Tempat",
          price: product.price || product.totalPrice,
          totalPrice: product.totalPrice || product.price,
        },
        ...prev,
      ];
    });
    return true;
  };

  const getItemQuantityInCart = (productId) => {
    const item = cart.find((i) => String(i.id) === String(productId));
    return item ? item.quantity : 0;
  };

  const updateDeliveryOption = (id, option) =>
    updateCart((prev) =>
      prev.map((item) => (String(item.id) === String(id) ? { ...item, deliveryOption: option } : item))
    );

  const removeFromCart = (id) => updateCart((prev) => prev.filter((item) => String(item.id) !== String(id)));

  const sendRequest = async (item, onSent) => {
    if (!window.confirm(`Kirim permintaan rescue untuk "${item.name}" dengan opsi "${item.deliveryOption}"?`)) {
      return false;
    }
    const res = await placeOrders([toPayload(item)]);
    if (!res.ok) {
      alert(res.error);
      return false;
    }
    removeFromCart(item.id);
    if (onSent) onSent(res.orders);
    alert(`Permintaan rescue untuk ${item.name} berhasil dikirim!`);
    return true;
  };

  const sendRequests = async (items, onSent) => {
    if (!items || items.length === 0) return false;
    if (!window.confirm(`Kirim ${items.length} permintaan rescue sekaligus?`)) return false;
    const res = await placeOrders(items.map(toPayload));
    if (!res.ok) {
      alert(res.error);
      return false;
    }
    const ids = items.map((i) => String(i.id));
    updateCart((prev) => prev.filter((i) => !ids.includes(String(i.id))));
    if (onSent) onSent(res.orders);
    alert(`${items.length} permintaan rescue berhasil dikirim!`);
    return true;
  };

  const cancelOrder = async (code) => {
    if (await cancelOrderInStore(code)) alert("Pesanan berhasil dibatalkan.");
  };

  const totalCartItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        orders,
        addToCart,
        updateDeliveryOption,
        removeFromCart,
        sendRequest,
        sendRequests,
        cancelOrder,
        totalCartItems,
        getItemQuantityInCart,
        getProductStock,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);