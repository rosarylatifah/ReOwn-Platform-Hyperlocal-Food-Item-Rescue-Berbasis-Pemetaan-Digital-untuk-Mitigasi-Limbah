"use client";

import React, { useMemo, useState, useEffect } from "react";
import {
  Wallet,
  FileSpreadsheet,
  FileDown,
  Flame,
  Calendar,
  ChevronDown,
} from "lucide-react";
import StatusDot from "@/components/ui/StatusDot";
import { fraunces } from "@/lib/fonts";
import { useOrders } from "@/lib/ordersStore";
import { parseRupiahAmount, formatRupiah } from "@/app/penjual/hooks/useRescueDonut";

const BULAN_PENUH = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function parseOrderDate(dateStr) {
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
          numbers.find((num) => num.length === 4) || new Date().getFullYear(),
          10
        );
        return new Date(year, mIndex, day);
      }
    }
  }
  return null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function MonthlyIncomeSection({ compact = false }) {
  const { sellerOrders: orders } = useOrders();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [isManualPeriod, setIsManualPeriod] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    syncNow();
    const timer = setInterval(syncNow, 5_000);
    const onFocusOrVis = () => {
      if (document.visibilityState === "visible") syncNow();
    };
    window.addEventListener("focus", onFocusOrVis);
    document.addEventListener("visibilitychange", onFocusOrVis);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVis);
      document.removeEventListener("visibilitychange", onFocusOrVis);
    };
  }, []);

  useEffect(() => {
    const live = new Date(nowMs);
    const currentYear = live.getFullYear();
    const minYear = currentYear - 2;

    if (!isManualPeriod) {
      setSelectedYear((prev) => (prev === currentYear ? prev : currentYear));
      setSelectedMonth((prev) => (prev === live.getMonth() ? prev : live.getMonth()));
    } else if (selectedYear < minYear || selectedYear > currentYear) {
      setSelectedYear(currentYear);
      setSelectedMonth(live.getMonth());
      setIsManualPeriod(false);
    }
  }, [nowMs, isManualPeriod, selectedYear]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date(nowMs).getFullYear();
    const minYear = currentYear - 2;
    const years = [];
    for (let yr = currentYear; yr >= minYear; yr--) {
      years.push(yr);
    }
    return years;
  }, [nowMs]);

  const completedRows = useMemo(() => {
    const currentYear = new Date(nowMs).getFullYear();
    const minYear = currentYear - 2;

    return (orders || [])
      .filter((order) => {
        const statusLower = String(order?.status || "").toLowerCase().trim();
        const isCompleted =
          statusLower === "selesai" || order?.statusType === "completed";
        if (!isCompleted) return false;

        const dt = parseOrderDate(
          order?.completedAt || order?.handedOverAt || order?.createdAt || order?.orderDate
        );
        if (!dt || Number.isNaN(dt.getTime())) return false;
        const yr = dt.getFullYear();
        if (yr < minYear || yr > currentYear) return false;
        return yr === selectedYear && dt.getMonth() === selectedMonth;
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
        const rawCat = String(order?.category || "Makanan");
        const isFood =
          rawCat.toLowerCase().includes("makanan") || rawCat.toLowerCase().includes("food");

        const orderCode =
          order?.orderCode ||
          order?.orderId ||
          order?.invoice ||
          order?.id ||
          (order?.id != null ? `#ORD-${order.id}` : `#ORD-${idx + 1}`);

        const buyerName =
          order?.buyerName ||
          order?.customerName ||
          order?.pembeli ||
          order?.userName ||
          order?.buyer?.name ||
          "Pembeli";

        return {
          id: order?.id ?? `row-${idx}`,
          orderCode,
          buyerName,
          completedDate: dt,
          completedTimeLabel: dt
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
  }, [orders, selectedYear, selectedMonth, nowMs]);

  const filteredRows = useMemo(() => {
    if (categoryFilter === "all") return completedRows;
    if (categoryFilter === "food") return completedRows.filter((r) => r.isFood);
    return completedRows.filter((r) => !r.isFood);
  }, [completedRows, categoryFilter]);

  const totalIncome = useMemo(
    () => filteredRows.reduce((sum, row) => sum + row.itemTotal, 0),
    [filteredRows]
  );

  const periodTitle = `${BULAN_PENUH[selectedMonth]} ${selectedYear}`;
  const categoryLabel =
    categoryFilter === "all"
      ? "Semua Kategori"
      : categoryFilter === "food"
        ? "Makanan"
        : "Barang";

  const buildReportRowsHtml = () => {
    if (filteredRows.length === 0) {
      return `<tr><td colspan="7" style="text-align:center;padding:24px;color:#78716c;">Belum ada pesanan berstatus Selesai pada ${escapeHtml(periodTitle)}.</td></tr>`;
    }

    return filteredRows
      .map(
        (r) => `
          <tr>
            <td style="font-family:monospace;font-weight:700;">${escapeHtml(r.orderCode)}</td>
            <td>${escapeHtml(r.completedTimeLabel)}</td>
            <td style="font-weight:600;">${escapeHtml(r.buyerName)}</td>
            <td style="font-weight:700;">${escapeHtml(r.productName)}${r.qty > 1 ? ` ×${r.qty}` : ""}</td>
            <td>${escapeHtml(r.urgency)}</td>
            <td>${escapeHtml(r.category)}</td>
            <td style="text-align:right;font-weight:700;color:#c2410c;">${escapeHtml(formatRupiah(r.itemTotal))}</td>
          </tr>
        `
      )
      .join("");
  };

  const handleExportExcel = () => {
    const excelHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; font-size: 12px; }
          th, td { border: 1px solid #d6d3d1; padding: 8px 10px; }
          th { background-color: #f5f5f4; font-weight: bold; text-align: left; }
          tfoot td { background-color: #fff7ed; font-weight: bold; }
        </style>
      </head>
      <body>
        <h3>Laporan Pendapatan Bulanan ReOwn - ${escapeHtml(periodTitle)} (${escapeHtml(categoryLabel)})</h3>
        <table>
          <thead>
            <tr>
              <th>ID Pesanan</th>
              <th>Waktu Pesanan Selesai</th>
              <th>Nama Pembeli</th>
              <th>Nama Produk</th>
              <th>Urgensi</th>
              <th>Kategori</th>
              <th>Harga</th>
            </tr>
          </thead>
          <tbody>
            ${buildReportRowsHtml()}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="6" style="text-align:right;">Total Pendapatan</td>
              <td style="text-align:right;">${escapeHtml(formatRupiah(totalIncome))}</td>
            </tr>
          </tfoot>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(["\ufeff", excelHtml], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pendapatan-reown-${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const printWindow = window.open("", "_blank", "width=1024,height=768");
    if (!printWindow) {
      window.print();
      return;
    }

    const docHtml = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <title>Laporan Pendapatan - ${escapeHtml(periodTitle)}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 24px;
            color: #1c1917;
            background: #ffffff;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            border-bottom: 2px solid #e7e5e4;
            padding-bottom: 12px;
            margin-bottom: 16px;
          }
          .title {
            margin: 0;
            font-size: 22px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: -0.02em;
          }
          .subtitle {
            margin: 4px 0 0;
            font-size: 12px;
            color: #57534e;
          }
          .meta {
            font-size: 12px;
            font-weight: 700;
            color: #44403c;
            text-align: right;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
          }
          th {
            background: #f5f5f4;
            color: #44403c;
            font-weight: 700;
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 0.04em;
            text-align: left;
            padding: 9px 10px;
            border-top: 1px solid #d6d3d1;
            border-bottom: 1px solid #d6d3d1;
          }
          td {
            padding: 9px 10px;
            border-bottom: 1px solid #e7e5e4;
            vertical-align: middle;
          }
          tfoot td {
            background: #fff7ed;
            border-top: 2px solid #d6d3d1;
            border-bottom: 2px solid #d6d3d1;
            padding: 12px 10px;
            font-weight: 800;
          }
          .total-label {
            text-align: right;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.04em;
          }
          .total-value {
            text-align: right;
            font-size: 15px;
            color: #1c1917;
          }
          @media print {
            body { margin: 10mm; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 class="title">Pendapatan Bulanan — ReOwn</h1>
            <p class="subtitle">Rekap pesanan berstatus Selesai · Periode ${escapeHtml(periodTitle)} · ${escapeHtml(categoryLabel)}</p>
          </div>
          <div class="meta">${filteredRows.length} data tercatat</div>
        </div>

        <table>
          <thead>
            <tr>
              <th>ID Pesanan</th>
              <th>Waktu Pesanan Selesai</th>
              <th>Nama Pembeli</th>
              <th>Nama Produk</th>
              <th>Urgensi</th>
              <th>Kategori</th>
              <th style="text-align:right;">Harga</th>
            </tr>
          </thead>
          <tbody>
            ${buildReportRowsHtml()}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="6" class="total-label">Total Harga / Pendapatan (${escapeHtml(periodTitle)})</td>
              <td class="total-value">${escapeHtml(formatRupiah(totalIncome))}</td>
            </tr>
          </tfoot>
        </table>

        <script>
          window.onload = function () {
            setTimeout(function () {
              window.print();
            }, 150);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(docHtml);
    printWindow.document.close();
  };

  return (
    <section id="pendapatan-bulanan" className={compact ? "mt-8" : ""}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border-2 border-[#FF7A1A] bg-white px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#D95A00]">
            <StatusDot />
            Laporan pendapatan
          </p>
          <h2 className={`${fraunces.className} mt-2 text-2xl font-extrabold uppercase tracking-tight text-stone-900`}>
            Pendapatan Bulanan
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 shadow-2xs">
            <Calendar size={13} className="text-[#FF7A1A]" />
            <select
              value={String(selectedMonth)}
              onChange={(e) => {
                setIsManualPeriod(true);
                setSelectedMonth(Number(e.target.value));
              }}
              aria-label="Pilih bulan pendapatan"
              className="cursor-pointer bg-transparent font-bold text-stone-800 outline-none"
            >
              {BULAN_PENUH.map((nama, idx) => (
                <option key={nama} value={String(idx)}>
                  {nama}
                </option>
              ))}
            </select>
            <select
              value={String(selectedYear)}
              onChange={(e) => {
                setIsManualPeriod(true);
                setSelectedYear(Number(e.target.value));
              }}
              aria-label="Pilih tahun pendapatan"
              className="cursor-pointer bg-transparent font-bold text-stone-800 outline-none"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="relative inline-flex items-center">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori pendapatan"
              className="cursor-pointer appearance-none rounded-xl border border-stone-300 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-800 shadow-2xs outline-none transition hover:border-[#FF7A1A]"
            >
              <option value="all">Semua Kategori</option>
              <option value="food">Makanan</option>
              <option value="item">Barang</option>
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2.5 text-stone-500"
            />
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-emerald-700"
          >
            <FileSpreadsheet size={14} /> Export Excel
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FF7A1A] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-[#FF6200]"
          >
            <FileDown size={14} /> Export PDF
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-[22px] border border-stone-200 bg-white shadow-[0_12px_30px_rgba(28,25,23,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-100/90 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF7A1A]/15 text-[#D95A00]">
              <Wallet size={16} />
            </span>
            <span className="text-sm font-bold text-stone-900">
              Riwayat Pesanan Selesai — {periodTitle}
            </span>
          </div>
          <span className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-600">
            {filteredRows.length} data tercatat
          </span>
        </div>

        <div className="overflow-x-auto bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-600">
                <th className="px-6 py-3.5">ID Pesanan</th>
                <th className="px-6 py-3.5">Waktu Pesanan Selesai</th>
                <th className="px-6 py-3.5">Nama Pembeli</th>
                <th className="px-6 py-3.5">Nama Produk</th>
                <th className="px-6 py-3.5">Urgensi</th>
                <th className="px-6 py-3.5">Kategori</th>
                <th className="px-6 py-3.5 text-right">Harga</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/70 bg-white">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-xs font-medium text-stone-500">
                    Belum ada pesanan berstatus Selesai pada {periodTitle}.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="transition hover:bg-stone-50">
                    <td className="whitespace-nowrap px-6 py-4 font-mono text-xs font-bold text-stone-800">
                      {row.orderCode}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-xs font-medium text-stone-600">
                      {row.completedTimeLabel}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-xs font-bold text-stone-800">
                      {row.buyerName}
                    </td>
                    <td className="px-6 py-4 font-bold text-stone-900">
                      {row.productName}
                      {row.qty > 1 && (
                        <span className="ml-1.5 text-xs font-semibold text-stone-500">
                          ×{row.qty}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          String(row.urgency).toLowerCase() === "mendesak"
                            ? "bg-red-50 text-red-700"
                            : String(row.urgency).toLowerCase() === "segera"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        <Flame size={11} /> {row.urgency}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold ${
                          row.isFood
                            ? "bg-orange-50 text-[#D95A00]"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {row.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-extrabold text-[#D95A00]">
                      {formatRupiah(row.itemTotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-stone-200 bg-orange-50/70">
                <td
                  colSpan={6}
                  className="px-6 py-4 text-right text-xs font-extrabold uppercase tracking-wider text-stone-700"
                >
                  Total Harga / Pendapatan ({periodTitle})
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-right">
                  <span className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>
                    {formatRupiah(totalIncome)}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}