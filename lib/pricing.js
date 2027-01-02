// Harga satuan yang berlaku sekarang. Aturannya sama dengan yang tampil di etalase.
export function unitPrice(p, now = Date.now()) {
  const normal = Number(p.price) || 0;
  const disc = p.discount_price != null ? Number(p.discount_price) : Math.round(normal * 0.5);
  const t = (v) => (v ? new Date(v).getTime() : null);

  if (p.urgency === "Mendesak") return 0;

  if (p.category === "Makanan" && p.expiry_at) {
    const exp = t(p.expiry_at);
    const urg = p.urgency_at ? t(p.urgency_at) : exp - 8 * 3600 * 1000;
    const seg = p.segera_at ? t(p.segera_at) : urg - 12 * 3600 * 1000;
    if (now >= urg) return 0;
    if (now >= seg) return disc;
    return normal;
  }

  if (p.category === "Barang" && p.auto_schedule) {
    const m = t(p.mendesak_at);
    const s = t(p.segera_at);
    if (m && now >= m) return 0;
    if (s && now >= s) return disc;
  }
  return normal;
}