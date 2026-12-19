// Aturan kadaluarsa makanan. Semua fungsi murni (tanpa timer): status dihitung
// setiap produk dibaca, jadi tetap benar setelah refresh.

export const URGENCY_MIN_HOURS = 8;
const HOUR = 60 * 60 * 1000;

const toMs = (v) => {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
};

const isFreePrice = (v) => {
  if (v === 0) return true;
  const s = String(v ?? "").trim().toLowerCase();
  return s === "0" || s === "gratis" || s === "rp 0" || s === "rp. 0";
};

export function validateExpiry(form, now = Date.now()) {
  if (form?.category !== "Makanan") return {};
  const errors = {};
  const exp = toMs(form.expiryAt);
  const urg = toMs(form.urgencyAt);

  if (!exp) errors.expiryAt = "Batas kadaluarsa wajib diisi.";
  else if (exp <= now) errors.expiryAt = "Batas kadaluarsa harus di masa depan.";

  if (!urg) errors.urgencyAt = "Batas urgensi wajib diisi.";
  else if (exp && urg > exp - URGENCY_MIN_HOURS * HOUR) {
    errors.urgencyAt = `Batas urgensi minimal ${URGENCY_MIN_HOURS} jam sebelum kadaluarsa.`;
  }
  return errors;
}

export function isExpired(p, now = Date.now()) {
  if (p?.category !== "Makanan") return false;
  const exp = toMs(p.expiryAt);
  return exp !== null && now >= exp;
}

/**
 * Terapkan status otomatis:
 * - sebelum batas urgensi : tidak berubah
 * - setelah batas urgensi : urgency "Mendesak" + harga "Gratis"
 * - setelah kadaluarsa    : expired = true (disembunyikan dari pembeli)
 */
export function applyExpiryRules(p, now = Date.now()) {
  if (!p || p.category !== "Makanan" || !p.expiryAt) return p;
  if (isExpired(p, now)) return { ...p, expired: true };

  const urg = toMs(p.urgencyAt);
  if (urg !== null && now >= urg) {
    // Pastikan originalPrice tidak pernah berisi "Gratis" atau "0"
    const cleanOriginalPrice = !isFreePrice(p.originalPrice)
      ? p.originalPrice
      : !isFreePrice(p.normalPrice)
        ? p.normalPrice
        : !isFreePrice(p.price)
          ? p.price
          : null;

    return {
      ...p,
      urgency: "Mendesak",
      originalPrice: cleanOriginalPrice || undefined,
      price: "Gratis",
    };
  }
  return p;
}