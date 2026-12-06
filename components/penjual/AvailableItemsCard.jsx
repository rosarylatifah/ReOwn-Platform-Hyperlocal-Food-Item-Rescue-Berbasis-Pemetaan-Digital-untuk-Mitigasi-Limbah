"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Box, ChevronLeft, ChevronRight } from "lucide-react";
import { fraunces } from "@/lib/fonts";

const PRODUCT_STORAGE_KEYS = [
  "reown:products:v1",
  "reown:seller-products:v1",
  "reown_seller_products",
  "seller_products",
  "products",
];

function extractProductArrays(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") {
    for (const key of ["products", "items", "data", "list"]) {
      if (Array.isArray(parsed[key])) return parsed[key];
    }
  }
  return [];
}

function getItemProductsFromLocalStorage() {
  if (typeof window === "undefined") return [];

  const isFoodCategory = (val) => {
    const s = String(val || "").toLowerCase().trim();
    return (
      s.includes("makanan") ||
      s.includes("food") ||
      s.includes("kuliner") ||
      s.includes("snack")
    );
  };

  const isItemCategory = (val) => {
    const s = String(val || "").toLowerCase().trim();
    return (
      s.includes("barang") ||
      s.includes("item") ||
      s.includes("produk") ||
      s.includes("non-food")
    );
  };

  const getProductStock = (prod) => {
    if (!prod || typeof prod !== "object") return 0;
    const rawStock =
      prod.stock ??
      prod.stok ??
      prod.quantity ??
      prod.qty ??
      prod.availableStock ??
      0;
    const num = Number(rawStock);
    return Number.isFinite(num) && num > 0 ? num : 0;
  };

  const isActiveProduct = (prod) => {
    if (!prod || typeof prod !== "object") return false;
    if (typeof prod.isActive === "boolean") return prod.isActive;
    if (typeof prod.active === "boolean") return prod.active;
    const st = String(prod.status ?? prod.state ?? "").toLowerCase().trim();
    if (!st) return true;
    return ![
      "nonaktif",
      "inactive",
      "arsip",
      "archived",
      "draft",
      "non-aktif",
      "dihapus",
    ].includes(st);
  };

  const mapFromList = (list) => {
    const items = [];
    list.forEach((item, idx) => {
      if (!item || typeof item !== "object" || !isActiveProduct(item)) return;
      const rawCat = String(item.category ?? item.kategori ?? item.type ?? "").trim();
      const subCat = String(
        item.subCategory ?? item.subKategori ?? item.categoryName ?? item.kategoriNama ?? ""
      ).trim();
      const matchesItem =
        isItemCategory(rawCat) ||
        isItemCategory(subCat) ||
        (!isFoodCategory(rawCat) && !isFoodCategory(subCat));
      if (!matchesItem) return;

      const stock = getProductStock(item);
      const name = String(
        item.name ?? item.productName ?? item.title ?? item.nama ?? `Produk Barang ${idx + 1}`
      ).trim();

      items.push({
        id: item.id ?? `${name}-${idx}`,
        name,
        stock,
      });
    });
    return items;
  };

  for (const key of PRODUCT_STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const list = extractProductArrays(parsed);
      if (list.length > 0) return mapFromList(list);
    } catch {}
  }

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || (!k.toLowerCase().includes("product") && !k.toLowerCase().includes("produk"))) {
        continue;
      }
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const list = extractProductArrays(parsed);
      const hasProductShape = list.some(
        (it) =>
          it &&
          typeof it === "object" &&
          ("stock" in it || "stok" in it || "category" in it || "kategori" in it)
      );
      if (hasProductShape) return mapFromList(list);
    }
  } catch {}

  return [];
}

