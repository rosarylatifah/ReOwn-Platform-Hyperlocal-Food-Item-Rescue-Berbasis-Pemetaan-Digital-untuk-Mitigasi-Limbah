import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export async function getAdmin() {
  const token = (await cookies()).get("admin_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
    const [rows] = await db.execute(
      "SELECT id, nama FROM users WHERE id = ? AND role = 'admin' AND status = 'aktif'", [payload.id]);
    return rows[0] || null;
  } catch {
    return null;
  }
}