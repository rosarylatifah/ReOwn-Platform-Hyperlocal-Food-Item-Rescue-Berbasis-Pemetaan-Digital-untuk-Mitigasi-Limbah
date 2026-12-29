"use client";

import React, { useState, useEffect, useMemo } from "react";

import SellerNavbar from "@/components/penjual/SellerNavbar";
import DonutChart from "@/components/penjual/DonutChart";
import AvailableItemsCard from "@/components/penjual/AvailableItemsCard";
import AvailableFoodsCard from "@/components/penjual/AvailableFoodsCard";
import MonthlyIncomeSection from "@/components/penjual/MonthlyIncomeSection";
import StatusDot from "@/components/ui/StatusDot";
import { fraunces, gochiHand } from "@/lib/fonts";
import { useAuth } from "@/lib/auth";
import { useSellerDashboard } from "@/app/penjual/hooks/useSellerDashboard";

export default function SellerBerandaPage() {
  const { user } = useAuth();
  const {
    setActiveModal,
    chartScale,
    activeTooltip,
    setActiveTooltip,
    handleChartScroll,
  } = useSellerDashboard();

  const [isMounted, setIsMounted] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [myProducts, setMyProducts] = useState([]);

  useEffect(() => {
    setIsMounted(true);
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadMyProducts = async () => {
      if (!user?.id) {
        setMyProducts([]);
        return;
      }
      try {
        const res = await fetch("/api/products", { cache: "no-store" });
        if (!res.ok) return;
        const d = await res.json();
        const list = Array.isArray(d) ? d : Array.isArray(d?.products) ? d.products : [];
        const mine = list.filter((p) => {
          const ownerId = p.seller_id ?? p.sellerId;
          const isMine = ownerId != null && String(ownerId) === String(user.id);
          const status = String(p.status || "").toLowerCase().trim();
          const isActive = !status || status === "aktif" || status === "active";
          return isMine && isActive;
        });
        if (!cancelled) setMyProducts(mine);
      } catch {}
    };

    loadMyProducts();
    window.addEventListener("reown:products-updated", loadMyProducts);
    return () => {
      cancelled = true;
      window.removeEventListener("reown:products-updated", loadMyProducts);
    };
  }, [user?.id]);

  const { foodItems, foodTotalStock, barangItems, barangTotalStock } = useMemo(() => {
    const food = [];
    const barang = [];
    for (const p of myProducts) {
      const cat = String(p.category || "").toLowerCase().trim();
      const entry = { id: p.id, name: p.name, stock: Number(p.stock) || 0 };
      if (cat.includes("makanan") || cat.includes("food")) {
        food.push(entry);
      } else {
        barang.push(entry);
      }
    }
    return {
      foodItems: food,
      foodTotalStock: food.reduce((sum, it) => sum + it.stock, 0),
      barangItems: barang,
      barangTotalStock: barang.reduce((sum, it) => sum + it.stock, 0),
    };
  }, [myProducts]);

  const formattedTime = currentTime
    .toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
    .replace(/:/g, ".");

  const formattedDate = currentTime.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-[#FFF7E9] pb-10">
      <SellerNavbar activeTab="beranda" />

      <div className="mx-auto max-w-[1280px] px-5 pb-6 pt-24 md:px-8">
        {/* HEADER WELCOME */}
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border-2 border-[#F23A10] bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#E0452A]">
              <StatusDot />
              Dasbor penjual
            </p>
            <h1 className={`${fraunces.className} mt-3 text-3xl font-extrabold uppercase leading-[1.05] tracking-tight text-stone-900 md:text-[2.6rem]`}>
              Halo, Penjual
            </h1>
            <p className={`${gochiHand.className} mt-2 text-base leading-relaxed text-stone-600`}>
              Berikut ringkasan performa toko dan aktivitas ReOwn kamu hari ini.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-stone-900 shadow-sm">
            {isMounted ? (
              <>
                <span className="text-[#F23A10] font-mono">{formattedTime} WIB</span>
                <span className="text-stone-300">|</span>
                <span className="font-normal text-stone-500">{formattedDate}</span>
              </>
            ) : (
              <span className="text-stone-400 font-mono">Memuat waktu...</span>
            )}
          </div>
        </div>

        {/* BARIS ATAS: CHART & STATS */}
        <div className="mb-7 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[1fr_340px]">
          <DonutChart
            chartScale={chartScale}
            onScroll={handleChartScroll}
            onOpenModal={(modalName) => setActiveModal(modalName)}
            activeTooltip={activeTooltip}
            setActiveTooltip={setActiveTooltip}
          />

          <div className="flex flex-col gap-4">
            <AvailableItemsCard
              items={barangItems}
              value={barangTotalStock}
              productCount={barangItems.length}
              onOpenModal={() => setActiveModal("barang-tersedia")}
            />
            <AvailableFoodsCard
              items={foodItems}
              value={foodTotalStock}
              productCount={foodItems.length}
              onOpenModal={() => setActiveModal("makanan-tersedia")}
            />
          </div>
        </div>

        {/* BARIS BAWAH */}
        <MonthlyIncomeSection compact />
      </div>
    </div>
  );
}