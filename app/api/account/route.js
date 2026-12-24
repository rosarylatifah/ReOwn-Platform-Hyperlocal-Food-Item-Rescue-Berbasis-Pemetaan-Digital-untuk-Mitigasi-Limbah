import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const fail = (error, status = 400) => Response.json({ error }, { status });

async function passwordOk(userId, password) {
  const [rows] = await db.execute("SELECT password_hash FROM users WHERE id = ?", [userId]);
  return !!rows[0] && bcrypt.compare(String(password || ""), rows[0].password_hash);
}

export async function PATCH(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);

  const b = await req.json().catch(() => null);
  const next = String(b?.newPassword || "");
  if (next.length < 8 || Buffer.byteLength(next) > 72) return fail("Kata sandi baru minimal 8 karakter.");
  if (!(await passwordOk(user.id, b?.currentPassword))) return fail("Kata sandi lama tidak sesuai.");
  if (next === b.currentPassword) return fail("Kata sandi baru tidak boleh sama dengan yang lama.");

  await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(next, 12), user.id]);
  await db.execute("DELETE FROM password_resets WHERE user_id = ?", [user.id]);
  // keluarkan perangkat lain
  await db.execute("DELETE FROM user_sessions WHERE user_id = ? AND id <> ?", [user.id, user.sid]);
  return Response.json({ ok: true });
}

export async function DELETE(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  if (user.role === "admin") return fail("Akun admin tidak bisa dihapus.", 403);

  const b = await req.json().catch(() => null);
  if (!(await passwordOk(user.id, b?.password))) return fail("Kata sandi salah.");

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [active] = await conn.execute(
      "SELECT id FROM orders WHERE (buyer_id = ? OR seller_id = ?) " +
        "AND status IN ('Menunggu Konfirmasi','Dalam Proses') FOR UPDATE",
      [user.id, user.id]
    );
    if (active.length) {
      await conn.rollback();
      return fail(`Masih ada ${active.length} pesanan aktif. Selesaikan atau batalkan dulu.`, 409);
    }
    // produk dihapus manual, kalau tidak akan tertinggal tanpa pemilik
    await conn.execute("DELETE FROM products WHERE seller_id = ?", [user.id]);
    await conn.execute("DELETE FROM password_resets WHERE user_id = ?", [user.id]);
    // chat, notifikasi, dan profil ikut terhapus lewat ON DELETE CASCADE
    await conn.execute("DELETE FROM users WHERE id = ?", [user.id]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    console.error(e);
    return fail("Terjadi kesalahan server.", 500);
  } finally {
    conn.release();
  }

  (await cookies()).delete("session");
  return Response.json({ ok: true });
}