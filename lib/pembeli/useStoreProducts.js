"use client";

import { useEffect, useState } from "react";
import { products as dummy } from "@/lib/pembeli/productsData";
import { refreshProducts, getSharedProducts } from "@/lib/productHelper";

const getJson = (url) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));

export function useStoreProducts(name) {
  const [state, setState] = useState({ saved: null, storeProducts: [], loading: true });

  useEffect(() => {
    let active = true;
    async function load() {
      let saved = null;
      let list = [];
      try {
        saved = (await getJson(`/api/stores/${encodeURIComponent(name)}`))?.store || null;
        if (saved) {
          await refreshProducts();
          list = getSharedProducts().filter((p) => p.sellerId === saved.id);
        } else {
          // toko dummy: hanya produk dengan nama toko yang sama persis
          list = dummy.filter((p) => p.store.toLowerCase() === name.toLowerCase());
        }
      } catch {}
      if (active) setState({ saved, storeProducts: list, loading: false });
    }
    if (name) load();
    return () => {
      active = false;
    };
  }, [name]);

  return state;
}