"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useOrders } from "@/lib/ordersStore";
import { getSharedProducts, refreshProducts, PRODUCTS_UPDATED_EVENT } from "@/lib/productHelper";
import { useAuth } from "@/lib/auth";

const CartContext = createContext();

const toPayload = (item) => ({
  productId: item.id,
  quantity: item.quantity || 1,
  deliveryOption: item.deliveryOption,
});

const fetchCart = () =>
  fetch("/api/cart", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));

export function CartProvider({ children }) {
  const [rows, setRows] = useState([]);
  const [version, setVersion] = useState(0);
  const rowsRef = useRef([]);
  const queue = useRef(Promise.resolve());
  const { user } = useAuth();
  const email = user?.email;
  const { orders, placeOrders, cancelOrder: cancelOrderInStore } = useOrders();

  const apply = (next) => {
    rowsRef.current = next;
    setRows(next);
  };

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, bump);
    return () => window.removeEventListener(PRODUCTS_UPDATED_EVENT, bump);
  }, []);

  useEffect(() => {
    apply([]);
    if (!email) return;
    let active = true;
    fetchCart().then((d) => active && d && apply(d.items)).catch(() => {});
    refreshProducts();
    return () => { active = false; };
  }, [email]);

  const save = (url, options) => {
    queue.current = queue.current.then(async () => {
      const res = await fetch(url, options);
      if (res.ok) return;
      alert((await res.json().catch(() => ({}))).error || "Gagal menyimpan keranjang.");
      const d = await fetchCart();
      if (d) apply(d.items);
    }).catch(() => {});
  };

  const put = (row) => {
    const list = rowsRef.current;
    apply(list.some((r) => r.productId === row.productId)
      ? list.map((r) => (r.productId === row.productId ? row : r))
      : [row, ...list]);
    save("/api/cart", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(row) });
  };

  const findRow = (id) => rowsRef.current.find((r) => r.productId === Number(id));

  const cart = useMemo(
    () => rows.flatMap((r) => {
      const p = getSharedProducts().find((x) => Number(x.id) === r.productId);
      return p
        ? [{ ...p, quantity: r.quantity, deliveryOption: r.deliveryOption,
             price: p.price || p.totalPrice, totalPrice: p.totalPrice || p.price }]
        : [];
    }),
    [rows, version]
  );

  const getProductStock = (product) => {
    const fresh = getSharedProducts().find((p) => String(p.id) === String(product.id));
    return fresh ? Number(fresh.stock) || 0 : Number(product.stock) || 0;
  };

  const addToCart = (product, quantity = 1) => {
    const ownerId = product.sellerId ?? product.storeId;
    if (user?.id != null && ownerId != null && Number(ownerId) === Number(user.id)) {
      return false;
    }
    const current = findRow(product.id);
    const next = (current?.quantity || 0) + quantity;
    const stock = getProductStock(product);
    if (next < 1) return false;
    if (quantity > 0 && next > stock) {
      alert(`Maaf, sisa stok toko ini tidak mencukupi! Stok tersedia: ${stock}`);
      return false;
    }
    put({
      productId: Number(product.id),
      quantity: next,
      deliveryOption: current?.deliveryOption || product.deliveryOption || "Ambil di Tempat",
    });
    return true;
  };

  const getItemQuantityInCart = (productId) => findRow(productId)?.quantity || 0;

  const updateDeliveryOption = (id, option) => {
    const row = findRow(id);
    if (row) put({ ...row, deliveryOption: option });
  };

  const removeFromCart = (id) => {
    apply(rowsRef.current.filter((r) => r.productId !== Number(id)));
    save(`/api/cart?productId=${Number(id)}`, { method: "DELETE" });
  };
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
    items.forEach((i) => removeFromCart(i.id));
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