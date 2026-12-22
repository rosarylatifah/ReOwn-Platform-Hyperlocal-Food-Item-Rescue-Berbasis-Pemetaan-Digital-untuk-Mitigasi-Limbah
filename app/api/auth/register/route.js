import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const nama = String(body?.nama || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const telepon = String(body?.telepon || "").trim();
  const password = String(body?.password || "");

  if (!nama || nama.length > 100 || email.length > 150 || telepon.length > 20 ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      password.length < 8 || Buffer.byteLength(password) > 72) {
    return Response.json({ error: "Data tidak valid. Password minimal 8 karakter." }, { status: 400 });
  }

  try {
    await db.execute(
      "INSERT INTO users (nama, email, telepon, password_hash, store_name) VALUES (?, ?, ?, ?, ?)",
      [nama, email, telepon, await bcrypt.hash(password, 12), `${nama}'s Store`]
    );
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") {
      return Response.json({ error: "Email sudah terdaftar." }, { status: 409 });
    }
    console.error(e);
    return Response.json({ error: "Terjadi kesalahan server." }, { status: 500 });
  }
  return Response.json({ ok: true }, { status: 201 });
}