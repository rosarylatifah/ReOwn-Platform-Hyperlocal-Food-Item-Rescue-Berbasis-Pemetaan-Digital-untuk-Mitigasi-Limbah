import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const coord = (v, limit) => (typeof v === "number" && Math.abs(v) <= limit ? v : null);

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const [rows] = await db.execute("SELECT * FROM user_profiles WHERE user_id = ?", [user.id]);
  return Response.json({
    pembeli: rows.find((r) => r.role === "pembeli") || null,
    penjual: rows.find((r) => r.role === "penjual") || null,
  });
}

export async function PUT(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const b = await req.json().catch(() => null);
  if (b?.role !== "pembeli" && b?.role !== "penjual") {
    return Response.json({ error: "Data tidak valid." }, { status: 400 });
  }
  const nama = text(b.nama, 120);
  if (!nama) return Response.json({ error: "Nama wajib diisi." }, { status: 400 });

  // hanya terima foto hasil /api/upload
  const upload = (v) => (/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(v) ? v : null);
  const avatar = upload(b.avatar);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      "INSERT INTO user_profiles (user_id, role, nama, telepon, alamat, bio, avatar, lat, lng, anchor_lat, anchor_lng, banner, show_phone, show_address) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
        "ON DUPLICATE KEY UPDATE nama = VALUES(nama), telepon = VALUES(telepon), alamat = VALUES(alamat), bio = VALUES(bio), " +
        "avatar = VALUES(avatar), lat = VALUES(lat), lng = VALUES(lng), anchor_lat = VALUES(anchor_lat), anchor_lng = VALUES(anchor_lng), " +
        "banner = VALUES(banner), show_phone = VALUES(show_phone), show_address = VALUES(show_address)",
      [user.id, b.role, nama, text(b.telepon, 20), text(b.alamat, 255), text(b.bio, 220), avatar,
       coord(b.lat, 90), coord(b.lng, 180), coord(b.anchorLat, 90), coord(b.anchorLng, 180),
       upload(b.banner), b.showPhone === true ? 1 : 0, b.showAddress === true ? 1 : 0]
    );
    if (b.role === "penjual") {
      await conn.execute("UPDATE users SET store_name = ? WHERE id = ?", [nama, user.id]);
      await conn.execute("UPDATE products SET store_name = ? WHERE seller_id = ?", [nama, user.id]);
    }
    await conn.commit();
    return Response.json({ ok: true });
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return Response.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  } finally {
    conn.release();
  }
}