"use client";

import React from "react";
import { Navigation } from "lucide-react";

const num = (v) => parseInt(String(v ?? "").replace(/[^0-9]/g, ""), 10);
const isFree = (v) => {
  if (v === 0) return true;
  const s = String(v ?? "").trim().toLowerCase();
  return s === "0" || s === "gratis" || s === "free" || s === "rp 0" || s === "rp. 0";
};

const URGENCY = {
  Mendesak: { bg: "#FEE2E2", fg: "#B91C1C" },
  Mendadak: { bg: "#FEE2E2", fg: "#B91C1C" },
  Segera: { bg: "#FEF3C7", fg: "#B45309" },
  Normal: { bg: "#DCFCE7", fg: "#15803D" },
};

const pill = (bg, fg) => ({
  display: "inline-flex",
  alignItems: "center",
  padding: "3px 10px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 700,
  background: bg,
  color: fg,
});

export function ProductBadges({ product }) {
  const rawUrgency = String(product?.urgency || "Normal").trim();
  const normalized = rawUrgency.toLowerCase() === "mendadak" ? "Mendesak" : rawUrgency;
  const u = URGENCY[normalized] || URGENCY.Normal;

  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {product?.category && <span style={pill("#F3F4F6", "#374151")}>{product.category}</span>}
      <span style={pill(u.bg, u.fg)}>{normalized}</span>
    </div>
  );
}

export function PriceBlock({ product }) {
  const isMendesak = /^(mendesak|mendadak)$/i.test(String(product?.urgency || "").trim());
  const free = isMendesak || isFree(product?.price);
  const displayPrice = free ? "Gratis" : product?.price;

  const now = free ? 0 : num(product?.price);
  const normal = num(product?.normalPrice);
  const showSave = !free && normal > 0 && now < normal;
  const pct = showSave ? Math.round((1 - now / normal) * 100) : 0;

  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
      <span style={{ fontSize: 18, fontWeight: "bold", color: "#D95A36", fontFamily: "Fraunces, serif" }}>
        {displayPrice}
      </span>
      {showSave && (
        <>
          <span style={{ fontSize: 12, color: "#9CA3AF", textDecoration: "line-through" }}>{product.normalPrice}</span>
          <span style={pill("#DCFCE7", "#15803D")}>Hemat {pct}%</span>
        </>
      )}
    </div>
  );
}

function Row({ Icon, label, children, warn }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
      <Icon size={15} color={warn ? "#DC2626" : "#D95A36"} style={{ marginTop: 2, flexShrink: 0 }} />
      <div style={{ lineHeight: 1.35 }}>
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", color: "#9CA3AF" }}>{label}</div>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: warn ? "#DC2626" : "#1A1A1A" }}>{children}</div>
      </div>
    </div>
  );
}

export function ProductFacts({ product }) {
  const distance =
    product?.distance ||
    (product?.distanceKm ? `${Number(product.distanceKm).toFixed(1)} km` : null);

  if (!distance) return null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "12px 14px",
        borderRadius: 14,
        background: "#FAFAFA",
        border: "1px solid #EEE",
      }}
    >
      <Row Icon={Navigation} label="Jarak dari lokasimu">
        sekitar {distance}
      </Row>
    </div>
  );
}

export function UrgencyBadge({ urgency }) {
  const raw = String(urgency || "").trim();
  const normalized = raw.toLowerCase() === "mendadak" ? "Mendesak" : raw;
  if (normalized !== "Mendesak" && normalized !== "Segera") return null;
  const u = URGENCY[normalized];

  return (
    <span
      className="absolute right-1.5 top-1.5 z-[2] rounded-full px-2 py-0.5 text-[10px] font-bold shadow-md md:right-3 md:top-3 md:px-3 md:py-1 md:text-[11px]"
      style={{ background: u.bg, color: u.fg }}
    >
      {normalized}
    </span>
  );
}