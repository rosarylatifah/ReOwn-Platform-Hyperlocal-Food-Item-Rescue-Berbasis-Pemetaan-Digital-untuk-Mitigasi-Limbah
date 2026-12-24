import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export async function getUser() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), {
      algorithms: ["HS256"],
    });
    if (!payload.sid) return null;
    const [rows] = await db.execute(
      "SELECT u.id, u.nama, u.email, u.telepon, u.store_name, u.role, s.id AS sid " +
        "FROM users u JOIN user_sessions s ON s.user_id = u.id " +
        "WHERE u.id = ? AND s.id = ? AND s.last_seen > NOW() - INTERVAL 2 HOUR " +
        "AND u.status <> 'banned' AND (u.status <> 'suspend' OR u.sanction_until <= NOW())",
      [payload.id, payload.sid]
    );
    if (!rows[0]) return null;
    await db.execute(
      "UPDATE user_sessions SET last_seen = NOW() WHERE id = ? AND last_seen < NOW() - INTERVAL 1 MINUTE",
      [payload.sid]
    );
    return rows[0];
  } catch {
    return null;
  }
}