"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getSharedProducts, PRODUCTS_UPDATED_EVENT } from "@/lib/productHelper";

export { compressImage } from "@/lib/productHelper";

const ProductsContext = createContext(null);

export function ProductsProvider({ children }) {
  const [allProducts, setAllProducts] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setAllProducts(getSharedProducts());
      setReady(true);
    };
    sync();
    window.addEventListener(PRODUCTS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PRODUCTS_UPDATED_EVENT, sync);
  }, []);

  const value = useMemo(
    () => ({ allProducts, sellerProducts: allProducts, ready }),
    [allProducts, ready]
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProductsStore() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProductsStore harus dipakai di dalam <ProductsProvider>");
  return ctx;
}