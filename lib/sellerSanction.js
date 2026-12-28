import { db } from "@/lib/db";

export async function sellerBlock(userId) {
  const [[r]] = await db.execute(
    "SELECT seller_reason FROM users WHERE id = ? AND (seller_status = 'banned' OR (seller_status = 'suspend' AND seller_until > NOW()))",
    [userId]);
    return r ? "Akun penjualmu sedang dibatasi." : null;
}

export async function chatLock(chatId) {
  const [[c]] = await db.execute(
    "SELECT 1 AS ok FROM chats c JOIN users b ON b.id = c.buyer_id JOIN users s ON s.id = c.seller_id " +
      "WHERE c.id = ? AND (s.seller_status = 'banned' OR (s.seller_status = 'suspend' AND s.seller_until > NOW()) " +
      "OR b.status = 'banned' OR (b.status = 'suspend' AND b.sanction_until > NOW()) " +
      "OR s.status = 'banned' OR (s.status = 'suspend' AND s.sanction_until > NOW()))",
    [Number(chatId)]);
  return c ? "Percakapan ini dikunci admin." : null;
}
