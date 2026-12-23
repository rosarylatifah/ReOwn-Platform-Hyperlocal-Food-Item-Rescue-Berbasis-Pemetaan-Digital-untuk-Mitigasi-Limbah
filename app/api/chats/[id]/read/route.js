import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getChatFor } from "@/lib/chatAccess";
import { UNREAD } from "@/lib/chatMap";

export async function POST(_req, { params }) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
  const a = await getChatFor((await params).id, user.id);
  if (!a) return Response.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });

  await db.execute("UPDATE chats SET " + UNREAD[a.me] + " = 0 WHERE id = ?", [a.chat.id]);
  return Response.json({ ok: true });
}