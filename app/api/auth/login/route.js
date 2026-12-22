import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
const gagal = new Map(); // percobaan gagal per email

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  let catatan = gagal.get(email);
if (!catatan || Date.now() > catatan.sampai) {
  catatan = { n: 0, sampai: Date.now() + 15 * 60 * 1000 };
}
if (catatan.n >= 5) {
  return NextResponse.json({ error: "Terlalu banyak percobaan. Coba 15 menit lagi." }, { status: 429 });
}

  const [rows] = await db.execute("SELECT * FROM users WHERE email = ?", [email]);
  const user = rows[0];
const isAdmin = body?.admin === true;
if (!user || !(await bcrypt.compare(password, user.password_hash)) ||
    isAdmin !== (user.role === "admin")) {
  gagal.set(email, { ...catatan, n: catatan.n + 1 });
  return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
}
gagal.delete(email);

  const suspended = user.status === "suspend" &&
    (!user.sanction_until || user.sanction_until > new Date());
  if (user.status === "banned" || suspended) {
    return NextResponse.json({ error: "Akun sedang dibatasi." }, { status: 403 });
  }

  const token = await new SignJWT({ id: user.id, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("2h")
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET));

  const res = NextResponse.json({ ok: true, nama: user.nama, role: user.role });
  res.cookies.set(isAdmin ? "admin_session" : "session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 2 * 60 * 60,
  });
  return res;
}