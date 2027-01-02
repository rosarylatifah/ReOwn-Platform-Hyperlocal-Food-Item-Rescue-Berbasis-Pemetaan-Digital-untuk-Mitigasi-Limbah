const int = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const dt = (v) => {
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(String(v || ""));
  return m ? m[1] + " " + m[2] + ":00" : null;
};

export function parseProduct(b) {
  if (!b) return { error: "Data tidak valid." };

  const name = String(b.name || "").trim();
  const description = String(b.description || "").trim();
  const location = String(b.location || "").trim();
  const category = b.category;
  const price = int(Number(b.price || 0), 100000000);
  const discount = b.discountPrice ? int(Number(b.discountPrice), 100000000) : null;
  const stock = int(Number(b.stock ?? 1), 100000);
  const urgency = ["Normal", "Segera", "Mendesak"].includes(b.urgency) ? b.urgency : "Normal";
  const status = b.status === "Nonaktif" ? "Nonaktif" : "Aktif";

  if (!name || name.length > 150) return { error: "Nama produk wajib diisi (maks. 150 karakter)." };
  if (description.length > 1000 || location.length > 255) return { error: "Deskripsi atau lokasi terlalu panjang." };
  if (!["Makanan", "Barang"].includes(category)) return { error: "Kategori tidak valid." };
  if (price === null || stock === null || (b.discountPrice && discount === null)) {
    return { error: "Harga atau stok tidak valid." };
  }

  const lat = b.lat == null ? null : Number(b.lat);
  const lng = b.lng == null ? null : Number(b.lng);
  if (lat !== null && !(lat >= -90 && lat <= 90)) return { error: "Koordinat tidak valid." };
  if (lng !== null && !(lng >= -180 && lng <= 180)) return { error: "Koordinat tidak valid." };

  const image = b.image || null;
  if (image && !/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(image)) return { error: "Foto tidak valid." };

  let expiry = null, urg = null, segera = null, mendesak = null;
  if (category === "Makanan") {
    expiry = dt(b.expiryAt);
    urg = dt(b.urgencyAt);
    segera = dt(b.segeraAt);
    if (!expiry || !urg) return { error: "Batas kadaluarsa dan urgensi wajib diisi." };
    if (new Date(urg) > new Date(new Date(expiry).getTime() - 8 * 3600 * 1000)) {
      return { error: "Batas urgensi minimal 8 jam sebelum kadaluarsa." };
    }
    if (segera && new Date(segera) >= new Date(urg)) {
      return { error: "Batas mulai Segera harus sebelum batas masuk Mendesak." };
    }
  } else if (b.autoSchedule) {
    segera = dt(b.segeraAt);
    mendesak = dt(b.mendesakAt);
  }

  return {
    v: {
      name, description, location, category, price, discount, stock, urgency, status,
      image, lat, lng, expiry, urg, auto: b.autoSchedule ? 1 : 0, segera, mendesak,
    },
  };
}