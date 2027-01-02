import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function GET() {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const [items] = await db.execute(
    "SELECT product_id AS productId, quantity, delivery_option AS deliveryOption FROM cart_items WHERE user_id = ? ORDER BY created_at DESC",
    [user.id]);
  return Response.json({ items });
}

export async function PUT(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const id = Number(b?.productId);
  const qty = Number(b?.quantity);
  const option = b?.deliveryOption === "Opsi Lainnya" ? "Opsi Lainnya" : "Ambil di Tempat";
  if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1) return fail("Data tidak valid.");
  const [[p]] = await db.execute(
    "SELECT stock, seller_id FROM products WHERE id = ? AND status = 'Aktif'",
    [id]
  );
  if (!p) return fail("Stok tidak mencukupi atau produk tidak tersedia.", 409);
  if (Number(p.seller_id) === Number(user.id)) {
    return fail("Kamu tidak bisa menambahkan produk tokomu sendiri ke keranjang.", 403);
  }
  if (qty > p.stock) return fail("Stok tidak mencukupi atau produk tidak tersedia.", 409);
  await db.execute(
    "INSERT INTO cart_items (user_id, product_id, quantity, delivery_option) VALUES (?, ?, ?, ?) " +
      "ON DUPLICATE KEY UPDATE quantity = ?, delivery_option = ?",
    [user.id, id, qty, option, qty, option]);
  return Response.json({ ok: true });
}

export async function DELETE(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const id = Number(new URL(req.url).searchParams.get("productId"));
  await db.execute("DELETE FROM cart_items WHERE user_id = ? AND product_id = ?", [user.id, id || 0]);
  return Response.json({ ok: true });
}