export const DEL = { buyer: "deleted_buyer", seller: "deleted_seller" };
export const UNREAD = { buyer: "buyer_unread", seller: "seller_unread" };

export const rupiah = (n) => (Number(n) > 0 ? "Rp. " + Number(n).toLocaleString("id-ID") : "Gratis");

export function parseJson(v) {
  if (v == null) return null;
  if (typeof v === "string") {
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  }
  return v;
}

export function cleanLocation(l) {
  if (!l || typeof l !== "object") return null;
  if (typeof l.lat !== "number" || typeof l.lng !== "number") return null;
  if (!(l.lat >= -90 && l.lat <= 90) || !(l.lng >= -180 && l.lng <= 180)) return null;
  const out = { lat: l.lat, lng: l.lng, isInstant: !!l.isInstant, isSharing: !!l.isSharing };
  if (l.durationMinutes != null) out.durationMinutes = Math.min(Math.max(Number(l.durationMinutes) || 0, 0), 1440);
  if (l.expiresAt != null) out.expiresAt = Math.min(Number(l.expiresAt) || 0, Date.now() + 24 * 3600 * 1000);
  if (l.updatedAt != null) out.updatedAt = Number(l.updatedAt) || 0;
  return out;
}

// Ubah baris database ke bentuk yang dipakai tampilan
export function toMessage(m, me) {
  const other = me === "buyer" ? "seller" : "buyer";
  const mine = m.sender === me;
  const opened = m.opened_at != null;
  const url = m.image ? "/api/chat-files/" + m.image : null;
  // Foto sekali lihat: pengirim tidak pernah dapat alamatnya, penerima hanya sebelum dibuka
  const image = !url ? null : !m.view_once ? url : !mine && !opened ? url : null;

  const location = parseJson(m.location);
  if (location && location.isSharing && location.expiresAt && Date.now() > location.expiresAt) {
    location.isSharing = false;
  }
  return {
    id: m.id,
    sender: m.sender,
    text: m.body || "",
    image,
    imageName: m.image_name || null,
    viewOnce: !!m.view_once,
    openedBy: opened ? [mine ? other : me] : [],
    location,
    product: parseJson(m.product),
    edited: !!m.edited,
    createdAt: m.created_at,
  };
}

export function previewOf(m) {
  if (!m) return "";
  const product = parseJson(m.product);
  let t = "";
  if (product && !m.body) t = "Membagikan produk: " + product.name;
  else if (m.body) t = m.edited ? m.body + " (diedit)" : m.body;
  else if (m.view_once) t = m.opened_at ? "Foto sekali lihat • Dibuka" : "Foto sekali lihat";
  else if (m.image) t = "Mengirim gambar";
  else if (m.location) t = "Berbagi lokasi";
  return t.slice(0, 120);
}