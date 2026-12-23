import { readFile, unlink } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getChatFor } from "@/lib/chatAccess";
import { CHAT_DIR, MIME } from "@/lib/chatFiles";
import { DEL } from "@/lib/chatMap";

const gone = (status) => new Response(null, { status });

export async function GET(_req, { params }) {
  const user = await getUser();
  if (!user) return gone(401);

  const { name } = await params;
  const m = /^(\d+)-[a-f0-9]{32}\.(jpg|png|webp)$/.exec(String(name));
  if (!m) return gone(404);

  const a = await getChatFor(m[1], user.id);
  if (!a) return gone(404);

  const [rows] = await db.execute("SELECT * FROM messages WHERE chat_id = ? AND image = ?", [a.chat.id, name]);
  const msg = rows[0];
  if (!msg || msg[DEL[a.me]]) return gone(404);

  if (msg.view_once) {
    if (msg.sender === a.me) return gone(403);
    if (msg.opened_at) return gone(410);
  }

  const file = path.join(CHAT_DIR, name);
  let buf;
  try {
    buf = await readFile(file);
  } catch {
    return gone(404);
  }

  if (msg.view_once) {
    // Dibuka satu kali: tandai, lalu hapus dari server
    const [upd] = await db.execute("UPDATE messages SET opened_at = NOW() WHERE id = ? AND opened_at IS NULL", [msg.id]);
    if (!upd.affectedRows) return gone(410);
    await unlink(file).catch(() => {});
  }

  return new Response(buf, {
    headers: {
      "Content-Type": MIME[m[2]],
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}