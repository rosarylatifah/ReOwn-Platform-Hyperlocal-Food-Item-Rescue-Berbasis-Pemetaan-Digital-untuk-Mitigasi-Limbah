"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, ChevronLeft, ChevronRight } from "lucide-react";
import { fraunces } from "@/lib/fonts";

export default function AvailableItemsCard({
  isSelected,
  onClick,
  value = 0,
  productCount = 0,
  items = [],
  href = "/penjual/kelola-produk?category=item",
}) {
  const router = useRouter();
  const [productIndex, setProductIndex] = useState(0);

  const itemProducts = useMemo(() => (Array.isArray(items) ? items : []), [items]);

  const { activeProductName, displayedStock, displayedProductsCount } = useMemo(() => {
    if (itemProducts.length > 0) {
      const safeIdx = Math.min(productIndex, itemProducts.length - 1);
      const current = itemProducts[safeIdx];
      return {
        activeProductName: current?.name || "",
        displayedStock: Number(current?.stock) || 0,
        displayedProductsCount: itemProducts.length,
      };
    }
    return {
      activeProductName: "",
      displayedStock: Number(value) || 0,
      displayedProductsCount: Number(productCount) || 0,
    };
  }, [itemProducts, productIndex, value, productCount]);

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
}