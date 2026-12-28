import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getChatFor } from "@/lib/chatAccess";
import { DEL } from "@/lib/chatMap";
import { chatLock } from "@/lib/sellerSanction";

const REASONS = [
  "Konten / perilaku tidak pantas",
  "Spam atau penipuan",
  "Pelanggaran aturan transaksi",
  "Lainnya",
];
const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

export async function POST(req, { params }) {
  const user = await getUser();
  if (!user) return bad("Belum masuk.", 401);
  const lock = await chatLock((await params).id);
  if (lock) return Response.json({ error: lock }, { status: 403 });
  const a = await getChatFor((await params).id, user.id);
  if (!a) return bad("Percakapan tidak ditemukan.", 404);

  const body = await req.json().catch(() => null);
  const reason = String(body?.reason || "");
  if (!REASONS.includes(reason)) return bad("Alasan tidak valid.");
  const detail = String(body?.detail || "").trim().slice(0, 500);
  const type = body?.type === "message" ? "message" : "user";
  const reportedId = a.me === "buyer" ? a.chat.seller_id : a.chat.buyer_id;

  let messageId = null;
  let snapshot = null;
  if (type === "message") {
    const [rows] = await db.execute(
      "SELECT * FROM messages WHERE id = ? AND chat_id = ? AND " + DEL[a.me] + " = 0",
      [Number(body?.messageId) || 0, a.chat.id]
    );
    const m = rows[0];
    if (!m) return bad("Pesan tidak ditemukan.");
    if (m.sender === a.me) return bad("Kamu tidak bisa melaporkan pesanmu sendiri.");
    messageId = m.id;
    snapshot = (m.body || (m.image ? "[Gambar]" : m.location ? "[Lokasi]" : "[Produk]")).slice(0, 1000);
  }

  const [dup] = await db.execute(
    "SELECT 1 FROM chat_reports WHERE reporter_id = ? AND chat_id = ? AND type = ? " +
      "AND status <> 'selesai' AND (message_id <=> ?) LIMIT 1",
    [user.id, a.chat.id, type, messageId]
  );
  if (dup[0]) return bad("Laporanmu yang sama masih ditinjau admin.");

  await db.execute(
    "INSERT INTO chat_reports (chat_id, message_id, reporter_id, reported_id, type, reason, detail, message_snapshot) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [a.chat.id, messageId, user.id, reportedId, type, reason, detail || null, snapshot]
  );
  return Response.json({ ok: true }, { status: 201 });
}