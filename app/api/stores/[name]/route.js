import { db } from "@/lib/db";

// Profil toko publik: nomor HP dan alamat hanya dikirim kalau penjual mengizinkan
export async function GET(req, { params }) {
  const { name } = await params;
  let store = name;
  try { store = decodeURIComponent(name); } catch {}

  const [rows] = await db.execute(
    "SELECT u.id, COALESCE(u.store_name, CONCAT(u.nama, '''s Store')) AS name, p.bio, p.avatar, p.banner, " +
      "IF(p.show_phone, p.telepon, NULL) AS phone, IF(p.show_address, p.alamat, NULL) AS address, " +
      "IF(p.show_location, p.lat, NULL) AS lat, IF(p.show_location, p.lng, NULL) AS lng " +
      "FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id AND p.role = 'penjual' " +
      "WHERE (u.store_name = ? OR (u.store_name IS NULL AND CONCAT(u.nama, '''s Store') = ?)) " +
      "AND u.status <> 'banned' AND (u.status <> 'suspend' OR u.sanction_until <= NOW()) LIMIT 1",
    [store, store]
  );
  if (!rows[0]) return Response.json({ error: "Toko tidak ditemukan." }, { status: 404 });
  return Response.json({ store: rows[0] });
}