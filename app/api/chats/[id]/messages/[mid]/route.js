import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getChatFor } from "@/lib/chatAccess";
import { cleanLocation } from "@/lib/chatMap";
import { chatLock } from "@/lib/sellerSanction";

const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

export async function PATCH(req, { params }) {
  const user = await getUser();
  if (!user) return bad("Belum masuk.", 401);

  const { id, mid } = await params;
  const a = await getChatFor(id, user.id);
  if (!a) return bad("Percakapan tidak ditemukan.", 404);

  const [rows] = await db.execute("SELECT * FROM messages WHERE id = ? AND chat_id = ?", [Number(mid) || 0, a.chat.id]);
  const m = rows[0];
  if (!m || m.sender !== a.me) return bad("Pesan tidak ditemukan.", 404);

  const [blk] = await db.execute("SELECT 1 FROM chat_blocks WHERE chat_id = ? LIMIT 1", [a.chat.id]);
  if (blk[0]) return bad("Percakapan sedang diblokir.", 403);

  const body = await req.json().catch(() => null);
  const lock = await chatLock(a.chat.id);
  if (lock && (body?.action !== "location" || body.location?.isSharing)) return bad(lock, 403);

  if (body?.action === "edit") {
    const text = String(body.text || "").trim();
    if (!text || text.length > 2000) return bad("Pesan tidak valid.");
    if (m.image || m.location || m.product || m.view_once || !m.body) return bad("Pesan ini tidak bisa diedit.");
    await db.execute("UPDATE messages SET body = ?, edited = 1 WHERE id = ?", [text, m.id]);
    return Response.json({ ok: true });
  }

  if (body?.action === "location") {
    if (!m.location) return bad("Bukan pesan lokasi.");
    const loc = cleanLocation(body.location);
    if (!loc) return bad("Lokasi tidak valid.");
    await db.execute("UPDATE messages SET body = ?, location = ? WHERE id = ?", [
      String(body.text || "").slice(0, 300),
      JSON.stringify(loc),
      m.id,
    ]);
    return Response.json({ ok: true });
  }

  return bad("Aksi tidak valid.");
}