"use client";

import React from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { fraunces } from "@/lib/fonts";
import { useRescueDonut, toIsoDate } from "@/app/penjual/hooks/useRescueDonut";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function DonutChart() {
  const {
    activeCategory,
    setActiveCategory,
    pickedDate,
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
    foodCount,
    itemCount,
    sumAll,
    foodPercentage,
    itemPercentage,
    bulanPenuh,
    hariSingkat,
  } = useRescueDonut();

  const isFoodSelected = activeCategory === "food";

  const data = {
    labels: ["Makanan Terselamatkan", "Barang Terselamatkan"],
    datasets: [
      {
        data: [
          sumAll > 0 ? foodCount || 0.0001 : 0.0001,
          sumAll > 0 ? itemCount || 0.0001 : 0.0001,
        ],
        backgroundColor: ["#FF5A36", "#00C46A"],
        borderColor: [
          isFoodSelected ? "#FFD5CA" : "#FFFFFF",
          !isFoodSelected ? "#C6F6DF" : "#FFFFFF",
        ],
        borderWidth: [isFoodSelected ? 5 : 2.5, !isFoodSelected ? 5 : 2.5],
        offset: [isFoodSelected ? 10 : 0, !isFoodSelected ? 10 : 0],
        hoverOffset: 12,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        position: "average",
        xAlign: "center",
        yAlign: "top",
        caretPadding: 26,
        backgroundColor: "#1C1917",
        titleColor: "#FFFFFF",
        bodyColor: "#F5F5F4",
        padding: 10,
        cornerRadius: 10,
        callbacks: {
          label: (ctx) => {
            const idx = ctx.dataIndex;
            const val = idx === 0 ? foodCount : itemCount;
            const pct = idx === 0 ? foodPercentage : itemPercentage;
            const unit = idx === 0 ? "porsi" : "item";
            return ` ${ctx.label}: ${val} ${unit} (${pct}%)`;
          },
        },
      },
    },
    cutout: "74%",
    onClick: (_event, elements) => {
      if (elements && elements.length > 0) {
        setActiveCategory(elements[0].index === 0 ? "food" : "item");
      }
    },
  };

  const accentHex = isFoodSelected ? "#FF5A36" : "#00C46A";

  return (
    <div className="flex h-full flex-col justify-between rounded-[22px] bg-white p-6 shadow-[0_12px_30px_rgba(120,70,30,0.08)] ring-1 ring-stone-100">
      <div>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className={`${fraunces.className} text-lg font-extrabold uppercase tracking-tight text-stone-900`}>
              Rasio Penyelamatan
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Akumulasi otomatis real-time dari pesanan Selesai.
            </p>
          </div>

          <div ref={pickerWrapRef} className="relative flex items-center">
            <div className="inline-flex items-center overflow-hidden rounded-xl border border-stone-300 bg-white shadow-2xs">
              <button
                type="button"
                onClick={openCalendarPopup}
                className="flex cursor-pointer items-center px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
              >
                <span>{infoPeriode}</span>
              </button>

              <button
                type="button"
                onClick={openCalendarPopup}
                aria-label="Buka kalender"
                title="Buka kalender"
                className="flex cursor-pointer items-center justify-center border-l border-stone-300 bg-stone-100 px-2.5 py-1.5 text-stone-700 transition hover:bg-orange-50 hover:text-[#FF5A36]"
              >
                <Calendar size={14} />
              </button>
            </div>

            {calendarOpen && (
              <div
                role="dialog"
                aria-label="Kalender tanggal"
                className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-3 shadow-xl"
              >
                <div className="mb-2.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Bulan sebelumnya"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-stone-600 hover:bg-stone-100"
                  >
                    <ChevronLeft size={15} />
                  </button>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={String(viewMonth)}
                      onChange={(e) => setViewMonth(Number(e.target.value))}
                      aria-label="Bulan di kalender"
                      className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-bold text-stone-800 focus:border-[#FF5A36] focus:outline-none"
                    >
                      {bulanPenuh.map((nama, idx) => (
                        <option key={nama} value={String(idx)}>
                          {nama}
                        </option>
                      ))}
                    </select>

                    <select
                      value={String(viewYear)}
                      onChange={(e) => setViewYear(Number(e.target.value))}
                      aria-label="Tahun di kalender"
                      className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-bold text-stone-800 focus:border-[#FF5A36] focus:outline-none"
                    >
                      {yearOptions.map((yr) => (
                        <option key={yr} value={String(yr)}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Bulan berikutnya"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-stone-600 hover:bg-stone-100"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>

                <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold text-stone-700">
                  {hariSingkat.map((h) => (
                    <div key={h} className="py-1">
                      {h}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
                  {calendarCells.map((cell, idx) => {
                    const cellIso = toIsoDate(cell.dateObj);
                    const isSelected = pickedDate === cellIso;
                    const isToday = todayIso === cellIso;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectDay(cell.dateObj)}
                        className={`h-7 w-full rounded-lg text-xs transition ${
                          isSelected
                            ? "bg-[#FF5A36] font-bold text-white shadow-2xs"
                            : isToday
                              ? "bg-[#FFE9E2] font-bold text-[#FF5A36]"
                              : cell.inMonth
                                ? "font-medium text-stone-800 hover:bg-stone-100"
                                : "text-stone-300 hover:bg-stone-50"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory("food")}
            className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold transition-all ${
              isFoodSelected
                ? "bg-[#FFE9E2] text-[#FF5A36] ring-2 ring-[#FFD5CA]"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            Makanan
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory("item")}
            className={`cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold transition-all ${
              !isFoodSelected
                ? "bg-[#E3FAEF] text-[#00A859] ring-2 ring-[#C6F6DF]"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            Barang
          </button>
        </div>
      </div>

      <div className="relative my-3 flex h-[210px] w-full items-center justify-center">
        <div className="pointer-events-none relative z-10 flex flex-col items-center justify-center rounded-2xl bg-white/90 px-3 py-1.5 backdrop-blur-[1px]">
          <span
            className="text-3xl font-black transition-all"
            style={{ color: accentHex }}
          >
            {sumAll === 0 ? "0%" : isFoodSelected ? `${foodPercentage}%` : `${itemPercentage}%`}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            {isFoodSelected ? "Porsi Makanan" : "Item Barang"}
          </span>
        </div>

        <div className="absolute inset-0 z-20">
          <Doughnut data={data} options={options} />
        </div>
      </div>

      <div
        className="mt-4 rounded-xl p-3 text-center transition-all"
        style={{
          backgroundColor: isFoodSelected ? "#FFF4F0" : "#EEFCF4",
          border: `1px solid ${isFoodSelected ? "#FFD5CA" : "#C6F6DF"}`,
        }}
      >
        {isFoodSelected ? (
          <p className="text-xs font-medium text-stone-700">
            Total Makanan ({infoPeriode}):{" "}
            <strong className="text-sm font-bold text-[#FF5A36]">{foodCount} Porsi</strong>
          </p>
        ) : (
          <p className="text-xs font-medium text-stone-700">
            Total Barang ({infoPeriode}):{" "}
            <strong className="text-sm font-bold text-[#00C46A]">{itemCount} Item</strong>
          </p>
        )}
      </div>
    </div>
  );
}