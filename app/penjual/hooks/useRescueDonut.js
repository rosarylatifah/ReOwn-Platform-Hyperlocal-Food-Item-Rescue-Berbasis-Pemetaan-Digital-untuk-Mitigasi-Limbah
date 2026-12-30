"use client";

import { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { useOrders } from "@/lib/ordersStore";

const BULAN_PENUH = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const HARI_SINGKAT = ["Sn", "Sl", "Ra", "Ka", "Ju", "Sa", "Mg"];

export function toIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatSlashDate(isoStr) {
  if (!isoStr) return "";
  const [y, m, d] = isoStr.split("-");
  if (!y || !m || !d) return "";
  return `${d}/${m}/${y}`;
}

export function parseRupiahAmount(priceInput) {
  if (typeof priceInput === "number" && Number.isFinite(priceInput)) {
    return Math.max(0, priceInput);
  }
  const str = String(priceInput || "").trim().toLowerCase();
  if (!str || str === "gratis" || str === "free") return 0;
  const digitsOnly = str.replace(/[^0-9]/g, "");
  const parsed = parseInt(digitsOnly, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return `Rp ${num.toLocaleString("id-ID")}`;
}

function resolveOrderCategory(order) {
  const raw =
    order?.category ??
    order?.categoryName ??
    order?.itemCategory ??
    order?.productCategory ??
    order?.jenis ??
    order?.type ??
    "";

  const text =
    typeof raw === "object" && raw !== null
      ? String(raw.name || raw.label || raw.slug || "")
      : String(raw);

  const lower = text.toLowerCase().trim();

  if (
    lower.includes("barang") ||
    lower.includes("item") ||
    lower.includes("thrift") ||
    lower.includes("non-food") ||
    lower.includes("non makanan")
  ) {
    return "Barang";
  }

  if (
    lower.includes("makanan") ||
    lower.includes("food") ||
    lower.includes("minuman") ||
    lower.includes("roti") ||
    lower.includes("kue")
  ) {
    return "Makanan";
  }

  return "Barang";
}

export function buildCalendarCells(year, monthIndex) {
  const firstDayMondayBased = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells = [];

  for (let i = firstDayMondayBased - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const d = new Date(year, monthIndex - 1, day);
    cells.push({ day, dateObj: d, inMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({ day, dateObj: d, inMonth: true });
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0 || cells.length < 35) {
    const d = new Date(year, monthIndex + 1, nextDay);
    cells.push({ day: nextDay, dateObj: d, inMonth: false });
    nextDay += 1;
  }

  return cells;
}

export function useRescueDonut() {
  const { sellerOrders: orders } = useOrders();
  const [activeCategory, setActiveCategory] = useState("food");

  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [storageTick, setStorageTick] = useState(0);

  const initialDate = useMemo(() => new Date(nowMs), [nowMs]);
  const [pickedDate, setPickedDate] = useState(() => toIsoDate(initialDate));
  const [isManualDate, setIsManualDate] = useState(false);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialDate.getMonth());

  const pickerWrapRef = useRef(null);

  useEffect(() => {
    setMounted(true);
    const syncTime = () => setNowMs(Date.now());
    syncTime();
    const interval = setInterval(syncTime, 5_000);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") syncTime();
    };

    const onStorage = () => {
      setStorageTick((t) => t + 1);
      syncTime();
    };

    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);
    window.addEventListener("storage", onStorage);
    window.addEventListener("reown:products-updated", onStorage);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("reown:products-updated", onStorage);
    };
  }, []);

  useEffect(() => {
    if (isManualDate) return;
    const current = new Date(nowMs);
    const iso = toIsoDate(current);
    setPickedDate((prev) => (prev === iso ? prev : iso));
    setViewYear((prev) => (prev === current.getFullYear() ? prev : current.getFullYear()));
    setViewMonth((prev) => (prev === current.getMonth() ? prev : current.getMonth()));
  }, [nowMs, isManualDate]);

  useEffect(() => {
    if (!calendarOpen) return;
    const onOutside = (e) => {
      if (pickerWrapRef.current && !pickerWrapRef.current.contains(e.target)) {
        setCalendarOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === "Escape") setCalendarOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [calendarOpen]);

  const parseOrderDate = useCallback(
    (dateStr) => {
      if (!dateStr) return null;

      const d = new Date(dateStr);
      if (!Number.isNaN(d.getTime())) return d;

      const monthsMap = {
        jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, jun: 5,
        jul: 6, agu: 7, sep: 8, okt: 9, nov: 10, des: 11,
      };

      const cleanStr = String(dateStr).toLowerCase();
      for (const [mName, mIndex] of Object.entries(monthsMap)) {
        if (cleanStr.includes(mName)) {
          const numbers = cleanStr.match(/\d+/g);
          if (numbers && numbers.length >= 2) {
            const day = parseInt(numbers[0], 10);
            const year = parseInt(
              numbers.find((num) => num.length === 4) || new Date(nowMs).getFullYear(),
              10
            );
            return new Date(year, mIndex, day);
          }
        }
      }
      return null;
    },
    [nowMs]
  );

  const yearOptions = useMemo(() => {
    const currentYear = new Date(nowMs).getFullYear();
    const minYear = currentYear - 2;
    const set = new Set([minYear, currentYear - 1, currentYear]);
    if (viewYear >= minYear && viewYear <= currentYear) {
      set.add(viewYear);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [nowMs, viewYear]);

  const openCalendarPopup = useCallback(() => {
    if (pickedDate) {
      const [y, m] = pickedDate.split("-");
      setViewYear(Number(y));
      setViewMonth(Number(m) - 1);
    } else {
      const base = new Date(nowMs);
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
    }
    setCalendarOpen((prev) => !prev);
  }, [pickedDate, nowMs]);

  const handleSelectDay = useCallback((dateObj) => {
    const iso = toIsoDate(dateObj);
    setIsManualDate(true);
    setPickedDate(iso);
    setViewYear(dateObj.getFullYear());
    setViewMonth(dateObj.getMonth());
    setCalendarOpen(false);
  }, []);

  const handlePrevMonth = useCallback(() => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }, [viewMonth]);

  const handleNextMonth = useCallback(() => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }, [viewMonth]);

  const stats = useMemo(() => {
    const completedOrders = (orders || []).filter((order) => {
      const isCompleted = String(order?.status || "").toLowerCase().trim() === "selesai";
      if (!isCompleted) return false;

      const orderDateStr =
        order.completedAt || order.handedOverAt || order.createdAt || order.orderDate;
      const orderDate = parseOrderDate(orderDateStr);
      if (!orderDate || Number.isNaN(orderDate.getTime())) return false;

      return toIsoDate(orderDate) === pickedDate;
    });

    let totalFood = 0;
    let totalItem = 0;

    completedOrders.forEach((order) => {
      const qty = Math.max(1, Number(order.quantity ?? order.qty) || 1);
      const resolvedCat = resolveOrderCategory(order);

      if (resolvedCat === "Makanan") {
        totalFood += qty;
      } else {
        totalItem += qty;
      }
    });

    const total = totalFood + totalItem;
    return {
      foodCount: totalFood,
      itemCount: totalItem,
      sumAll: total,
      foodPercentage: total > 0 ? Math.round((totalFood / total) * 100) : 0,
      itemPercentage: total > 0 ? Math.round((totalItem / total) * 100) : 0,
    };
  }, [orders, pickedDate, nowMs, storageTick, parseOrderDate]);

  const monthlyIncomeItems = useMemo(() => {
    const currentDate = new Date(nowMs);
    const targetYear = currentDate.getFullYear();
    const targetMonth = currentDate.getMonth();
    const minYear = targetYear - 2;

    return (orders || [])
      .filter((order) => {
        const isCompleted = String(order?.status || "").toLowerCase().trim() === "selesai";
        if (!isCompleted) return false;
        const dt = parseOrderDate(
          order?.completedAt || order?.handedOverAt || order?.createdAt || order?.orderDate
        );
        if (!dt || Number.isNaN(dt.getTime())) return false;
        const yr = dt.getFullYear();
        if (yr < minYear || yr > targetYear) return false;
        return yr === targetYear && dt.getMonth() === targetMonth;
      })
      .map((order, idx) => {
        const dt = parseOrderDate(
          order?.completedAt || order?.handedOverAt || order?.createdAt || order?.orderDate
        );
        const qty = Math.max(1, Number(order?.quantity ?? order?.qty) || 1);
        const unitPrice = parseRupiahAmount(
          order?.unitPrice ?? order?.price ?? order?.totalPrice ?? order?.total ?? 0
        );
        const itemTotal = unitPrice * qty;
        const resolvedCat = resolveOrderCategory(order);
        const isFood = resolvedCat === "Makanan";

        return {
          id: order?.id ?? `inc-${idx}`,
          completedDate: dt,
          completedLabel: dt
            ? dt.toLocaleString("id-ID", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "-",
          productName: order?.productName || order?.name || order?.title || "Produk",
          urgency: order?.urgency || "Normal",
          category: isFood ? "Makanan" : "Barang",
          isFood,
          qty,
          itemTotal,
        };
      })
      .sort((a, b) => (b.completedDate?.getTime() || 0) - (a.completedDate?.getTime() || 0));
  }, [orders, nowMs, storageTick, parseOrderDate]);

  const monthlyTotalAmount = useMemo(
    () => monthlyIncomeItems.reduce((sum, item) => sum + item.itemTotal, 0),
    [monthlyIncomeItems]
  );

  const todayIso = toIsoDate(new Date(nowMs));
  const infoPeriode = formatSlashDate(pickedDate) || formatSlashDate(todayIso);
  const calendarCells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);

  return {
    mounted,
    nowMs,
    activeCategory,
    setActiveCategory,
    pickedDate,
    isManualDate,
    calendarOpen,
    viewYear,
    setViewYear,
    viewMonth,
    setViewMonth,
    pickerWrapRef,
    yearOptions,
    calendarCells,
    todayIso,
    infoPeriode,
    openCalendarPopup,
    handleSelectDay,
    handlePrevMonth,
    handleNextMonth,
    ...stats,
    monthlyIncomeItems,
    monthlyTotalAmount,
    bulanPenuh: BULAN_PENUH,
    hariSingkat: HARI_SINGKAT,
  };
}