import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

// Aturan tetap, bukan dari input pengguna
const RULES = {
  terima: { who: "seller", from: "Menunggu Konfirmasi", to: "Dalam Proses", set: "confirmed_at = NOW()" },
  tolak: {
    who: "seller", from: "Menunggu Konfirmasi", to: "Dibatalkan", restock: true,
    set: "cancelled_at = NOW(), cancelled_by = 'penjual', cancel_reason = 'Ditolak oleh penjual'",
  },
  batal: {
    who: "buyer", from: "Menunggu Konfirmasi", to: "Dibatalkan", restock: true,
    set: "cancelled_at = NOW(), cancelled_by = 'pembeli', cancel_reason = 'Dibatalkan oleh pembeli'",
  },
  serahkan: { who: "seller", from: "Dalam Proses", to: "Dalam Proses", once: true, set: "handed_over_at = NOW()" },
  diterima: { who: "buyer", from: "Dalam Proses", to: "Selesai", set: "completed_at = NOW()" },
};

export async function PATCH(req, { params }) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const { code } = await params;
  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (typeof action !== "string" || !Object.hasOwn(RULES, action)) {
    return Response.json({ error: "Aksi tidak valid." }, { status: 400 });
  }
  const rule = RULES[action];

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute("SELECT * FROM orders WHERE code = ? FOR UPDATE", [String(code)]);
    const o = rows[0];
    const owner = rule.who === "seller" ? o?.seller_id : o?.buyer_id;

    if (!o || owner !== user.id) {
      await conn.rollback();
      return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (o.status !== rule.from || (rule.once && o.handed_over_at)) {
      await conn.rollback();
      return Response.json({ error: "Status pesanan sudah berubah. Muat ulang halaman." }, { status: 409 });
    }

    await conn.execute("UPDATE orders SET status = ?, " + rule.set + " WHERE id = ?", [rule.to, o.id]);
    if (rule.restock && o.product_id) {
      await conn.execute("UPDATE products SET stock = stock + ? WHERE id = ?", [o.quantity, o.product_id]);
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