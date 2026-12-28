import { randomBytes } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { getChatFor } from "@/lib/chatAccess";
import { unitPrice } from "@/lib/pricing";
import { CHAT_DIR, detectImage } from "@/lib/chatFiles";
import { DEL, UNREAD, cleanLocation, rupiah, toMessage } from "@/lib/chatMap";
import { chatLock } from "@/lib/sellerSanction";

const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

async function access(params) {
  const user = await getUser();
  if (!user) return { res: bad("Belum masuk.", 401) };
  const a = await getChatFor((await params).id, user.id);
  if (!a) return { res: bad("Percakapan tidak ditemukan.", 404) };
  return { user, ...a };
}

export async function GET(_req, { params }) {
  const a = await access(params);
  if (a.res) return a.res;

const [rows] = await db.execute(
  "SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT 300", [a.chat.id]);
const messages = rows.reverse().map((m) =>
  m.deleted_all || m[DEL[a.me]]
    ? { ...toMessage({ ...m, body: null, image: null, location: null, product: null, view_once: 0, edited: 0 }, a.me), deleted: true }
    : toMessage(m, a.me));
return Response.json({ messages });
}

export async function POST(req, { params }) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });
  const lock = await chatLock((await params).id);
  if (lock) return Response.json({ error: lock }, { status: 403 });
  const a = await access(params);
  if (a.res) return a.res;
  const { chat, me } = a;

  const [blk] = await db.execute("SELECT 1 FROM chat_blocks WHERE chat_id = ? LIMIT 1", [chat.id]);
  if (blk[0]) return bad("Pesan tidak dapat dikirim karena percakapan diblokir.", 403);

  const [[recent]] = await db.execute(
    "SELECT COUNT(*) AS n FROM messages WHERE chat_id = ? AND sender = ? AND created_at > NOW() - INTERVAL 10 SECOND",
    [chat.id, me]
  );
  if (recent.n >= 15) return bad("Terlalu banyak pesan. Tunggu sebentar.", 429);

  let text = "";
  let viewOnce = false;
  let rawLocation = null;
  let productId = null;
  let file = null;
  let imageName = "";

  const type = req.headers.get("content-type") || "";
  if (type.startsWith("multipart/form-data")) {
    const fd = await req.formData().catch(() => null);
    if (!fd) return bad("Data tidak valid.");
    text = String(fd.get("text") || "");
    viewOnce = fd.get("viewOnce") === "1";
    imageName = String(fd.get("imageName") || "");
    const f = fd.get("image");
    file = f && typeof f !== "string" ? f : null;
  } else {
    const b = await req.json().catch(() => null);
    if (!b) return bad("Data tidak valid.");
    text = String(b.text || "");
    rawLocation = b.location || null;
    productId = b.productId ?? null;
  }

  text = text.trim();
  if (text.length > 2000) return bad("Pesan terlalu panjang (maks. 2000 karakter).");
  imageName = imageName.replace(/[\\/]/g, "").slice(0, 150);

  const location = rawLocation ? cleanLocation(rawLocation) : null;
  if (rawLocation && !location) return bad("Lokasi tidak valid.");

  // Kartu produk dibuat server dari database, jadi tidak bisa dipalsukan
  let product = null;
  if (productId != null) {
    const pid = Number(productId);
    const [pr] = await db.execute("SELECT * FROM products WHERE id = ? AND seller_id = ?", [
      Number.isInteger(pid) ? pid : 0,
      chat.seller_id,
    ]);
    const p = pr[0];
    if (!p) return bad("Produk tidak ditemukan.");
    product = {
      id: p.id, name: p.name, price: rupiah(unitPrice(p)), image: p.image,
      description: p.description, location: p.location, stock: p.stock, category: p.category,
    };
  }

  if (!text && !file && !location && !product) return bad("Pesan kosong.");

  let image = null;
  if (file) {
    if (file.size > 2 * 1024 * 1024) return bad("Ukuran foto maksimal 2 MB.", 413);
    const buf = Buffer.from(await file.arrayBuffer());
    const t = detectImage(buf);
    if (!t) return bad("Hanya JPG, PNG, atau WEBP.");
    image = chat.id + "-" + randomBytes(16).toString("hex") + "." + t.ext;
    await mkdir(CHAT_DIR, { recursive: true });
    await writeFile(path.join(CHAT_DIR, image), buf);
  }

  try {
    const [res] = await db.execute(
      "INSERT INTO messages (chat_id, sender, body, image, image_name, view_once, location, product) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [chat.id, me, text || null, image, image ? imageName || "foto.jpg" : null, image && viewOnce ? 1 : 0,
       location ? JSON.stringify(location) : null, product ? JSON.stringify(product) : null]
    );
    const mine = UNREAD[me];
    const theirs = UNREAD[a.other];
    await db.execute(
      "UPDATE chats SET " + theirs + " = " + theirs + " + 1, " + mine + " = 0 WHERE id = ?",
      [chat.id]
    );
    return Response.json({ ok: true, id: res.insertId }, { status: 201 });
  } catch (e) {
    console.error(e);
    if (image) await unlink(path.join(CHAT_DIR, image)).catch(() => {});
    return bad("Terjadi kesalahan server.", 500);
  }
}

export async function DELETE(req, { params }) {
  const a = await access(params);
  if (a.res) return a.res;

  const body = await req.json().catch(() => null);
  const ids = (Array.isArray(body?.ids) ? body.ids : [])
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 200);
  if (!ids.length) return bad("Tidak ada pesan yang dipilih.");
  const marks = ids.map(() => "?").join(",");

  if (body.scope === "both") {
    // Hanya pesan milik sendiri yang bisa dihapus untuk kedua pihak
    const [rows] = await db.execute(
      "SELECT id, image FROM messages WHERE chat_id = ? AND sender = ? AND id IN (" + marks + ")",
      [a.chat.id, a.me, ...ids]
    );
    if (rows.length) {
await db.execute(
  "UPDATE messages SET deleted_all = 1, body = NULL, image = NULL, image_name = NULL, location = NULL, product = NULL, view_once = 0 " +
    "WHERE chat_id = ? AND id IN (" + rows.map(() => "?").join(",") + ")",
  [a.chat.id, ...rows.map((r) => r.id)]
);
      for (const r of rows) {
        if (r.image) await unlink(path.join(CHAT_DIR, r.image)).catch(() => {});
      }
    }
  } else {
    await db.execute(
      "UPDATE messages SET " + DEL[a.me] + " = 1 WHERE chat_id = ? AND id IN (" + marks + ")",
      [a.chat.id, ...ids]
    );
  }
  return Response.json({ ok: true });
}