export default function AvailableItemsCard({
  isSelected,
  onClick,
  value = 0,
  productCount = 0,
  href = "/penjual/kelola-produk?category=item",
}) {
  const router = useRouter();
  const [itemProducts, setItemProducts] = useState(() => getItemProductsFromLocalStorage());
  const [productIndex, setProductIndex] = useState(0);
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const refreshStats = () => {
      const nextList = getItemProductsFromLocalStorage();
      setItemProducts(nextList);
      setProductIndex((prev) => {
        if (nextList.length === 0) return 0;
        return prev >= nextList.length ? 0 : prev;
      });
      setSyncTick((t) => t + 1);
    };

    refreshStats();
    const interval = setInterval(refreshStats, 2000);

    const onStorage = (e) => {
      if (
        !e.key ||
        e.key.toLowerCase().includes("product") ||
        e.key.toLowerCase().includes("produk")
      ) {
        refreshStats();
      }
    };

    const onCustomUpdate = () => refreshStats();
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") refreshStats();
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("reown:products-updated", onCustomUpdate);
    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("reown:products-updated", onCustomUpdate);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, []);

  const { activeProductName, displayedStock, displayedProductsCount } = useMemo(() => {
    void syncTick;
    if (itemProducts.length > 0) {
      const safeIdx = Math.min(productIndex, itemProducts.length - 1);
      const current = itemProducts[safeIdx];
      return {
        activeProductName: current.name,
        displayedStock: current.stock,
        displayedProductsCount: itemProducts.length,
      };
    }
    return {
      activeProductName: "",
      displayedStock: value,
      displayedProductsCount: productCount,
    };
  }, [itemProducts, productIndex, value, productCount, syncTick]);

  const handleCardClick = (e) => {
    if (onClick) onClick(e);
    if (href) router.push(href);
  };

  const handlePrevProduct = (e) => {
    e.stopPropagation();
    if (itemProducts.length <= 1) return;
    setProductIndex((prev) => (prev === 0 ? itemProducts.length - 1 : prev - 1));
  };

  const handleNextProduct = (e) => {
    e.stopPropagation();
    if (itemProducts.length <= 1) return;
    setProductIndex((prev) => (prev === itemProducts.length - 1 ? 0 : prev + 1));
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleCardClick(e);
        }
      }}
      className={`flex h-full cursor-pointer flex-col justify-between rounded-[22px] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[6px_8px_14px_-4px_rgba(0,0,0,0.22)] ${
        isSelected
          ? "border-2 border-[#16A34A] bg-[#F0FDF4] shadow-[6px_8px_14px_-4px_rgba(22,163,74,0.22)]"
          : "border-2 border-transparent bg-white shadow-[4px_6px_12px_-4px_rgba(0,0,0,0.14)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-xs font-bold uppercase leading-tight tracking-wider text-stone-700 md:text-[13px]">
            Barang Tersedia
          </span>
          {activeProductName && (
            <p className="mt-1 truncate text-xs font-bold text-[#16A34A]">
              {activeProductName}
            </p>
          )}
        </div>
        <div className="shrink-0 rounded-xl bg-[#16A34A]/10 p-2 text-[#16A34A]">
          <Box size={18} />
        </div>
      </div>

      <div className="my-3 flex items-center justify-between gap-2">
        <h4
          className={`${fraunces.className} text-5xl font-black leading-none tracking-tight text-stone-900 md:text-6xl`}
        >
          {displayedStock}
        </h4>

        {itemProducts.length > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevProduct}
              aria-label="Produk barang sebelumnya"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 transition hover:border-[#16A34A] hover:bg-emerald-50 hover:text-[#16A34A]"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={handleNextProduct}
              aria-label="Produk barang berikutnya"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 transition hover:border-[#16A34A] hover:bg-emerald-50 hover:text-[#16A34A]"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-sm font-medium text-stone-500">
        <span className="leading-snug">
          {displayedStock} stok barang aktif dari {displayedProductsCount} produk
        </span>
        <ChevronRight size={16} color="#16A34A" className="shrink-0" />
      </div>
    </div>
  );
}``