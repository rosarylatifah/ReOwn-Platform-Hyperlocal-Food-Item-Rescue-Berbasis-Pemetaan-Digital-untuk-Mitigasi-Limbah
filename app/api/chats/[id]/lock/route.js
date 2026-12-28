import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { chatLock } from "@/lib/sellerSanction";

export async function GET(_req, { params }) {
  const user = await getUser();
  if (!user) return Response.json({ locked: false }, { status: 401 });
  const { id } = await params;
  const [[c]] = await db.execute(
    "SELECT 1 AS ok FROM chats WHERE id = ? AND (buyer_id = ? OR seller_id = ?)",
    [Number(id), user.id, user.id]);
  if (!c) return Response.json({ locked: false }, { status: 404 });
  return Response.json({ locked: Boolean(await chatLock(id)) });
}