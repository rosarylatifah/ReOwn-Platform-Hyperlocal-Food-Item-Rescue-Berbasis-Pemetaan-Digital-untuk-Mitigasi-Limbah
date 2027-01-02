"use client";

import React from 'react';
import { Plus, MapPin, Package, Flame } from 'lucide-react';
import StorePopover from '../profil/StorePopover';
import { useAuth } from '@/lib/auth';
import { fraunces } from '@/lib/fonts';
import { areaOf } from '@/lib/locationPrivacy';

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

function isFreePrice(val) {
  if (val === 0) return true;
  const s = String(val ?? "").trim().toLowerCase();
  return s === "0" || s === "gratis" || s === "rp 0" || s === "rp. 0";
}

function getDisplayUrgency(rawUrgency) {
  const u = String(rawUrgency || "").trim().toLowerCase();
  if (u === "mendesak" || u === "mendadak" || u === "expired") return "Mendesak";
  if (u === "segera") return "Segera";
  return "Normal";
}

export default function ProductCard({
  item,
  showStoreInfo = false,
  showLocation = true,
  plainFont = false,
  activeStorePopover,
  setActiveStorePopover,
  onAddToCart,
  onSelectProduct,
  onReportProduct
}) {
  const { user } = useAuth();
  const ownerId = item.sellerId ?? item.storeId;
  const isOwnProduct =
    user?.id != null && ownerId != null && Number(ownerId) === Number(user.id);

  const storeName = item.store || item.merchant || "REOWN MERCHANT";
  const effectiveUrgency = getDisplayUrgency(item.urgency);
  const isMendesak = effectiveUrgency === "Mendesak";
  const isFood = String(item.category || "").trim().toLowerCase() === "makanan";

  const displayPrice =
    isMendesak || isFreePrice(item.price) ? "Gratis" : item.price;

  const displayOriginalPrice =
    item.originalPrice && !isFreePrice(item.originalPrice)
      ? item.originalPrice
      : null;

  return (
    <div
      className={`font-[family-name:var(--font-body)] group relative box-border w-full rounded-2xl border border-stone-100 bg-white shadow-[0_10px_30px_rgba(120,70,30,0.08)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#D85834]/40 hover:shadow-[0_20px_44px_rgba(120,70,30,0.15)] md:rounded-[22px] ${
        activeStorePopover === item.id ? 'z-30' : 'z-[1]'
      }`}
    >
      {/* BADGE JARAK */}
      <span className="absolute left-1.5 top-1.5 z-[2] rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-stone-900 shadow-md backdrop-blur md:left-3 md:top-3 md:px-3 md:py-1 md:text-[11px]">
        {item.distance || '1.2 km'}
      </span>

      {/* WADAH GAMBAR */}
      <div className="relative h-[100px] w-full overflow-hidden rounded-t-2xl bg-gradient-to-br from-amber-100 to-orange-200 md:h-[150px] md:rounded-t-[22px]">
        <img
          src={item.image}
          alt={item.name}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.08]"
        />
      </div>

      {/* INFO PRODUK */}
      <div className="p-2.5 md:p-4">
        {/* NAMA PRODUK */}
        <h4
          className={`font-[family-name:var(--font-body)] font-bold line-clamp-2 min-h-[2.5em] text-[13px] leading-tight text-stone-900 transition-colors duration-200 group-hover:text-[#D85834] md:line-clamp-1 md:min-h-0 md:text-base ${
            showStoreInfo || showLocation ? 'mb-1' : 'mb-2'
          }`}
        >
          {item.name}
        </h4>

        {/* NAMA TOKO */}
        {showStoreInfo && (
          <div className="relative mb-1 inline-block max-w-full align-top md:mb-2 md:max-w-none md:align-baseline">
            <span
              onClick={(e) => {
                e.stopPropagation();
                if (setActiveStorePopover) {
                  setActiveStorePopover(activeStorePopover === item.id ? null : item.id);
                }
              }}
              className="block cursor-pointer truncate text-[11px] font-bold text-[#000000] underline underline-offset-2 transition-colors hover:text-[#B94524] md:inline md:overflow-visible md:text-clip md:whitespace-normal md:text-xs"
            >
              {storeName}
            </span>

            {activeStorePopover === item.id && (
              <StorePopover
                store={{
                  name: storeName,
                  location: item.location || item.address || 'Batam Centre',
                  totalProducts: 9,
                  logo: item.image
                }}
                onClose={() => setActiveStorePopover(null)}
                positionStyle={{
                  top: '24px',
                  left: '0px'
                }}
              />
            )}
          </div>
        )}

        {/* AREA */}
        {showLocation && (
          <p className="mb-1.5 flex items-center gap-1 truncate text-[10px] text-stone-600 md:text-xs">
            <MapPin size={12} className="shrink-0 text-[#D85834]" />
            <span className="truncate">{areaOf(item.location || item.address || "Batam")}</span>
          </p>
        )}

        {/* URGENSI (sama seperti Kelola Produk) */}
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-2.5 py-1.5 ring-1 ring-stone-200/80 md:mb-3">
          <span className="text-[10px] font-bold uppercase tracking-wide text-stone-500">
            Urgensi
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold md:text-[11px] ${
              effectiveUrgency === 'Mendesak'
                ? 'bg-red-100 text-red-700'
                : effectiveUrgency === 'Segera'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-stone-200/70 text-stone-700'
            }`}
          >
            {effectiveUrgency !== 'Normal' && <Flame size={11} />}
            {effectiveUrgency}
          </span>
        </div>

        <div className="flex flex-col gap-2 md:gap-2.5">
          <div>
            <span className={`${plainFont ? 'text-[15px] font-bold' : `${fraunces.className} text-sm font-medium md:text-base`} block text-[#000000]`}>
              {displayPrice}
            </span>
            {displayOriginalPrice && (
              <span className="text-[10px] text-stone-400 line-through md:text-[11px]">
                {displayOriginalPrice}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isOwnProduct}
              onClick={(e) => {
                e.stopPropagation();
                if (!isOwnProduct) onAddToCart(item);
              }}
              title={isOwnProduct ? "Ini produk tokomu sendiri" : "Tambah ke Keranjang"}
              aria-label={isOwnProduct ? "Produk tokomu sendiri" : "Tambah ke keranjang"}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border-[1.5px] transition-all duration-200 ${
                isOwnProduct
                  ? "cursor-not-allowed border-stone-200 bg-stone-100 text-stone-300"
                  : `border-stone-300 bg-white text-stone-900 hover:-translate-y-0.5 hover:bg-stone-100 hover:shadow-lg active:translate-y-0 active:scale-95 ${focusRing}`
              }`}
            >
              <Plus size={15} />
            </button>

            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSelectProduct(item); }}
              className={`flex-1 whitespace-nowrap rounded-xl border-[1.5px] border-stone-300 bg-white px-2 py-2 text-[11px] font-semibold text-stone-900 transition-all duration-200 hover:-translate-y-0.5 hover:bg-stone-100 hover:shadow-lg active:translate-y-0 active:scale-95 md:px-3 md:text-xs ${focusRing}`}
            >
              Lihat Detail
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}