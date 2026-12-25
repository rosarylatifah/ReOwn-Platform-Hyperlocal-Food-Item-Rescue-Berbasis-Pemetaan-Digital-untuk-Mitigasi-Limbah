import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function POST(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const reason = String(b?.reason || "").trim().slice(0, 100);
  const detail = String(b?.detail || "").trim().slice(0, 500) || null;
  const evidence = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(b?.evidence) ? b.evidence : null;
  if (!reason) return fail("Pilih alasan laporan.");

  let row;
  if (b.orderCode) {
    const [rows] = await db.execute(
      "SELECT id AS orderId, product_id AS productId, seller_id AS sellerId FROM orders WHERE code = ? AND buyer_id = ?",
      [String(b.orderCode), user.id]
    );
    row = rows[0];
  } else {
    // nama ikut dicek supaya produk contoh (dummy) tidak mengenai produk asli ber-id sama
    const [rows] = await db.execute(
      "SELECT NULL AS orderId, id AS productId, seller_id AS sellerId FROM products WHERE id = ? AND name = ?",
      [Number(b.productId) || 0, String(b.productName || "")]
    );
    row = rows[0];
  }
  if (!row || !row.sellerId) return fail("Produk atau pesanan ini tidak bisa dilaporkan.", 404);
  if (row.sellerId === user.id) return fail("Kamu tidak bisa melaporkan tokomu sendiri.");

  const [dup] = await db.execute(
    "SELECT id FROM reports WHERE reporter_id = ? AND product_id <=> ? AND order_id <=> ? AND status <> 'selesai'",
    [user.id, row.productId, row.orderId]
  );
  if (dup[0]) return fail("Laporanmu sebelumnya masih diproses.", 409);

  await db.execute(
    "INSERT INTO reports (reporter_id, reported_id, product_id, order_id, reason, detail, evidence) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [user.id, row.sellerId, row.productId, row.orderId, reason, detail, evidence]
  );
  return Response.json({ ok: true }, { status: 201 });
}