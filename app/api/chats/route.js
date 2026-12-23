import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { DEL, UNREAD, previewOf } from "@/lib/chatMap";

export async function GET(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const role = new URL(req.url).searchParams.get("role") === "seller" ? "seller" : "buyer";
  const myCol = role === "seller" ? "seller_id" : "buyer_id";

  const [chats] = await db.execute(
    "SELECT c.id, c.buyer_id, c.seller_id, c.created_at, c." + UNREAD[role] + " AS unread, " +
      "b.nama AS buyer_name, s.nama AS seller_name, s.store_name AS store_name, " +
      "(SELECT MAX(m.id) FROM messages m WHERE m.chat_id = c.id AND m." + DEL[role] + " = 0) AS last_id, " +
      "EXISTS(SELECT 1 FROM chat_blocks k WHERE k.chat_id = c.id AND k.blocker_id = ?) AS blocked_by_me, " +
      "EXISTS(SELECT 1 FROM chat_blocks k WHERE k.chat_id = c.id AND k.blocker_id <> ?) AS blocked_by_other " +
      "FROM chats c JOIN users b ON b.id = c.buyer_id JOIN users s ON s.id = c.seller_id " +
      "WHERE c." + myCol + " = ?",
    [user.id, user.id, user.id]
  );

  const ids = chats.map((c) => c.last_id).filter(Boolean);
  const last = new Map();
  if (ids.length) {
    const [ms] = await db.execute(
      "SELECT * FROM messages WHERE id IN (" + ids.map(() => "?").join(",") + ")",
      ids
    );
    ms.forEach((m) => last.set(m.id, m));
  }

  const list = chats.map((c) => {
    const m = last.get(c.last_id);
    return {
      id: c.id,
      buyerId: c.buyer_id,
      sellerId: c.seller_id,
      storeName: c.store_name || c.seller_name,
      buyerName: c.buyer_name,
      unread: Number(c.unread) || 0,
      lastMessage: previewOf(m),
      lastSender: m ? m.sender : null,
      lastAt: m ? m.created_at : c.created_at,
      blockedByMe: !!c.blocked_by_me,
      blockedByOther: !!c.blocked_by_other,
    };
  });
  list.sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
  return Response.json({ chats: list });
}

export async function POST(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const sellerId = Number(body?.sellerId);
  const buyerId = Number(body?.buyerId);

  let b;
  let s;
  if (Number.isInteger(sellerId) && sellerId > 0) {
    b = user.id;
    s = sellerId;
  } else if (Number.isInteger(buyerId) && buyerId > 0) {
    b = buyerId;
    s = user.id;
  } else {
    return Response.json({ error: "Pengguna ini belum bisa dihubungi lewat chat." }, { status: 400 });
  }
  if (b === s) return Response.json({ error: "Tidak bisa chat dengan diri sendiri." }, { status: 400 });

  const [ex] = await db.execute("SELECT id FROM chats WHERE buyer_id = ? AND seller_id = ?", [b, s]);
  if (ex[0]) return Response.json({ ok: true, id: ex[0].id });

  // Pembeli hanya bisa menghubungi toko yang punya produk. Penjual hanya pembeli yang pernah memesan.
  const [allowed] =
    b === user.id
      ? await db.execute("SELECT 1 FROM products WHERE seller_id = ? LIMIT 1", [s])
      : await db.execute("SELECT 1 FROM orders WHERE seller_id = ? AND buyer_id = ? LIMIT 1", [s, b]);
  if (!allowed[0]) return Response.json({ error: "Percakapan ini belum bisa dibuka." }, { status: 403 });

  const [other] = await db.execute("SELECT id FROM users WHERE id = ? AND status <> 'banned'", [b === user.id ? s : b]);
  if (!other[0]) return Response.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });

  await db.execute("INSERT IGNORE INTO chats (buyer_id, seller_id) VALUES (?, ?)", [b, s]);
  const [row] = await db.execute("SELECT id FROM chats WHERE buyer_id = ? AND seller_id = ?", [b, s]);
  return Response.json({ ok: true, id: row[0].id }, { status: 201 });
}