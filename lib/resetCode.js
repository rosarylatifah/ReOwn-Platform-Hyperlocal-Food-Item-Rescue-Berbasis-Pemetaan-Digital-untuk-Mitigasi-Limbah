import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export async function checkCode(email, code, isAdmin) {
  const [rows] = await db.execute(
    "SELECT id FROM users WHERE email = ? AND (role = 'admin') = ?",
    [email, isAdmin ? 1 : 0]
  );
  const id = rows[0]?.id;
  if (!id) return null;

  const [upd] = await db.execute(
    "UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = ? AND attempts < 5 AND expires_at > NOW()",
    [id]
  );
  if (!upd.affectedRows) return null;

  const [[reset]] = await db.execute("SELECT code_hash FROM password_resets WHERE user_id = ?", [id]);
  return (await bcrypt.compare(code, reset.code_hash)) ? id : null;
}