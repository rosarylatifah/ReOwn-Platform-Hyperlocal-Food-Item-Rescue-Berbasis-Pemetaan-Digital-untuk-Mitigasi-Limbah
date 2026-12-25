import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const fail = (error, status = 400) => Response.json({ error }, { status });
const isUpload = (v) => /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/.test(v);

export async function GET() {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const [rows] = await db.execute(
    "SELECT a.id, a.product_id AS productId, p.name AS productName, a.message, a.evidence, a.status, " +
      "a.admin_note AS adminNote, a.created_at AS createdAt FROM appeals a " +
      "JOIN products p ON p.id = a.product_id WHERE a.user_id = ? AND a.type = 'produk' ORDER BY a.created_at DESC",
    [user.id]
  );
  return Response.json({ appeals: rows });
}

export async function POST(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const productId = Number(b?.productId);
  const message = String(b?.message || "").trim();
  const evidence = Array.isArray(b?.evidence) ? b.evidence.filter(isUpload).slice(0, 3) : [];
  if (!Number.isInteger(productId) || message.length < 10 || message.length > 1000) {
    return fail("Jelaskan alasanmu 10 sampai 1000 karakter.");
  }

  const [products] = await db.execute(
    "SELECT id FROM products WHERE id = ? AND seller_id = ? AND status = 'Takedown'",
    [productId, user.id]
  );
  if (!products[0]) return fail("Produk ini tidak sedang di-takedown.");

  const [pending] = await db.execute(
    "SELECT id FROM appeals WHERE product_id = ? AND status = 'menunggu'",
    [productId]
  );
  if (pending[0]) return fail("Bandingmu untuk produk ini masih ditinjau admin.", 409);

  await db.execute(
    "INSERT INTO appeals (user_id, type, product_id, message, evidence) VALUES (?, 'produk', ?, ?, ?)",
    [user.id, productId, message, JSON.stringify(evidence)]
  );
  return Response.json({ ok: true }, { status: 201 });
}