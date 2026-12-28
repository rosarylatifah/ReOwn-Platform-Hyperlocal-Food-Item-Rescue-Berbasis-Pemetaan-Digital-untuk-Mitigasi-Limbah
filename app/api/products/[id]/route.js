import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { parseProduct } from "@/lib/productInput";
import { sellerBlock } from "@/lib/sellerSanction";

async function ownProduct(params) {
  const user = await getUser();
  if (!user) return { res: Response.json({ error: "Belum masuk." }, { status: 401 }) };

  const { id } = await params;
  const [rows] = await db.execute("SELECT id, seller_id, status FROM products WHERE id = ?", [Number(id)]);
  // pesan sama untuk "tidak ada" dan "bukan milikmu"
  if (!rows[0] || rows[0].seller_id !== user.id) {
    return { res: Response.json({ error: "Produk tidak ditemukan." }, { status: 404 }) };
  }
  return { product: rows[0] };
}

export async function PATCH(req, { params }) {
  const { res, product } = await ownProduct(params);
  if (res) return res;

  const blocked = await sellerBlock(product.seller_id); 
  if (blocked) return Response.json({ error: blocked }, { status: 403 });

  const [[act]] = await db.execute(
  "SELECT COUNT(*) AS n FROM orders WHERE product_id = ? AND status IN ('Menunggu Konfirmasi','Dalam Proses')",
  [product.id]
  );
  if (act.n > 0) {
    return Response.json({ error: "Masih ada pesanan aktif untuk produk ini." }, { status: 409 });
  }

  const raw = await req.json().catch(() => null);
  if (raw && Object.keys(raw).length === 1 && (raw.status === "Aktif" || raw.status === "Nonaktif")) {
    if (product.status === "Takedown") {
      return Response.json({ error: "Produk di-takedown admin." }, { status: 403 });
    }
    await db.execute("UPDATE products SET status = ? WHERE id = ? AND seller_id = ?", [raw.status, product.id, product.seller_id]);
    return Response.json({ ok: true });
  }

  const { v, error } = parseProduct(raw);
  if (error) return Response.json({ error }, { status: 400 });

  // produk yang di-takedown admin tidak bisa diaktifkan sendiri oleh penjual
  const status = product.status === "Takedown" ? "Takedown" : v.status;

  await db.execute(
    "UPDATE products SET name=?, description=?, category=?, price=?, discount_price=?, stock=?, urgency=?, " +
      "status=?, image=?, location=?, lat=?, lng=?, expiry_at=?, urgency_at=?, auto_schedule=?, segera_at=?, mendesak_at=? " +
      "WHERE id=? AND seller_id=?",
    [v.name, v.description, v.category, v.price, v.discount, v.stock, v.urgency, status, v.image,
     v.location, v.lat, v.lng, v.expiry, v.urg, v.auto, v.segera, v.mendesak, product.id, product.seller_id]
  );
  return Response.json({ ok: true });
}

export async function DELETE(_req, { params }) {
  const { res, product } = await ownProduct(params);
  if (res) return res;
  await db.execute("DELETE FROM products WHERE id = ? AND seller_id = ?", [product.id, product.seller_id]);
  return Response.json({ ok: true });
}