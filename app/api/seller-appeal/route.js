import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { sellerBlock } from "@/lib/sellerSanction";
import { mkdir, writeFile } from "fs/promises";
import { randomUUID } from "crypto";
import path from "path";

const fail = (error, status = 400) => Response.json({ error }, { status });
const pending = async (id) =>
  (await db.execute("SELECT 1 FROM appeals WHERE user_id = ? AND type = 'akun' AND status = 'menunggu' LIMIT 1", [id]))[0].length > 0;

export async function GET() {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  return Response.json({ blocked: await sellerBlock(user.id), pending: await pending(user.id) });
}

export async function POST(req) {
  const user = await getUser();
  if (!user) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const message = String(b?.message || "").trim();
  if (message.length < 10 || message.length > 900) return fail("Alasan banding harus 10-900 karakter.");
  const images = Array.isArray(b?.images) ? b.images : [];
  if (images.length < 1 || images.length > 3) return fail("Lampirkan 1-3 foto bukti.");
  const files = images.map((d) => {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(d);
    const buf = m && Buffer.from(m[1], "base64");
    return buf && buf.length <= 1_500_000 && buf[0] === 0xff && buf[1] === 0xd8 ? buf : null;
  });
  if (files.some((f) => !f)) return fail("Foto tidak valid atau terlalu besar.");
  if (!(await sellerBlock(user.id))) return fail("Akun penjualmu tidak sedang dibatasi.");
  if (await pending(user.id)) return fail("Bandingmu masih diproses.", 409);

  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  const urls = await Promise.all(files.map(async (buf) => {
    const name = `${randomUUID()}.jpg`;
    await writeFile(path.join(dir, name), buf);
    return `/uploads/${name}`;
  }));
  await db.execute("INSERT INTO appeals (user_id, type, message, evidence) VALUES (?, 'akun', ?, ?)",
    [user.id, `[Akun penjual] ${message}`, JSON.stringify(urls)]);
  return Response.json({ ok: true });
}