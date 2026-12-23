import { randomInt } from "crypto";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { unitPrice } from "@/lib/pricing";
import { sweepOrders } from "@/lib/orderSweep";
import { notify } from "@/lib/notify";

class Reject extends Error {}

export async function POST(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : [];
  if (!items.length || items.length > 20) {
    return Response.json({ error: "Keranjang kosong atau terlalu banyak." }, { status: 400 });
  }

  const clean = [];
  const seen = new Set();
  for (const it of items) {
    const pid = Number(it?.productId);
    const qty = Number(it?.quantity);
    const delivery = it?.deliveryOption === "Opsi Lainnya" ? "Opsi Lainnya" : "Ambil di Tempat";
    if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty < 1 || qty > 100 || seen.has(pid)) {
      return Response.json({ error: "Data pesanan tidak valid." }, { status: 400 });
    }
    seen.add(pid);
    clean.push({ pid, qty, delivery });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const codes = [];
    const now = Date.now();

    for (const it of clean) {
      const [rows] = await conn.execute("SELECT * FROM products WHERE id = ? FOR UPDATE", [it.pid]);
      const p = rows[0];
      if (!p || p.status !== "Aktif") throw new Reject("Ada produk yang sudah tidak tersedia.");
      if (p.category === "Makanan" && p.expiry_at && now >= new Date(p.expiry_at).getTime()) {
        throw new Reject(`"${p.name}" sudah kedaluwarsa.`);
      }
      if (!p.seller_id) throw new Reject(`"${p.name}" belum bisa dipesan.`);
      if (p.seller_id === user.id) throw new Reject("Kamu tidak bisa memesan produk tokomu sendiri.");
      if (it.qty > p.stock) throw new Reject(`Stok "${p.name}" tidak cukup (sisa ${p.stock}).`);

      const price = unitPrice(p, now);
      await conn.execute("UPDATE products SET stock = stock - ? WHERE id = ?", [it.qty, p.id]);

      const code = "REQ-" + randomInt(100000, 1000000);
      await conn.execute(
        "INSERT INTO orders (code, buyer_id, seller_id, product_id, product_name, product_image, category, " +
          "store_name, quantity, unit_price, total_price, delivery_option, pickup_location) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [code, user.id, p.seller_id, p.id, p.name, p.image, p.category, p.store_name,
         it.qty, price, price * it.qty, it.delivery, p.location]
      );
await notify(conn, {
  userId: p.seller_id,
  role: "penjual",
  title: "Pesanan Baru Masuk!",
  message: `${user.nama} mengajukan permintaan rescue untuk ${p.name}.`,
  type: "order",
  link: `/penjual/pesanan?tab=Menunggu+Konfirmasi&orderId=${code}`,
  orderCode: code,
});
      codes.push(code);
    }

    await conn.commit();
    return Response.json({ ok: true, orders: codes }, { status: 201 });
  } catch (e) {
    await conn.rollback();
    if (e instanceof Reject) return Response.json({ error: e.message }, { status: 400 });
    console.error(e);
    return Response.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  } finally {
    conn.release();
  }
}

export async function GET(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
  await sweepOrders();

  const seller = new URL(req.url).searchParams.get("role") === "seller";
  const [rows] = await db.execute(
    "SELECT o.*, b.nama AS buyer_name FROM orders o LEFT JOIN users b ON b.id = o.buyer_id " +
      "WHERE o." + (seller ? "seller_id" : "buyer_id") + " = ? ORDER BY o.created_at DESC",
    [user.id]
  );

  return Response.json({
    orders: rows.map((o) => ({
      id: o.code,
      dbId: o.id,
      productId: o.product_id,
      productName: o.product_name,
      image: o.product_image,
      category: o.category,
      urgency: o.urgency,
      storeName: o.store_name,
      buyerName: o.buyer_name || "Akun dihapus",
      quantity: o.quantity,
      unitPrice: o.unit_price,
      totalPrice: o.total_price,
      deliveryOption: o.delivery_option,
      pickupLocation: o.pickup_location,
      status: o.status,
      cancelledBy: o.cancelled_by,
      cancelReason: o.cancel_reason,
      createdAt: o.created_at,
      confirmedAt: o.confirmed_at,
      completedAt: o.completed_at,
      cancelledAt: o.cancelled_at,
      handedOverAt: o.handed_over_at,
      buyerId: o.buyer_id,
      sellerId: o.seller_id,
    })),
  });
}