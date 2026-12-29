import { db } from "@/lib/db";
import { getAdmin } from "@/lib/adminSession";
import { notify } from "@/lib/notify";

const fail = (error, status = 400) => Response.json({ error }, { status });
const ALLOWED = ["aktif", "peringatan", "suspend", "banned"];
const LABELS = {
  aktif: "Akun dipulihkan",
  peringatan: "Peringatan",
  suspend: "Suspend",
  banned: "Blokir permanen",
};

export async function PATCH(req) {
  if (!(await getAdmin())) return fail("Belum masuk.", 401);

  const b = await req.json().catch(() => null);
  const id = Number(b?.id);
  const status = String(b?.status || "").trim().toLowerCase();
  const reason = String(b?.reason || "").trim().slice(0, 255) || "Tindakan admin";
  const days = Math.max(0, Math.floor(Number(b?.days) || 0));

  if (!Number.isInteger(id) || id <= 0 || !ALLOWED.includes(status)) {
    return fail("Permintaan tidak valid.");
  }

  const c = await db.getConnection();
  try {
    await c.beginTransaction();

    const [[target]] = await c.execute(
      "SELECT id, role, status FROM users WHERE id = ? FOR UPDATE",
      [id]
    );
    if (!target || target.role === "admin") {
      await c.rollback();
      return fail("Pengguna tidak ditemukan.", 404);
    }

    if (status === "aktif") {
      await c.execute(
        "UPDATE users SET status = 'aktif', sanction_reason = NULL, sanction_until = NULL WHERE id = ?",
        [id]
      );
      await c.execute(
        "UPDATE products SET status = 'Aktif', takedown_source = NULL, takedown_reason = NULL, takedown_at = NULL " +
          "WHERE status = 'Takedown' AND seller_id = ? AND takedown_source IN ('akun','ban')",
        [id]
      );
      await notify(c, {
        userId: id,
        role: "semua",
        title: "Akunmu dipulihkan",
        message: "Admin sudah memulihkan akunmu. Kamu bisa beraktivitas kembali.",
        type: "success",
      });
    } else if (status === "peringatan") {
      await c.execute(
        "UPDATE users SET warnings = warnings + 1, sanction_reason = ?, " +
          "status = IF(status IN ('suspend','banned'), status, 'peringatan') WHERE id = ?",
        [reason, id]
      );
      await notify(c, {
        userId: id,
        role: "semua",
        title: "Ada peringatan pada akunmu",
        message: `Alasan: ${reason}.`,
        type: "warning",
      });
    } else {
      // suspend atau banned
      const isBan = status === "banned";
      if (!isBan && days > 0) {
        await c.execute(
          "UPDATE users SET status = 'suspend', sanction_reason = ?, sanction_until = DATE_ADD(NOW(), INTERVAL ? DAY) WHERE id = ?",
          [reason, days, id]
        );
      } else {
        await c.execute(
          "UPDATE users SET status = ?, sanction_reason = ?, sanction_until = NULL WHERE id = ?",
          [status, reason, id]
        );
      }

      // Turunkan produk aktif milik penjual yang disuspend/diban
      await c.execute(
        "UPDATE products SET status = 'Takedown', takedown_source = ?, takedown_reason = ?, takedown_at = NOW() " +
          "WHERE seller_id = ? AND status = 'Aktif'",
        [isBan ? "ban" : "akun", isBan ? "Akun diban" : "Akun disuspend", id]
      );

      // Langsung tendang semua sesi aktif user tersebut
      await c.execute("DELETE FROM user_sessions WHERE user_id = ?", [id]);

      const lama = !isBan ? (days > 0 ? ` selama ${days} hari` : " tanpa batas waktu") : "";
      await notify(c, {
        userId: id,
        role: "semua",
        title: "Ada tindakan pada akunmu",
        message: `Tindakan: ${LABELS[status]}${lama}. Alasan: ${reason}.`,
        type: "warning",
      });
    }

    await c.commit();
    return Response.json({ ok: true });
  } catch (e) {
    await c.rollback();
    console.error(e);
    return fail("Gagal menyimpan tindakan.", 500);
  } finally {
    c.release();
  }
}