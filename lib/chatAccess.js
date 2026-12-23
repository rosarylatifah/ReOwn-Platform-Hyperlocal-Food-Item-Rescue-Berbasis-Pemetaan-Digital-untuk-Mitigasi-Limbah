import { db } from "@/lib/db";

// Hanya dua peserta yang bisa mengakses sebuah percakapan
export async function getChatFor(chatId, userId) {
  const id = Number(chatId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const [rows] = await db.execute(
    "SELECT * FROM chats WHERE id = ? AND (buyer_id = ? OR seller_id = ?)",
    [id, userId, userId]
  );
  const chat = rows[0];
  if (!chat) return null;
  const me = chat.buyer_id === userId ? "buyer" : "seller";
  return { chat, me, other: me === "buyer" ? "seller" : "buyer" };
}