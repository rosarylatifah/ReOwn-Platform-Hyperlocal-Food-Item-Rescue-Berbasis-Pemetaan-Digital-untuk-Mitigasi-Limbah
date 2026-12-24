import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
  const [rows] = await db.execute(
    "SELECT id, device AS deviceName, UNIX_TIMESTAMP(created_at) * 1000 AS loginAt FROM user_sessions " +
      "WHERE user_id = ? AND last_seen > NOW() - INTERVAL 2 HOUR ORDER BY created_at DESC",
    [user.id]
  );
  return Response.json({
    sessions: rows.map((s) => ({ ...s, loginAt: Number(s.loginAt), current: s.id === user.sid })),
  });
}

export async function DELETE(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id") || "";
  await db.execute("DELETE FROM user_sessions WHERE id = ? AND user_id = ?", [id, user.id]);
  return Response.json({ ok: true });
}