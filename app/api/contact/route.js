import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { SELECT, toMessage } from "@/lib/contactDb";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function GET() {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const [rows] = await db.execute(`${SELECT} WHERE m.user_id = ? ORDER BY m.id DESC`, [user.id]);
  return Response.json({ messages: rows.map(toMessage) });
}

export async function POST(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const subject = String(b?.subject || "").trim();
  const body = String(b?.body || "").trim();
  if (!["pertanyaan", "saran", "kendala"].includes(b?.kind) ||
      subject.length < 3 || subject.length > 80 || body.length < 10 || body.length > 2000)
    return fail("Isian pesan tidak valid.");
  const [res] = await db.execute(
    "INSERT INTO contact_messages (user_id, kind, subject, body) VALUES (?, ?, ?, ?)",
    [user.id, b.kind, subject, body]);
  return Response.json({ id: res.insertId });
}