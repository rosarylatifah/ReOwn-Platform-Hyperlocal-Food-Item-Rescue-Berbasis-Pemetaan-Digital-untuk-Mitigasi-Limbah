import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const [rows] = await db.execute(
    "SELECT id, role, title, message, type, link, order_code, unread, created_at " +
      "FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100",
    [user.id]
  );
  return Response.json({
    notifications: rows.map((n) => ({
      id: n.id, role: n.role, title: n.title, message: n.message, type: n.type,
      link: n.link, orderId: n.order_code, unread: !!n.unread, createdAt: n.created_at,
    })),
  });
}

export async function PATCH(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (body?.action === "read") {
    await db.execute("UPDATE notifications SET unread = 0 WHERE id = ? AND user_id = ?", [Number(body.id), user.id]);
    return Response.json({ ok: true });
  }
  if (body?.action === "readAll") {
    if (body.role === "pembeli" || body.role === "penjual") {
      await db.execute(
        "UPDATE notifications SET unread = 0 WHERE user_id = ? AND (role = ? OR role = 'semua')",
        [user.id, body.role]
      );
    } else {
      await db.execute("UPDATE notifications SET unread = 0 WHERE user_id = ?", [user.id]);
    }
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Aksi tidak valid." }, { status: 400 });
}