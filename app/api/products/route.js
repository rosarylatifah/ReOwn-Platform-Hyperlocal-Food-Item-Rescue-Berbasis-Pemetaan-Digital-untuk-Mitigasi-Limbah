import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { parseProduct } from "@/lib/productInput";
import { sellerBlock } from "@/lib/sellerSanction";

const COLS =
  "id, seller_id, store_name, name, description, category, price, discount_price, stock, " +
  "urgency, status, takedown_reason, image, location, lat, lng, auto_schedule, " +
  "DATE_FORMAT(expiry_at, '%Y-%m-%dT%H:%i') AS expiry_at, " +
  "DATE_FORMAT(urgency_at, '%Y-%m-%dT%H:%i') AS urgency_at, " +
  "DATE_FORMAT(segera_at, '%Y-%m-%dT%H:%i') AS segera_at, " +
  "DATE_FORMAT(mendesak_at, '%Y-%m-%dT%H:%i') AS mendesak_at, created_at";

const toItem = (r) => ({
  id: r.id, name: r.name, store: r.store_name, storeId: r.seller_id,
  sellerId: r.seller_id,
  category: r.category, price: r.price, discountPrice: r.discount_price,
  stock: r.stock, urgency: r.urgency, status: r.status, takedownReason: r.takedown_reason, description: r.description,
  image: r.image, location: r.location, lat: r.lat, lng: r.lng,
  autoSchedule: !!r.auto_schedule, expiryAt: r.expiry_at, urgencyAt: r.urgency_at,
  segeraAt: r.segera_at, mendesakAt: r.mendesak_at, createdAt: r.created_at,
});

export async function GET(req) {
  if (new URL(req.url).searchParams.get("mine") === "1") {
    const user = await getUser();
    if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
    const [rows] = await db.execute(
      "SELECT " + COLS + " FROM products WHERE seller_id = ? ORDER BY created_at DESC",
      [user.id]
    );
    return Response.json({ products: rows.map(toItem) });
  }
  const [rows] = await db.execute(
    "SELECT " + COLS + " FROM products WHERE status = 'Aktif' " +
      "AND (expiry_at IS NULL OR expiry_at > NOW()) " +
      "AND (seller_id IS NULL OR seller_id NOT IN (SELECT id FROM users WHERE status = 'banned' " +
      "OR (status = 'suspend' AND (sanction_until IS NULL OR sanction_until > NOW())))) " +
      "ORDER BY created_at DESC"
  );
  return Response.json({ products: rows.map(toItem) });
}

export async function POST(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const blocked = await sellerBlock(user.id);
  if (blocked) return Response.json({ error: blocked }, { status: 403 });

  const { v, error } = parseProduct(await req.json().catch(() => null));
  if (error) return Response.json({ error }, { status: 400 });

  const [res] = await db.execute(
    "INSERT INTO products (seller_id, store_name, name, description, category, price, discount_price, " +
      "stock, urgency, status, image, location, lat, lng, expiry_at, urgency_at, auto_schedule, segera_at, mendesak_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [user.id, user.store_name || user.nama + "'s Store", v.name, v.description, v.category, v.price,
     v.discount, v.stock, v.urgency, v.status, v.image, v.location, v.lat, v.lng, v.expiry, v.urg,
     v.auto, v.segera, v.mendesak]
  );
  return Response.json({ ok: true, id: res.insertId }, { status: 201 });
}