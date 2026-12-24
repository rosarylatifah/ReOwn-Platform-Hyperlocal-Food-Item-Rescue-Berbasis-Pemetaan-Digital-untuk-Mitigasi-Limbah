import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const reply = (user) => Response.json({ user }, { status: user ? 200 : 401 });

export async function GET(req) {
  if (!new URL(req.url).searchParams.has("admin")) {
    const u = await getUser();
    return reply(u && u.role !== "admin"
      ? { id: u.id, nama: u.nama, email: u.email, telepon: u.telepon, storeName: u.store_name, role: u.role }
      : null);
  }

  const token = (await cookies()).get("admin_session")?.value;
  if (!token) return reply(null);
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), {
      algorithms: ["HS256"],
    });
    const [rows] = await db.execute(
      "SELECT id, nama, email, telepon, role FROM users WHERE id = ? AND role = 'admin' AND status = 'aktif'",
      [payload.id]
    );
    return reply(rows[0] || null);
  } catch {
    return reply(null);
  }
}