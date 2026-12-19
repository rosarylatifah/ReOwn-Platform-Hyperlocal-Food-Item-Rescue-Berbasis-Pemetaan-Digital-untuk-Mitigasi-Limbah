"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { products as staticProducts } from "@/lib/pembeli/productsData";
import { WATCHED_FIELDS, logProductEvent } from "@/lib/admin/persist";
import { isExpired } from "@/lib/pembeli/productExpiry";
import {
  SELLER_PRODUCTS_KEY,
  PRODUCTS_UPDATED_EVENT,
  getSellerProducts,
  saveSellerProducts,
  normalizeProductItem,
  compressImage,
} from "@/lib/productHelper";

export { compressImage };

const ProductsContext = createContext(null);

export function ProductsProvider({ children }) {
  const [sellerProducts, setSellerProducts] = useState([]);
  const [ready, setReady] = useState(false);
  const latest = useRef([]);
  latest.current = sellerProducts;

  const syncFromStorage = useCallback(() => {
    const now = Date.now();
    const list = getSellerProducts()
      .map((p) => normalizeProductItem(p, now))
      .filter((p) => !isExpired(p, now));
    setSellerProducts(list);
  }, []);

  useEffect(() => {
    syncFromStorage();
    setReady(true);
  }, [syncFromStorage]);

  useEffect(() => {
    const onStorage = (e) => {
      if (!e?.key || e.key === SELLER_PRODUCTS_KEY || e.key === "reown_seller_products") {
        syncFromStorage();
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncFromStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncFromStorage);
    };
  }, [syncFromStorage]);

  const addProduct = useCallback((p) => {
    const id = `S-${Date.now()}`;
    const item = normalizeProductItem({
      ...p,
      id,
      isSeller: true,
      createdAt: p.createdAt || Date.now(),
    });
    setSellerProducts((prev) => {
      const next = [item, ...prev];
      saveSellerProducts(next);
      return next;
    });
    logProductEvent({ kind: "baru", productId: id, name: p.name });
  }, []);

  const updateProduct = useCallback((id, patch) => {
    const before = latest.current.find((p) => p.id === id);
    if (before) {
      const fields = WATCHED_FIELDS.filter((k) => k in patch && String(patch[k]) !== String(before[k]));
      if (fields.length) {
        logProductEvent({
          kind: "ubah",
          productId: id,
          name: patch.name ?? before.name,
          fields,
          priceFrom: before.price,
          priceTo: patch.price,
        });
      }
    }
    setSellerProducts((prev) => {
      const next = prev.map((p) => (p.id === id ? normalizeProductItem({ ...p, ...patch }) : p));
      saveSellerProducts(next);
      return next;
    });
  }, []);

  const removeProduct = useCallback((id) => {
    const before = latest.current.find((p) => p.id === id);
    if (before) logProductEvent({ kind: "hapus", productId: id, name: before.name });
    setSellerProducts((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveSellerProducts(next);
      return next;
    });
  }, []);

  const allProducts = useMemo(() => {
    const now = Date.now();
    return [...sellerProducts, ...staticProducts]
      .map((p) => normalizeProductItem(p, now))
      .filter((p) => !isExpired(p, now));
  }, [sellerProducts]);

  return (
    <ProductsContext.Provider
      value={{ sellerProducts, allProducts, addProduct, updateProduct, removeProduct, ready }}
    >
      {children}
    </ProductsContext.Provider>
  );
}

export function useProductsStore() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProductsStore harus dipakai di dalam <ProductsProvider>");
  return ctx;
}