"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Apple, ChevronLeft, ChevronRight } from "lucide-react";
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

function getFoodProductsFromLocalStorage() {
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
      if (!isFoodCategory(rawCat) && !isFoodCategory(subCat)) return;

      const stock = getProductStock(item);
      const name = String(
        item.name ?? item.productName ?? item.title ?? item.nama ?? `Produk Makanan ${idx + 1}`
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

export default function AvailableFoodCard({
  isSelected,
  onClick,
  value = 0,
  productCount = 0,
  href = "/penjual/kelola-produk?category=food",
}) {
  const router = useRouter();
  const [foodProducts, setFoodProducts] = useState(() => getFoodProductsFromLocalStorage());
  const [productIndex, setProductIndex] = useState(0);
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const refreshStats = () => {
      const nextList = getFoodProductsFromLocalStorage();
      setFoodProducts(nextList);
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
    if (foodProducts.length > 0) {
      const safeIdx = Math.min(productIndex, foodProducts.length - 1);
      const current = foodProducts[safeIdx];
      return {
        activeProductName: current.name,
        displayedStock: current.stock,
        displayedProductsCount: foodProducts.length,
      };
    }
    return {
      activeProductName: "",
      displayedStock: value,
      displayedProductsCount: productCount,
    };
  }, [foodProducts, productIndex, value, productCount, syncTick]);

  const handleCardClick = (e) => {
    if (onClick) onClick(e);
    if (href) router.push(href);
  };

  const handlePrevProduct = (e) => {
    e.stopPropagation();
    if (foodProducts.length <= 1) return;
    setProductIndex((prev) => (prev === 0 ? foodProducts.length - 1 : prev - 1));
  };

  const handleNextProduct = (e) => {
    e.stopPropagation();
    if (foodProducts.length <= 1) return;
    setProductIndex((prev) => (prev === foodProducts.length - 1 ? 0 : prev + 1));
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
          ? "border-2 border-[#F23A10] bg-[#FFF1EC] shadow-[6px_8px_14px_-4px_rgba(242,58,16,0.22)]"
          : "border-2 border-transparent bg-white shadow-[4px_6px_12px_-4px_rgba(0,0,0,0.14)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-xs font-bold uppercase leading-tight tracking-wider text-stone-700 md:text-[13px]">
            Makanan Tersedia
          </span>
          {activeProductName && (
            <p className="mt-1 truncate text-xs font-bold text-[#F23A10]">
              {activeProductName}
            </p>
          )}
        </div>
        <div className="shrink-0 rounded-xl bg-[#F23A10]/10 p-2 text-[#F23A10]">
          <Apple size={18} />
        </div>
      </div>

      <div className="my-3 flex items-center justify-between gap-2">
        <h4
          className={`${fraunces.className} text-5xl font-black leading-none tracking-tight text-stone-900 md:text-6xl`}
        >
          {displayedStock}
        </h4>

        {foodProducts.length > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevProduct}
              aria-label="Produk makanan sebelumnya"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 transition hover:border-[#F23A10] hover:bg-orange-50 hover:text-[#F23A10]"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={handleNextProduct}
              aria-label="Produk makanan berikutnya"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 transition hover:border-[#F23A10] hover:bg-orange-50 hover:text-[#F23A10]"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-sm font-medium text-stone-500">
        <span className="leading-snug">
          {displayedStock} stok makanan aktif dari {displayedProductsCount} produk
        </span>
        <ChevronRight size={16} color="#F23A10" className="shrink-0" />
      </div>
    </div>
  );
}