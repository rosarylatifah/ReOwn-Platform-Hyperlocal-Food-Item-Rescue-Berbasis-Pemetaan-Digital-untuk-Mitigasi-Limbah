import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

const gagal = new Map(); // percobaan gagal per email

function deviceName(ua) {
  const os = [["Windows", /windows/i], ["Android", /android/i], ["iPhone", /iphone/i], ["iPad", /ipad/i],
    ["macOS", /mac os/i], ["Linux", /linux/i]].find(([, r]) => r.test(ua))?.[0] || "Perangkat";
  const browser = [["Edge", /edg/i], ["Opera", /opr\//i], ["Chrome", /chrome|crios/i],
    ["Firefox", /firefox|fxios/i], ["Safari", /safari/i]].find(([, r]) => r.test(ua))?.[0] || "Browser";
  return `${os} • ${browser}`;
}

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  const isAdmin = body?.admin === true;

  let catatan = gagal.get(email);
  if (!catatan || Date.now() > catatan.sampai) {
    catatan = { n: 0, sampai: Date.now() + 15 * 60 * 1000 };
  }
  if (catatan.n >= 5) {
    return NextResponse.json({ error: "Terlalu banyak percobaan. Coba 15 menit lagi." }, { status: 429 });
  }

  const [rows] = await db.execute(
    "SELECT *, (status = 'suspend' AND (sanction_until IS NULL OR sanction_until > NOW())) AS is_suspended " +
      "FROM users WHERE email = ?",
    [email]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash)) || isAdmin !== (user.role === "admin")) {
    gagal.set(email, { ...catatan, n: catatan.n + 1 });
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }
  gagal.delete(email);

  const status = String(user.status || "").trim().toLowerCase();
  const suspended = Number(user.is_suspended) === 1;
  if (status === "banned" || suspended) {
    await db.execute("DELETE FROM user_sessions WHERE user_id = ?", [user.id]);
    return NextResponse.json(
      { error: status === "banned" ? "Akun ini telah diblokir permanen." : "Akun sedang disuspend oleh admin." },
      { status: 403 }
    );
  }

  // sesi pembeli/penjual dicatat di database, admin tetap seperti semula
  let sid;
  if (!isAdmin) {
    sid = randomBytes(16).toString("hex");
    await db.execute("DELETE FROM user_sessions WHERE user_id = ? AND last_seen < NOW() - INTERVAL 2 HOUR", [user.id]);
    await db.execute("INSERT INTO user_sessions (id, user_id, device) VALUES (?, ?, ?)",
      [sid, user.id, deviceName(req.headers.get("user-agent") || "")]);
  }

  const hours = isAdmin ? 2 : 24 * 7; // batas idle 2 jam pengguna dicek lewat last_seen
  const token = await new SignJWT({ id: user.id, role: user.role, sid })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(hours + "h")
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET));

  const res = NextResponse.json({ ok: true, nama: user.nama, role: user.role });
  res.cookies.set(isAdmin ? "admin_session" : "session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: hours * 60 * 60,
  });
  return res;
}