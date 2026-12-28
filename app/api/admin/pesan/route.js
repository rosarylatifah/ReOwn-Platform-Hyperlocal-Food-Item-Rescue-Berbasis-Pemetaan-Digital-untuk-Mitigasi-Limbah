import { db } from "@/lib/db";
import { getAdmin } from "@/lib/adminSession";
import { SELECT, toMessage } from "@/lib/contactDb";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function GET() {
  if (!(await getAdmin())) return fail("Belum masuk.", 401);
  const [rows] = await db.query(`${SELECT} ORDER BY m.id DESC`);
  return Response.json({ messages: rows.map(toMessage) });
}

export async function PATCH(req) {
  const admin = await getAdmin();
  if (!admin) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const id = Number(b?.id);
  if (!Number.isInteger(id)) return fail("Permintaan tidak valid.");

  if (b.action === "read") {
    await db.execute("UPDATE contact_messages SET status = 'dibaca' WHERE id = ? AND status = 'baru'", [id]);
  } else if (b.action === "reply") {
    const text = String(b.text || "").trim();
    if (text.length < 3 || text.length > 2000) return fail("Balasan harus 3-2000 karakter.");
    await db.execute(
      "UPDATE contact_messages SET reply = ?, replied_by = ?, replied_at = NOW(), status = 'dibalas' WHERE id = ?",
      [text, admin.nama, id]);
  } else if (b.action === "status" && ["dibaca", "dibalas", "selesai"].includes(b.status)) {
    await db.execute("UPDATE contact_messages SET status = ? WHERE id = ?", [b.status, id]);
  } else return fail("Permintaan tidak valid.");

  return Response.json({ ok: true });
}