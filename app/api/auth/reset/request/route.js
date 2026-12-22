import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email || "").trim().toLowerCase();
  const isAdmin = body?.admin === true;

  // lewati jika kode dikirim kurang dari 1 menit lalu
  const [rows] = await db.execute(
    `SELECT u.id FROM users u
     LEFT JOIN password_resets r ON r.user_id = u.id AND r.expires_at > NOW() + INTERVAL 9 MINUTE
     WHERE u.email = ? AND (u.role = 'admin') = ? AND r.user_id IS NULL`,
    [email, isAdmin ? 1 : 0]
  );

  if (rows[0]) {
    const code = String(randomInt(100000, 1000000));
    await db.execute(
      "REPLACE INTO password_resets (user_id, code_hash, expires_at, attempts) VALUES (?, ?, NOW() + INTERVAL 10 MINUTE, 0)",
      [rows[0].id, await bcrypt.hash(code, 10)]
    );
    try {
      await nodemailer
        .createTransport({
          service: "gmail",
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        })
        .sendMail({
          from: process.env.SMTP_USER,
          to: email,
          subject: "Kode reset sandi ReOwn",
          text: `Kodemu: ${code}. Berlaku 10 menit. Abaikan email ini jika bukan kamu yang meminta.`,
        });
    } catch (e) {
      console.error("Gagal kirim email:", e);
    }
  }
  return Response.json({ ok: true }); // sama untuk email apa pun
}