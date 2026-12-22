import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export async function getUser() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.SESSION_SECRET),
      { algorithms: ["HS256"] }
    );
    const [rows] = await db.execute(
      "SELECT id, nama, email, store_name, role FROM users WHERE id = ? AND status <> 'banned' " +
        "AND (status <> 'suspend' OR sanction_until <= NOW())",
      [payload.id]
    );
    return rows[0] || null;
  } catch {
    return null;
  }
}