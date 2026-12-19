"use client";

import React from 'react';
import { Store } from 'lucide-react';
import ProductCard from './ProductCard';
import { fraunces } from '@/lib/fonts';

export default function ProductGrid({
  products,
  hideStore = false,
  activeStorePopover,
  setActiveStorePopover,
  onAddToCart,
  onSelectDetail,
  onReport
}) {
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[26px] border-2 border-dashed border-[#E4CFB2] bg-white px-5 py-16 text-center shadow-[0_10px_30px_rgba(120,70,30,0.08)]">
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#FBE9E2] text-[#D85834]">
          <Store size={24} />
        </div>
        <h3 className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>
          Belum Ada Produk
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Belum ada produk yang diposting oleh penjual.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 md:grid-cols-3 md:gap-x-6 md:gap-y-8 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((item) => (
        <ProductCard
          key={item.id}
          item={item}
          showStoreInfo={!hideStore}
          showLocation
          activeStorePopover={activeStorePopover}
          setActiveStorePopover={setActiveStorePopover}
          onAddToCart={onAddToCart}
          onSelectProduct={onSelectDetail}
          onReportProduct={onReport}
        />
      ))}
    </div>
  );
}