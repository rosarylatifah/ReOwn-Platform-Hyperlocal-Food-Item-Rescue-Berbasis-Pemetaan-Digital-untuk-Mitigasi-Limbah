import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export async function GET(req) {
  const isAdmin = new URL(req.url).searchParams.has("admin");
  const token = (await cookies()).get(isAdmin ? "admin_session" : "session")?.value;
  if (!token) return Response.json({ user: null }, { status: 401 });

  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.SESSION_SECRET),
      { algorithms: ["HS256"] }
    );
    const [rows] = await db.execute(
      `SELECT id, nama, email, telepon, store_name AS storeName, role
       FROM users
       WHERE id = ? AND status <> 'banned'
         AND (status <> 'suspend' OR sanction_until <= NOW())`,
      [payload.id]
    );
    const u = rows[0] && (rows[0].role === "admin") === isAdmin ? rows[0] : null;
    return Response.json({ user: u }, { status: u ? 200 : 401 });
  } catch {
    return Response.json({ user: null }, { status: 401 });
  }
}