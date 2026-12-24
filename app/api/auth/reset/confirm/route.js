import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { checkCode } from "@/lib/resetCode";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const isAdmin = body?.admin === true;
  const password = String(body?.password || "");
  const min = isAdmin ? 12 : 8;

  if (password.length < min || Buffer.byteLength(password) > 72) {
    return Response.json({ error: `Kata sandi minimal ${min} karakter.` }, { status: 400 });
  }
  const id = await checkCode(
    String(body?.email || "").trim().toLowerCase(),
    String(body?.code || ""),
    isAdmin
  );
  if (!id) return Response.json({ error: "Kode salah atau kedaluwarsa." }, { status: 400 });

  await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(password, 12), id]);
  await db.execute("DELETE FROM password_resets WHERE user_id = ?", [id]);
  await db.execute("DELETE FROM password_resets WHERE user_id = ?", [id]);
  await db.execute("DELETE FROM user_sessions WHERE user_id = ?", [id]); // baris baru
  return Response.json({ ok: true });
  return Response.json({ ok: true });
}