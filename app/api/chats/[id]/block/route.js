import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getChatFor } from "@/lib/chatAccess";

export async function POST(req, { params }) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
  const a = await getChatFor((await params).id, user.id);
  if (!a) return Response.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (body?.block === true) {
    await db.execute("INSERT IGNORE INTO chat_blocks (chat_id, blocker_id) VALUES (?, ?)", [a.chat.id, user.id]);
  } else {
    await db.execute("DELETE FROM chat_blocks WHERE chat_id = ? AND blocker_id = ?", [a.chat.id, user.id]);
  }
  return Response.json({ ok: true });
}